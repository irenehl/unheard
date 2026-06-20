import { NextRequest, NextResponse } from "next/server";
import { getStoryBySessionId } from "@/lib/story-storage";

type RouteParams = {
  params: Promise<{ sessionId: string }>;
};

export async function GET(_req: NextRequest, { params }: RouteParams) {
  try {
    const { sessionId } = await params;
    const story = await getStoryBySessionId(sessionId);

    if (!story) {
      return NextResponse.json({ error: "Story not found" }, { status: 404 });
    }

    return NextResponse.json(story);
  } catch (error) {
    console.error("Fetch story error:", error);
    return NextResponse.json(
      { error: "Failed to fetch story" },
      { status: 500 }
    );
  }
}
