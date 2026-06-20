import {
  createEmptyStoryContext,
  type StoryContext,
  type StoryContextUpdate,
} from "@/lib/story-context";
import { persistInterviewSession, loadInterviewSession } from "@/lib/interview-session-persistence";

type Listener = (update: StoryContextUpdate) => void;

type SessionRecord = {
  sessionId: string;
  context: StoryContext;
  turnCount: number;
  readyForNarrative: boolean;
  listeners: Set<Listener>;
  createdAt: number;
};

declare global {
  var __ellasInterviewSessions: Map<string, SessionRecord> | undefined;
}

const sessions: Map<string, SessionRecord> =
  globalThis.__ellasInterviewSessions ??
  (globalThis.__ellasInterviewSessions = new Map());

function toUpdate(session: SessionRecord): StoryContextUpdate {
  return {
    context: session.context,
    turnCount: session.turnCount,
    readyForNarrative: session.readyForNarrative,
  };
}

export function createInterviewSession(sessionId: string): StoryContextUpdate {
  const existing = sessions.get(sessionId);
  if (existing) {
    return toUpdate(existing);
  }

  const session: SessionRecord = {
    sessionId,
    context: createEmptyStoryContext(),
    turnCount: 0,
    readyForNarrative: false,
    listeners: new Set(),
    createdAt: Date.now(),
  };

  sessions.set(sessionId, session);
  return toUpdate(session);
}

export async function ensureInterviewSessionHydrated(
  sessionId: string
): Promise<StoryContextUpdate> {
  const existing = getInterviewSession(sessionId);
  if (existing) {
    return existing;
  }

  const remote = await loadInterviewSession(sessionId);
  if (remote) {
    return updateInterviewSession(
      sessionId,
      remote.context,
      remote.readyForNarrative
    );
  }

  return createInterviewSession(sessionId);
}

export async function createInterviewSessionPersisted(
  sessionId: string
): Promise<StoryContextUpdate> {
  const update = await ensureInterviewSessionHydrated(sessionId);
  const session = sessions.get(sessionId);
  await persistInterviewSession(sessionId, update, session?.createdAt);
  return update;
}

export function getInterviewSession(
  sessionId: string
): StoryContextUpdate | null {
  const session = sessions.get(sessionId);
  return session ? toUpdate(session) : null;
}

export function updateInterviewSession(
  sessionId: string,
  context: StoryContext,
  readyForNarrative: boolean
): StoryContextUpdate {
  let session = sessions.get(sessionId);

  if (!session) {
    createInterviewSession(sessionId);
    session = sessions.get(sessionId);
  }

  if (!session) {
    throw new Error(`Failed to initialize session ${sessionId}`);
  }

  session.context = context;
  session.turnCount = context.questionHistory.length;
  session.readyForNarrative = readyForNarrative;

  const update = toUpdate(session);
  for (const listener of session.listeners) {
    listener(update);
  }

  return update;
}

export async function updateInterviewSessionPersisted(
  sessionId: string,
  context: StoryContext,
  readyForNarrative: boolean
): Promise<StoryContextUpdate> {
  const update = updateInterviewSession(sessionId, context, readyForNarrative);
  const session = sessions.get(sessionId);
  await persistInterviewSession(sessionId, update, session?.createdAt);
  return update;
}

export function subscribeInterviewSession(
  sessionId: string,
  listener: Listener
): () => void {
  createInterviewSession(sessionId);
  const session = sessions.get(sessionId);
  if (!session) {
    return () => undefined;
  }

  session.listeners.add(listener);
  listener(toUpdate(session));

  return () => {
    session.listeners.delete(listener);
  };
}
