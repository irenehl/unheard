import { ConvexHttpClient } from "convex/browser";
import { api } from "@/convex/_generated/api";
import {
  createEmptyStoryContext,
  type StoryContext,
  type StoryContextUpdate,
} from "@/lib/story-context";
import { getNormalizedConvexUrl, isConvexConfigured } from "@/lib/convexUrl";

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

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export function parseStoryContext(value: unknown): StoryContext {
  if (!isRecord(value)) {
    return createEmptyStoryContext();
  }

  const subject = isRecord(value.subject) ? value.subject : {};
  const themes = Array.isArray(value.themes)
    ? value.themes.filter((item): item is string => typeof item === "string")
    : [];
  const facts = Array.isArray(value.facts)
    ? value.facts.filter((item): item is string => typeof item === "string")
    : [];
  const quotes = Array.isArray(value.quotes)
    ? value.quotes.filter((item): item is string => typeof item === "string")
    : [];
  const questionHistory = Array.isArray(value.questionHistory)
    ? value.questionHistory.filter((item): item is string => typeof item === "string")
    : [];

  const emotionalTone =
    value.emotionalTone === "celebratory" ||
    value.emotionalTone === "grief" ||
    value.emotionalTone === "proud" ||
    value.emotionalTone === "mixed" ||
    value.emotionalTone === "reflective"
      ? value.emotionalTone
      : "reflective";

  const depth =
    typeof value.depth === "number"
      ? Math.max(0, Math.min(10, value.depth))
      : 0;

  return {
    subject: {
      name: typeof subject.name === "string" ? subject.name : undefined,
      relationship:
        typeof subject.relationship === "string"
          ? subject.relationship
          : undefined,
      era: typeof subject.era === "string" ? subject.era : undefined,
      location:
        typeof subject.location === "string" ? subject.location : undefined,
      occupation:
        typeof subject.occupation === "string" ? subject.occupation : undefined,
    },
    themes,
    facts,
    quotes,
    emotionalTone,
    questionHistory,
    depth,
  };
}

export type PersistedInterviewSession = StoryContextUpdate & {
  updatedAt: number;
};

export async function persistInterviewSession(
  sessionId: string,
  update: StoryContextUpdate,
  createdAt?: number
): Promise<void> {
  const convex = getConvexClient();
  if (!convex) {
    return;
  }

  const updatedAt = Date.now();

  await convex.mutation(api.interviewSessions.upsert, {
    sessionId,
    context: update.context,
    turnCount: update.turnCount,
    readyForNarrative: update.readyForNarrative,
    updatedAt,
    createdAt,
  });
}

export async function loadInterviewSession(
  sessionId: string
): Promise<PersistedInterviewSession | null> {
  const convex = getConvexClient();
  if (!convex) {
    return null;
  }

  const record = await convex.query(api.interviewSessions.getBySessionId, {
    sessionId,
  });

  if (!record) {
    return null;
  }

  return {
    context: parseStoryContext(record.context),
    turnCount: record.turnCount,
    readyForNarrative: record.readyForNarrative,
    updatedAt: record.updatedAt,
  };
}
