import { NextRequest, NextResponse } from "next/server";
import { processInterviewTurn } from "@/lib/context-builder";
import {
  createInterviewSessionPersisted,
  getInterviewSession,
  updateInterviewSessionPersisted,
} from "@/lib/interview-session-store";
import { extractSessionIdFromVapiMessage } from "@/lib/vapi";

type VapiToolCall = {
  id: string;
  name?: string;
  function?: {
    name?: string;
    arguments?: string | Record<string, unknown>;
  };
  arguments?: string | Record<string, unknown>;
  parameters?: Record<string, unknown>;
};

type VapiWebhookBody = {
  message?: {
    type?: string;
    toolCallList?: VapiToolCall[];
    call?: {
      metadata?: Record<string, unknown>;
      assistantOverrides?: { metadata?: Record<string, unknown> };
    };
    assistantOverrides?: { metadata?: Record<string, unknown> };
  };
};

function parseToolArguments(
  toolCall: VapiToolCall
): { userTranscript?: string; suggestedNextFocus?: string } {
  const raw =
    toolCall.arguments ??
    toolCall.parameters ??
    toolCall.function?.arguments;

  if (!raw) return {};

  if (typeof raw === "string") {
    try {
      return JSON.parse(raw) as {
        userTranscript?: string;
        suggestedNextFocus?: string;
      };
    } catch {
      return { userTranscript: raw };
    }
  }

  return raw as { userTranscript?: string; suggestedNextFocus?: string };
}

function getToolName(toolCall: VapiToolCall): string {
  return toolCall.name ?? toolCall.function?.name ?? "";
}

function buildErrorResults(
  toolCalls: VapiToolCall[],
  error: string
): { toolCallId: string; error: string }[] {
  if (toolCalls.length === 0) {
    return [{ toolCallId: "unknown", error }];
  }

  return toolCalls.map((toolCall) => ({
    toolCallId: toolCall.id,
    error,
  }));
}

export async function POST(req: NextRequest) {
  let toolCalls: VapiToolCall[] = [];

  try {
    const body = (await req.json()) as VapiWebhookBody;
    const message = body.message;

    if (!message || message.type !== "tool-calls") {
      return NextResponse.json({ ok: true });
    }

    toolCalls = message.toolCallList ?? [];
    const sessionId = extractSessionIdFromVapiMessage(message);

    const results = await Promise.all(
      toolCalls.map(async (toolCall) => {
        const toolName = getToolName(toolCall);

        if (toolName !== "update_story_context") {
          return {
            toolCallId: toolCall.id,
            error: "Unknown tool",
          };
        }

        if (!sessionId) {
          return {
            toolCallId: toolCall.id,
            error: "Missing sessionId in call metadata",
          };
        }

        const args = parseToolArguments(toolCall);
        const userTranscript = args.userTranscript?.trim();

        if (!userTranscript) {
          return {
            toolCallId: toolCall.id,
            error: "Missing userTranscript",
          };
        }

        if (!getInterviewSession(sessionId)) {
          await createInterviewSessionPersisted(sessionId);
        }

        const existing = getInterviewSession(sessionId);
        const currentContext = existing?.context;

        if (!currentContext) {
          return {
            toolCallId: toolCall.id,
            error: "Session not initialized",
          };
        }

        const { context, nextQuestion, ready } = await processInterviewTurn(
          userTranscript,
          currentContext,
          args.suggestedNextFocus
        );

        await updateInterviewSessionPersisted(sessionId, context, ready);

        return {
          toolCallId: toolCall.id,
          result: ready ? "READY_FOR_NARRATIVE" : nextQuestion,
        };
      })
    );

    return NextResponse.json({ results });
  } catch (error) {
    console.error("VAPI webhook error:", error);
    return NextResponse.json({
      results: buildErrorResults(toolCalls, "Internal server error"),
    });
  }
}
