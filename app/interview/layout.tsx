import type { Metadata } from "next";
import "./interview.css";

export const metadata: Metadata = {
  title: "Entrevista de historia oral",
  description:
    "Voice agent de captura de historias orales para Ellas — entrevista guiada por IA.",
};

export default function InterviewLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <div className="interview-root">{children}</div>;
}
