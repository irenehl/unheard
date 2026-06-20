import {
  createEmptyStoryContext,
  mergeUniqueStrings,
  type EmotionalTone,
  type StoryContext,
} from "@/lib/story-context";
import {
  CLAUDE_HAIKU,
  getAnthropicClient,
} from "@/lib/anthropic";

type ExtractedContextPayload = {
  subject?: Partial<StoryContext["subject"]>;
  themes?: string[];
  facts?: string[];
  quotes?: string[];
  emotionalTone?: EmotionalTone;
  depthDelta?: number;
};

const VALID_EMOTIONAL_TONES: EmotionalTone[] = [
  "reflective",
  "celebratory",
  "grief",
  "proud",
  "mixed",
];

function parseJsonPayload<T>(raw: string): T | null {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/);
  const candidate = fenced?.[1]?.trim() ?? trimmed;

  try {
    return JSON.parse(candidate) as T;
  } catch {
    const start = candidate.indexOf("{");
    const end = candidate.lastIndexOf("}");
    if (start === -1 || end === -1 || end <= start) {
      return null;
    }

    try {
      return JSON.parse(candidate.slice(start, end + 1)) as T;
    } catch {
      return null;
    }
  }
}

function mergeSubject(
  existing: StoryContext["subject"],
  incoming: Partial<StoryContext["subject"]> | undefined
): StoryContext["subject"] {
  if (!incoming) return existing;

  return {
    name: incoming.name?.trim() || existing.name,
    relationship: incoming.relationship?.trim() || existing.relationship,
    era: incoming.era?.trim() || existing.era,
    location: incoming.location?.trim() || existing.location,
    occupation: incoming.occupation?.trim() || existing.occupation,
  };
}

function normalizeEmotionalTone(value: unknown): EmotionalTone {
  if (
    typeof value === "string" &&
    VALID_EMOTIONAL_TONES.includes(value as EmotionalTone)
  ) {
    return value as EmotionalTone;
  }
  return "reflective";
}

function heuristicExtract(
  transcript: string,
  existing: StoryContext
): StoryContext {
  const next = structuredClone(existing);
  const quoted = transcript.match(/"([^"]{8,})"/g);
  if (quoted) {
    next.quotes = mergeUniqueStrings(
      next.quotes,
      quoted.map((item) => item.replace(/^"|"$/g, ""))
    );
  }

  const sentences = transcript
    .split(/[.!?]+/)
    .map((part) => part.trim())
    .filter((part) => part.length > 12);

  if (sentences.length > 0) {
    next.facts = mergeUniqueStrings(next.facts, sentences.slice(0, 2));
  }

  next.depth = Math.min(10, next.depth + 1);
  return next;
}

export async function extractContextFromTranscript(
  transcript: string,
  existing: StoryContext = createEmptyStoryContext()
): Promise<StoryContext> {
  const trimmedTranscript = transcript.trim();
  if (!trimmedTranscript) {
    return existing;
  }

  const client = getAnthropicClient();
  if (!client) {
    return heuristicExtract(trimmedTranscript, existing);
  }

  const response = await client.messages.create({
    model: CLAUDE_HAIKU,
    max_tokens: 800,
    temperature: 0.2,
    system: `You extract structured oral-history context from one interview turn.
Return ONLY valid JSON with this shape:
{
  "subject": { "name": "...", "relationship": "...", "era": "...", "location": "...", "occupation": "..." },
  "themes": ["..."],
  "facts": ["..."],
  "quotes": ["..."],
  "emotionalTone": "reflective|celebratory|grief|proud|mixed",
  "depthDelta": 1
}
Rules:
- Only include fields newly supported by this turn.
- facts must be concrete, specific statements.
- quotes must be verbatim phrases from the user about the subject.
- themes should be short labels like "migración", "maternidad", "trabajo".
- depthDelta is 0-2 based on how much deeper this answer goes.`,
    messages: [
      {
        role: "user",
        content: `Existing context:\n${JSON.stringify(existing, null, 2)}\n\nLatest user turn:\n${trimmedTranscript}`,
      },
    ],
  });

  const textBlock = response.content.find((block) => block.type === "text");
  const parsed = textBlock?.type === "text"
    ? parseJsonPayload<ExtractedContextPayload>(textBlock.text)
    : null;

  if (!parsed) {
    return heuristicExtract(trimmedTranscript, existing);
  }

  const depthDelta =
    typeof parsed.depthDelta === "number"
      ? Math.max(0, Math.min(2, parsed.depthDelta))
      : 1;

  return {
    subject: mergeSubject(existing.subject, parsed.subject),
    themes: mergeUniqueStrings(existing.themes, parsed.themes ?? []),
    facts: mergeUniqueStrings(existing.facts, parsed.facts ?? []),
    quotes: mergeUniqueStrings(existing.quotes, parsed.quotes ?? []),
    emotionalTone: parsed.emotionalTone
      ? normalizeEmotionalTone(parsed.emotionalTone)
      : existing.emotionalTone,
    questionHistory: existing.questionHistory,
    depth: Math.min(10, existing.depth + depthDelta),
  };
}

export async function generateNextQuestion(
  context: StoryContext,
  suggestedNextFocus?: string
): Promise<string> {
  const client = getAnthropicClient();

  const fallbackQuestion = buildFallbackQuestion(context, suggestedNextFocus);

  if (!client) {
    return fallbackQuestion;
  }

  const response = await client.messages.create({
    model: CLAUDE_HAIKU,
    max_tokens: 180,
    temperature: 0.6,
    system: `You write one oral-history interview question at a time.
Rules:
- Ask exactly one question.
- Never repeat a question from questionHistory.
- Be warm, curious, and specific.
- Match the language of existing quotes/facts (Spanish or English).
- Do not summarize what the user said.
- Return only the question text, no quotes or prefix.`,
    messages: [
      {
        role: "user",
        content: `Context:\n${JSON.stringify(context, null, 2)}\n\nSuggested focus: ${suggestedNextFocus ?? "none"}\n\nWrite the next best question.`,
      },
    ],
  });

  const textBlock = response.content.find((block) => block.type === "text");
  const question =
    textBlock?.type === "text" ? textBlock.text.trim().replace(/^["']|["']$/g, "") : "";

  if (!question) {
    return fallbackQuestion;
  }

  const normalized = question.toLowerCase();
  const isDuplicate = context.questionHistory.some(
    (asked) => asked.toLowerCase() === normalized
  );

  return isDuplicate ? fallbackQuestion : question;
}

function buildFallbackQuestion(
  context: StoryContext,
  suggestedNextFocus?: string
): string {
  if (!context.subject.name) {
    return "¿Cómo se llamaba esa persona y qué relación tenías con ella?";
  }

  if (!context.subject.location && !context.subject.era) {
    return `¿Dónde y en qué época vivió ${context.subject.name}?`;
  }

  if (context.facts.length < 3) {
    return suggestedNextFocus
      ? `¿Puedes contarme más sobre ${suggestedNextFocus}?`
      : `¿Qué recuerdo concreto te viene a la mente cuando piensas en ${context.subject.name}?`;
  }

  if (context.quotes.length < 2) {
    return `¿Hay alguna frase o dicho que ${context.subject.name} repetía y que todavía recuerdas?`;
  }

  if (context.themes.length < 2) {
    return `¿Qué otro aspecto de su vida te gustaría que no quede en el olvido?`;
  }

  return `¿Hay algo más sobre ${context.subject.name} que sientas importante contar?`;
}

export function isReadyForNarrative(context: StoryContext): boolean {
  return (
    Boolean(context.subject.name?.trim()) &&
    context.facts.length >= 3 &&
    context.themes.length >= 2 &&
    context.depth >= 5
  );
}

export async function processInterviewTurn(
  transcript: string,
  existing: StoryContext,
  suggestedNextFocus?: string
): Promise<{ context: StoryContext; nextQuestion: string; ready: boolean }> {
  const extracted = await extractContextFromTranscript(transcript, existing);
  const ready = isReadyForNarrative(extracted);

  if (ready) {
    return {
      context: extracted,
      nextQuestion: "READY_FOR_NARRATIVE",
      ready: true,
    };
  }

  const nextQuestion = await generateNextQuestion(
    extracted,
    suggestedNextFocus
  );

  const context: StoryContext = {
    ...extracted,
    questionHistory: mergeUniqueStrings(extracted.questionHistory, [
      nextQuestion,
    ]),
  };

  return {
    context,
    nextQuestion,
    ready: false,
  };
}
