import { NextRequest } from "next/server";
import {
  createInterviewSession,
  subscribeInterviewSession,
  updateInterviewSession,
} from "@/lib/interview-session-store";
import { loadInterviewSession } from "@/lib/interview-session-persistence";
import { isConvexConfigured } from "@/lib/convexUrl";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const CONVEX_POLL_MS = 800;

export async function GET(req: NextRequest) {
  const sessionId = req.nextUrl.searchParams.get("sessionId")?.trim();

  if (!sessionId) {
    return new Response("sessionId is required", { status: 400 });
  }

  createInterviewSession(sessionId);

  const remote = await loadInterviewSession(sessionId);
  if (remote) {
    updateInterviewSession(
      sessionId,
      remote.context,
      remote.readyForNarrative
    );
  }

  const encoder = new TextEncoder();
  let unsubscribe: (() => void) | null = null;
  let heartbeat: ReturnType<typeof setInterval> | null = null;
  let convexPoll: ReturnType<typeof setInterval> | null = null;
  let lastRemoteUpdatedAt = 0;

  const stream = new ReadableStream({
    start(controller) {
      const send = (payload: unknown) => {
        controller.enqueue(
          encoder.encode(`data: ${JSON.stringify(payload)}\n\n`)
        );
      };

      unsubscribe = subscribeInterviewSession(sessionId, send);

      if (isConvexConfigured()) {
        convexPoll = setInterval(() => {
          void loadInterviewSession(sessionId)
            .then((remote) => {
              if (!remote || remote.updatedAt <= lastRemoteUpdatedAt) {
                return;
              }

              lastRemoteUpdatedAt = remote.updatedAt;
              send({
                context: remote.context,
                turnCount: remote.turnCount,
                readyForNarrative: remote.readyForNarrative,
              });
            })
            .catch((error) => {
              console.error("Interview session poll error:", error);
            });
        }, CONVEX_POLL_MS);
      }

      heartbeat = setInterval(() => {
        controller.enqueue(encoder.encode(": keepalive\n\n"));
      }, 15000);
    },
    cancel() {
      if (heartbeat) clearInterval(heartbeat);
      if (convexPoll) clearInterval(convexPoll);
      unsubscribe?.();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
