"use client";

import { useEffect, useState } from "react";
import { NarrativeResult } from "@/components/NarrativeResult";
import { LOCAL_STORY_PREFIX, type StoredStory } from "@/lib/story-storage";
import { parseStoryContext } from "@/lib/interview-session-persistence";

type ResultPageProps = {
  params: Promise<{ sessionId: string }>;
};

export default function InterviewResultPage({ params }: ResultPageProps) {
  const [sessionId, setSessionId] = useState<string>("");
  const [story, setStory] = useState<StoredStory | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    void params.then(({ sessionId: id }) => {
      setSessionId(id);
    });
  }, [params]);

  useEffect(() => {
    if (!sessionId) return;

    const loadStory = async () => {
      setLoading(true);
      setError(null);

      try {
        const response = await fetch(
          `/api/interview/story/${encodeURIComponent(sessionId)}`
        );

        if (response.ok) {
          const payload = (await response.json()) as StoredStory;
          setStory(payload);
          return;
        }

        const local = localStorage.getItem(`${LOCAL_STORY_PREFIX}${sessionId}`);
        if (local) {
          const parsed = JSON.parse(local) as StoredStory;
          setStory({
            ...parsed,
            context: parseStoryContext(parsed.context),
          });
          return;
        }

        setError("No encontramos la historia de esta sesión.");
      } catch {
        setError("No se pudo cargar la historia.");
      } finally {
        setLoading(false);
      }
    };

    void loadStory();
  }, [sessionId]);

  if (loading) {
    return (
      <main className="interview-shell">
        <p className="interview-status">Cargando historia...</p>
      </main>
    );
  }

  if (error || !story) {
    return (
      <main className="interview-shell">
        <p className="interview-error">{error ?? "Historia no disponible."}</p>
      </main>
    );
  }

  return (
    <main className="interview-shell">
      <NarrativeResult
        subjectName={story.subject.name}
        narrative={story.narrative}
        context={story.context}
      />
    </main>
  );
}
