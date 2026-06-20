import { ConvexHttpClient } from "convex/browser";
import { api } from "@/convex/_generated/api";
import type { StoryContext } from "@/lib/story-context";
import { parseStoryContext } from "@/lib/interview-session-persistence";
import { getNormalizedConvexUrl, isConvexConfigured } from "@/lib/convexUrl";

export type StoredStory = {
  sessionId: string;
  subject: StoryContext["subject"];
  narrative: string;
  context: StoryContext;
  createdAt: number;
  published: boolean;
};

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
        context: parseStoryContext(story.context),
        createdAt: story.createdAt,
        published: story.published,
      };
    }
  }

  return null;
}

export const LOCAL_STORY_PREFIX = "ellas-story-";
