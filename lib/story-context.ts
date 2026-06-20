export type EmotionalTone =
  | "reflective"
  | "celebratory"
  | "grief"
  | "proud"
  | "mixed";

export type StorySubject = {
  name?: string;
  relationship?: string;
  era?: string;
  location?: string;
  occupation?: string;
};

export type StoryContext = {
  subject: StorySubject;
  themes: string[];
  facts: string[];
  quotes: string[];
  emotionalTone: EmotionalTone;
  questionHistory: string[];
  depth: number;
};

export type StoryContextUpdate = {
  context: StoryContext;
  turnCount: number;
  readyForNarrative: boolean;
};

export function createEmptyStoryContext(): StoryContext {
  return {
    subject: {},
    themes: [],
    facts: [],
    quotes: [],
    emotionalTone: "reflective",
    questionHistory: [],
    depth: 0,
  };
}

export function mergeUniqueStrings(
  existing: string[],
  incoming: string[]
): string[] {
  const seen = new Set(existing.map((item) => item.toLowerCase().trim()));
  const merged = [...existing];

  for (const item of incoming) {
    const normalized = item.trim();
    if (!normalized) continue;
    const key = normalized.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    merged.push(normalized);
  }

  return merged;
}
