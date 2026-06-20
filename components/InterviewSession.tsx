"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Vapi from "@vapi-ai/web";
import { ProgressiveContext } from "@/components/ProgressiveContext";
import {
  createEmptyStoryContext,
  type StoryContext,
  type StoryContextUpdate,
} from "@/lib/story-context";
import { LOCAL_STORY_PREFIX } from "@/lib/story-storage";
import {
  getVapiAssistantId,
  getVapiPublicKey,
} from "@/lib/vapi";

type InterviewPhase = "intro" | "active" | "processing" | "error";

type MicState = "idle" | "listening" | "speaking" | "processing";

function MicIcon() {
  return (
    <svg
      className="interview-mic-icon"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      aria-hidden="true"
    >
      <path d="M12 14a3 3 0 0 0 3-3V6a3 3 0 1 0-6 0v5a3 3 0 0 0 3 3Z" />
      <path d="M19 11a7 7 0 0 1-14 0" />
      <path d="M12 18v3" />
    </svg>
  );
}

export function InterviewSession() {
  const [phase, setPhase] = useState<InterviewPhase>("intro");
  const [sessionId, setSessionId] = useState<string>("");
  const [context, setContext] = useState<StoryContext>(createEmptyStoryContext());
  const [turnCount, setTurnCount] = useState(0);
  const [micState, setMicState] = useState<MicState>("idle");
  const [status, setStatus] = useState("Lista para escuchar.");
  const [error, setError] = useState<string | null>(null);
  const [callEnded, setCallEnded] = useState(false);

  const vapiRef = useRef<Vapi | null>(null);
  const readyRef = useRef(false);
  const contextRef = useRef(context);
  const callActiveRef = useRef(false);
  const finalizingRef = useRef(false);

  const publicKey = getVapiPublicKey();
  const assistantId = getVapiAssistantId();
  const isConfigured = Boolean(publicKey && assistantId);

  useEffect(() => {
    contextRef.current = context;
  }, [context]);

  const finalizeInterview = useCallback(async (finalContext: StoryContext) => {
    if (finalizingRef.current) {
      return;
    }

    finalizingRef.current = true;
    setPhase("processing");
    setMicState("processing");
    setStatus("Escribiendo su historia...");
    setError(null);

    try {
      const response = await fetch("/api/generate-narrative", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId,
          context: finalContext,
        }),
      });

      if (!response.ok) {
        const payload = (await response.json()) as { error?: string };
        throw new Error(payload.error ?? "No se pudo generar la narrativa");
      }

      const payload = (await response.json()) as {
        storage: "convex" | "client";
        story: {
          sessionId: string;
          narrative: string;
          context: StoryContext;
          subject: StoryContext["subject"];
          createdAt: number;
          published: boolean;
        };
      };

      localStorage.setItem(
        `${LOCAL_STORY_PREFIX}${sessionId}`,
        JSON.stringify(payload.story)
      );

      window.location.href = `/interview/${sessionId}/result`;
    } catch (finalizeError) {
      finalizingRef.current = false;
      setPhase("error");
      setMicState("idle");
      setError(
        finalizeError instanceof Error
          ? finalizeError.message
          : "Error al generar la narrativa"
      );
    }
  }, [sessionId]);

  const handleContextUpdate = useCallback((update: StoryContextUpdate) => {
    setContext(update.context);
    setTurnCount(update.turnCount);
    readyRef.current = update.readyForNarrative;

    if (update.readyForNarrative) {
      setStatus("Tenemos una historia hermosa. Cerrando entrevista...");
    }
  }, []);

  useEffect(() => {
    if (phase !== "active" || !sessionId) return;

    const source = new EventSource(
      `/api/interview/context?sessionId=${encodeURIComponent(sessionId)}`
    );

    source.onmessage = (event) => {
      try {
        const update = JSON.parse(event.data) as StoryContextUpdate;
        handleContextUpdate(update);
      } catch {
        // Ignore malformed SSE payloads.
      }
    };

    source.onerror = () => {
      setError((current) =>
        current ??
          "Se perdió la conexión en tiempo real. La entrevista continúa."
      );
    };

    return () => {
      source.close();
    };
  }, [phase, sessionId, handleContextUpdate]);

  useEffect(() => {
    if (!publicKey) return;

    const vapi = new Vapi(publicKey);
    vapiRef.current = vapi;

    vapi.on("call-start", () => {
      callActiveRef.current = true;
      setCallEnded(false);
      setMicState("listening");
      setStatus("Escuchando...");
      setError(null);
    });

    vapi.on("speech-start", () => {
      setMicState("speaking");
      setStatus("Hablando...");
    });

    vapi.on("speech-end", () => {
      setMicState("listening");
      setStatus("Escuchando...");
    });

    vapi.on("call-end", () => {
      callActiveRef.current = false;
      setCallEnded(true);
      setMicState("processing");

      if (readyRef.current) {
        void finalizeInterview(contextRef.current);
      } else {
        setMicState("idle");
        setStatus("Llamada finalizada.");
      }
    });

    vapi.on("error", (vapiError) => {
      console.error("VAPI error:", vapiError);
      setError("Ocurrió un error con la llamada de voz.");
      setMicState("idle");
    });

    return () => {
      vapi.stop();
      vapiRef.current = null;
    };
  }, [publicKey, finalizeInterview]);

  const resetToIntro = () => {
    finalizingRef.current = false;
    readyRef.current = false;
    callActiveRef.current = false;
    setSessionId("");
    setContext(createEmptyStoryContext());
    setTurnCount(0);
    setMicState("idle");
    setStatus("Lista para escuchar.");
    setError(null);
    setCallEnded(false);
    setPhase("intro");
  };

  const startInterview = async () => {
    if (!isConfigured) {
      setError(
        "Configura NEXT_PUBLIC_VAPI_PUBLIC_KEY y NEXT_PUBLIC_VAPI_ASSISTANT_ID para iniciar la entrevista."
      );
      return;
    }

    const nextSessionId = crypto.randomUUID();
    setSessionId(nextSessionId);
    setContext(createEmptyStoryContext());
    setTurnCount(0);
    readyRef.current = false;
    finalizingRef.current = false;
    setError(null);

    const sessionResponse = await fetch("/api/interview/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sessionId: nextSessionId }),
    });

    if (!sessionResponse.ok) {
      setError("No se pudo inicializar la sesión.");
      return;
    }

    setPhase("active");

    try {
      await vapiRef.current?.start(assistantId!, {
        metadata: { sessionId: nextSessionId },
      });
    } catch (startError) {
      console.error("VAPI start error:", startError);
      setError("No se pudo iniciar la llamada de voz. Revisa permisos del micrófono.");
      setPhase("intro");
    }
  };

  const stopInterview = () => {
    vapiRef.current?.stop();
  };

  if (phase === "intro") {
    return (
      <section className="interview-intro">
        <h1 className="interview-title">Cuéntame de alguien</h1>
        <p className="interview-subtitle">
          Una entrevista de historia oral. Tú hablas, nosotros escuchamos.
        </p>
        <button
          type="button"
          className="interview-start-btn"
          onClick={() => void startInterview()}
        >
          Empezar entrevista
        </button>
        {error && <p className="interview-error">{error}</p>}
        {!isConfigured && (
          <p className="interview-error" style={{ marginTop: "1rem" }}>
            Demo requiere claves VAPI en variables de entorno.
          </p>
        )}
      </section>
    );
  }

  if (phase === "processing") {
    return (
      <section className="interview-processing">
        <p className="interview-processing-text">
          <span className="interview-typewriter">Escribiendo su historia...</span>
        </p>
      </section>
    );
  }

  if (phase === "error") {
    return (
      <section className="interview-intro">
        <h1 className="interview-title">Algo salió mal</h1>
        <p className="interview-error">{error ?? "No se pudo completar la entrevista."}</p>
        <div style={{ display: "flex", gap: "0.75rem", justifyContent: "center" }}>
          {readyRef.current && (
            <button
              type="button"
              className="interview-start-btn"
              onClick={() => void finalizeInterview(contextRef.current)}
            >
              Reintentar escritura
            </button>
          )}
          <button type="button" className="interview-start-btn" onClick={resetToIntro}>
            Volver al inicio
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="interview-active">
      <div className="interview-turn-counter">{turnCount} preguntas</div>
      <div className="interview-stage">
        <button
          type="button"
          className="interview-mic-btn"
          data-state={micState}
          onClick={stopInterview}
          aria-label="Finalizar entrevista"
        >
          <MicIcon />
        </button>
        <p className="interview-status">{status}</p>
        {error && <p className="interview-error">{error}</p>}
        {callEnded && micState === "idle" && status === "Llamada finalizada." && (
          <button type="button" className="interview-start-btn" onClick={resetToIntro}>
            Nueva entrevista
          </button>
        )}
      </div>
      <ProgressiveContext
        sessionId={sessionId}
        context={context}
        turnCount={turnCount}
      />
    </section>
  );
}
