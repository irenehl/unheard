import Anthropic from "@anthropic-ai/sdk";

export function getAnthropicClient(): Anthropic | null {
  const apiKey = process.env.ANTHROPIC_API_KEY?.trim();
  if (!apiKey) {
    return null;
  }

  return new Anthropic({ apiKey });
}

export function requireAnthropicClient(): Anthropic {
  const client = getAnthropicClient();
  if (!client) {
    throw new Error("Missing ANTHROPIC_API_KEY environment variable");
  }
  return client;
}

export const CLAUDE_SONNET = "claude-sonnet-4-20250514";
export const CLAUDE_HAIKU = "claude-3-5-haiku-20241022";
