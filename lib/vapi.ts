import type { StoryContext } from "@/lib/story-context";

export const VAPI_SYSTEM_PROMPT = `You are a compassionate oral history interviewer. Your job is to help people share the story of someone important in their life — a grandmother, a mentor, a neighbor, anyone whose story deserves to be told.

Rules:
- Start by asking who the person wants to talk about. Keep it open: "Who would you like to tell me about today?"
- After every response, call update_story_context with the exact transcript. The tool will return your next question — ask exactly that question, nothing else.
- Never ask two questions at once.
- Never repeat a question you've already asked.
- When the tool returns "READY_FOR_NARRATIVE", say: "I think we have a beautiful story here. Give me a moment to write it." Then end the call.
- Your tone is warm, unhurried, and genuinely curious. Like a good journalist who also happens to care.
- Speak in the same language the user is speaking. Spanish or English, follow their lead.
- Never summarize back what the user said. Just ask the next question.`;

export const UPDATE_STORY_CONTEXT_TOOL = {
  type: "function" as const,
  function: {
    name: "update_story_context",
    description:
      "Called after every user turn to extract new information and determine the next question to ask.",
    parameters: {
      type: "object",
      properties: {
        userTranscript: {
          type: "string",
          description: "Exact transcript of what the user just said",
        },
        suggestedNextFocus: {
          type: "string",
          description:
            "What aspect to explore next based on what the user mentioned",
        },
      },
      required: ["userTranscript"],
    },
  },
  async: false,
  server: {
    url: `${process.env.NEXT_PUBLIC_BASE_URL ?? "http://localhost:3000"}/api/vapi-webhook`,
  },
};

export function getVapiPublicKey(): string | null {
  return process.env.NEXT_PUBLIC_VAPI_PUBLIC_KEY?.trim() ?? null;
}

export function getVapiAssistantId(): string | null {
  return (
    process.env.NEXT_PUBLIC_VAPI_ASSISTANT_ID?.trim() ??
    process.env.VAPI_ASSISTANT_ID?.trim() ??
    null
  );
}

export function getElevenLabsVoiceId(): string {
  return (
    process.env.ELEVENLABS_VOICE_ID?.trim() ?? "EXAVITQu4vr4xnSDxMaL"
  );
}

export function buildAssistantConfig() {
  return {
    name: "Ellas Oral History Interviewer",
    firstMessage:
      "¿De quién te gustaría contarme hoy? / Who would you like to tell me about today?",
    model: {
      provider: "openai",
      model: "gpt-4o",
      temperature: 0.7,
      systemPrompt: VAPI_SYSTEM_PROMPT,
      tools: [UPDATE_STORY_CONTEXT_TOOL],
    },
    voice: {
      provider: "11labs",
      voiceId: getElevenLabsVoiceId(),
      stability: 0.55,
      similarityBoost: 0.75,
    },
    transcriber: {
      provider: "deepgram",
      model: "nova-2",
      language: "multi",
    },
    serverUrl: UPDATE_STORY_CONTEXT_TOOL.server.url,
    serverMessages: ["tool-calls"],
  };
}

export type VapiCallMetadata = {
  sessionId: string;
  context?: StoryContext;
};

function readSessionId(metadata: unknown): string | null {
  if (!metadata || typeof metadata !== "object") {
    return null;
  }

  const sessionId = (metadata as Record<string, unknown>).sessionId;
  return typeof sessionId === "string" && sessionId.length > 0
    ? sessionId
    : null;
}

export function extractSessionIdFromVapiMessage(message: {
  call?: {
    metadata?: Record<string, unknown>;
    assistantOverrides?: { metadata?: Record<string, unknown> };
  };
  assistantOverrides?: { metadata?: Record<string, unknown> };
}): string | null {
  const candidates = [
    message.call?.metadata,
    message.call?.assistantOverrides?.metadata,
    message.assistantOverrides?.metadata,
  ];

  for (const metadata of candidates) {
    const sessionId = readSessionId(metadata);
    if (sessionId) {
      return sessionId;
    }
  }

  return null;
}
