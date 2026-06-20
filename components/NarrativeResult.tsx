"use client";

import { useMemo } from "react";
import type { StoryContext } from "@/lib/story-context";

type NarrativeResultProps = {
  subjectName?: string;
  narrative: string;
  context: StoryContext;
};

export function NarrativeResult({
  subjectName,
  narrative,
  context,
}: NarrativeResultProps) {
  const summaryItems = useMemo(() => {
    const items: string[] = [];

    if (context.subject.name) items.push(`Nombre: ${context.subject.name}`);
    if (context.subject.relationship) {
      items.push(`Relación: ${context.subject.relationship}`);
    }
    if (context.subject.location) items.push(`Lugar: ${context.subject.location}`);
    if (context.subject.era) items.push(`Época: ${context.subject.era}`);
    if (context.subject.occupation) {
      items.push(`Ocupación: ${context.subject.occupation}`);
    }
    if (context.themes.length > 0) {
      items.push(`Temas: ${context.themes.join(", ")}`);
    }
    if (context.facts.length > 0) {
      items.push(...context.facts.map((fact) => `Hecho: ${fact}`));
    }
    if (context.quotes.length > 0) {
      items.push(...context.quotes.map((quote) => `Cita: "${quote}"`));
    }

    return items;
  }, [context]);

  const handleShare = () => {
    window.alert("Compartir en Ellas estará disponible pronto.");
  };

  const handleDownloadPdf = () => {
    window.print();
  };

  return (
    <article className="narrative-result">
      <h1 className="narrative-heading">
        {subjectName ? `Historia de ${subjectName}` : "Historia recopilada"}
      </h1>
      <div className="narrative-body">
        {narrative.split("\n\n").map((paragraph, index) => (
          <p key={`paragraph-${index}`} style={{ marginBottom: "1.2rem" }}>
            {paragraph}
          </p>
        ))}
      </div>
      <div className="narrative-actions">
        <button
          type="button"
          className="narrative-btn narrative-btn-primary"
          onClick={handleShare}
        >
          Compartir en Ellas
        </button>
        <button type="button" className="narrative-btn" onClick={handleDownloadPdf}>
          Descargar PDF
        </button>
      </div>
      <section className="narrative-context-summary">
        <h2>Datos recopilados</h2>
        <ul>
          {summaryItems.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </section>
    </article>
  );
}
