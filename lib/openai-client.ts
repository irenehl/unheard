import OpenAI from "openai";

export function getOptionalOpenAIClient(): OpenAI | null {
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey) {
    return null;
  }

  return new OpenAI({ apiKey });
}

export const OPENAI_CONTEXT_MODEL = "gpt-4o-mini";
export const OPENAI_NARRATIVE_MODEL = "gpt-4o";

async function readChatCompletion(
  client: OpenAI,
  options: {
    model: string;
    system: string;
    user: string;
    maxTokens: number;
    temperature: number;
  }
): Promise<string> {
  const response = await client.chat.completions.create({
    model: options.model,
    max_tokens: options.maxTokens,
    temperature: options.temperature,
    messages: [
      { role: "system", content: options.system },
      { role: "user", content: options.user },
    ],
  });

  return response.choices[0]?.message?.content?.trim() ?? "";
}

export async function completeWithOpenAI(options: {
  model: string;
  system: string;
  user: string;
  maxTokens: number;
  temperature: number;
}): Promise<string | null> {
  const client = getOptionalOpenAIClient();
  if (!client) {
    return null;
  }

  return readChatCompletion(client, options);
}
