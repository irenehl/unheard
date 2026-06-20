import { NextRequest, NextResponse } from "next/server";
import { generateNarrative } from "@/lib/narrative-generator";
import { saveStory } from "@/lib/story-storage";
import type { StoryContext } from "@/lib/story-context";

type GenerateNarrativeBody = {
  sessionId?: string;
  context?: StoryContext;
};

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as GenerateNarrativeBody;
    const sessionId = body.sessionId?.trim();
    const context = body.context;

    if (!sessionId || !context) {
      return NextResponse.json(
        { error: "sessionId and context are required" },
        { status: 400 }
      );
    }

    const narrative = await generateNarrative(context);
    const createdAt = Date.now();

    const { storage, story } = await saveStory({
      sessionId,
      subject: context.subject,
      narrative,
      context,
      createdAt,
      published: false,
    });

    return NextResponse.json({
      sessionId,
      narrative,
      story,
      storage,
    });
  } catch (error) {
    console.error("Generate narrative error:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to generate narrative",
      },
      { status: 500 }
    );
  }
}
