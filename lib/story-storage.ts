import { ConvexHttpClient } from "convex/browser";
import { api } from "@/convex/_generated/api";
import type { StoryContext } from "@/lib/story-context";
import { getNormalizedConvexUrl } from "@/lib/convexUrl";

export type StoredStory = {
  sessionId: string;
  subject: StoryContext["subject"];
  narrative: string;
  context: StoryContext;
  createdAt: number;
  published: boolean;
};

export function isConvexConfigured(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_CONVEX_URL?.trim());
}

function getConvexClient(): ConvexHttpClient | null {
  if (!isConvexConfigured()) {
    return null;
  }

  try {
    return new ConvexHttpClient(getNormalizedConvexUrl());
  } catch {
    return null;
  }
}

export async function saveStory(story: StoredStory): Promise<{
  storage: "convex" | "client";
  story: StoredStory;
}> {
  const convex = getConvexClient();

  if (convex) {
    await convex.mutation(api.stories.create, {
      sessionId: story.sessionId,
      subject: story.subject,
      narrative: story.narrative,
      context: story.context,
      createdAt: story.createdAt,
      published: story.published,
    });

    return { storage: "convex", story };
  }

  return { storage: "client", story };
}

export async function getStoryBySessionId(
  sessionId: string
): Promise<StoredStory | null> {
  const convex = getConvexClient();

  if (convex) {
    const story = await convex.query(api.stories.getBySessionId, { sessionId });
    if (story) {
      return {
        sessionId: story.sessionId,
        subject: story.subject,
        narrative: story.narrative,
        context: story.context as StoryContext,
        createdAt: story.createdAt,
        published: story.published,
      };
    }
  }

  return null;
}

export const LOCAL_STORY_PREFIX = "ellas-story-";
