"use client";

import { useMemo } from "react";
import { motion } from "framer-motion";
import type { StoryContext } from "@/lib/story-context";

type ProgressiveContextProps = {
  sessionId: string;
  context: StoryContext;
  turnCount: number;
};

type ContextItem = {
  id: string;
  text: string;
};

function buildContextItems(context: StoryContext): ContextItem[] {
  const items: ContextItem[] = [];

  if (context.subject.location || context.subject.era) {
    const locationPart = context.subject.location ?? "";
    const eraPart = context.subject.era ?? "";
    const combined = [locationPart, eraPart].filter(Boolean).join(", ");
    items.push({ id: `location-${combined}`, text: `📍 ${combined}` });
  }

  if (context.subject.name || context.subject.occupation) {
    const name = context.subject.name ?? "Sin nombre aún";
    const occupation = context.subject.occupation
      ? ` — ${context.subject.occupation}`
      : "";
    items.push({
      id: `subject-${name}-${context.subject.occupation ?? ""}`,
      text: `👤 ${name}${occupation}`,
    });
  }

  if (context.subject.relationship) {
    items.push({
      id: `relationship-${context.subject.relationship}`,
      text: `🤝 ${context.subject.relationship}`,
    });
  }

  if (context.themes.length > 0) {
    items.push({
      id: `themes-${context.themes.join("|")}`,
      text: `🧵 Temas: ${context.themes.join(", ")}`,
    });
  }

  for (const quote of context.quotes) {
    items.push({ id: `quote-${quote}`, text: `💬 "${quote}"` });
  }

  for (const fact of context.facts) {
    items.push({ id: `fact-${fact}`, text: `✦ ${fact}` });
  }

  return items;
}

export function ProgressiveContext({
  sessionId,
  context,
  turnCount,
}: ProgressiveContextProps) {
  const items = useMemo(() => buildContextItems(context), [context]);

  return (
    <aside className="progressive-context" aria-live="polite" key={sessionId}>
      <p className="progressive-context-title">Lo que vamos aprendiendo</p>
      <div className="progressive-context-list">
        {items.length === 0 ? (
          <p className="progressive-context-item">Empieza hablando de alguien importante para ti.</p>
        ) : (
          items.map((item) => (
            <motion.p
              key={item.id}
              className="progressive-context-item"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.48, ease: "easeOut" }}
            >
              {item.text}
            </motion.p>
          ))
        )}
      </div>
      {turnCount > 0 && (
        <p
          className="progressive-context-title"
          style={{ marginTop: "1.25rem", marginBottom: 0 }}
        >
          {turnCount} {turnCount === 1 ? "pregunta" : "preguntas"}
        </p>
      )}
    </aside>
  );
}
