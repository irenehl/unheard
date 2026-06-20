import { NextRequest, NextResponse } from "next/server";
import { createInterviewSession } from "@/lib/interview-session-store";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { sessionId?: string };
    const sessionId = body.sessionId?.trim();

    if (!sessionId) {
      return NextResponse.json(
        { error: "sessionId is required" },
        { status: 400 }
      );
    }

    const update = createInterviewSession(sessionId);
    return NextResponse.json(update);
  } catch (error) {
    console.error("Create interview session error:", error);
    return NextResponse.json(
      { error: "Failed to create session" },
      { status: 500 }
    );
  }
}
