import { CLAUDE_SONNET, getAnthropicClient } from "@/lib/anthropic";
import type { StoryContext } from "@/lib/story-context";

export async function generateNarrative(context: StoryContext): Promise<string> {
  const client = getAnthropicClient();

  const narrativePrompt = `You are a literary journalist. Based on this oral history context, write a short narrative portrait (300-400 words) of the person described.

Context: ${JSON.stringify(context)}

Requirements:
- Write in third person
- Open with a specific, concrete detail — not a generalization
- Weave in the actual quotes provided
- Capture the era and place she lived in
- End with something that makes clear why her story matters
- Tone: warm but not sentimental. Respectful but not hagiographic.
- Language: match the language of the quotes (Spanish or English)`;

  if (!client) {
    return buildFallbackNarrative(context);
  }

  const response = await client.messages.create({
    model: CLAUDE_SONNET,
    max_tokens: 1200,
    temperature: 0.7,
    messages: [{ role: "user", content: narrativePrompt }],
  });

  const textBlock = response.content.find((block) => block.type === "text");
  const narrative = textBlock?.type === "text" ? textBlock.text.trim() : "";

  if (!narrative) {
    return buildFallbackNarrative(context);
  }

  return narrative;
}

function buildFallbackNarrative(context: StoryContext): string {
  const name = context.subject.name ?? "Ella";
  const location = context.subject.location ?? "un lugar que guarda su memoria";
  const era = context.subject.era ?? "una época marcada por el esfuerzo diario";
  const quote =
    context.quotes[0] ??
    "Su presencia dejó una huella que todavía se siente en quienes la recuerdan.";

  const facts = context.facts.slice(0, 3).join(" ");
  const themes = context.themes.join(", ");

  return `${name} vivió en ${location}, en ${era}. ${facts} Quienes la conocieron recuerdan su manera de estar en el mundo: ${quote} Entre los temas que atravesaron su vida están ${themes}, no como etiquetas, sino como experiencias vividas con cuerpo y decisión. Esta historia importa porque nombra a alguien que el registro oficial muchas veces no incluyó, y porque convierte recuerdos hablados en memoria compartida.`;
}
