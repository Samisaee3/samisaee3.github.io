// What the learner is doing, kept in this browser only: the open lesson and the answers to its questions. Whether a step is
// done is never stored: it is read from the workspace each time (lib/academy/lessons.ts).
import { useMemo } from "react";
import { useLocalString, writeLocal } from "@/components/learn/shared";
import type { Answers } from "@/lib/academy/lessons";

const ACTIVE = "paperbid:academy:lesson";
const ANSWERS = "paperbid:academy:answers";
const OPEN = "paperbid:academy:open";

export const startLesson = (id: string | null) => (writeLocal(OPEN, "1"), writeLocal(ACTIVE, id ?? ""));
export const useActiveLesson = () => useLocalString(ACTIVE) || null;
export const useCoachOpen = () => useLocalString(OPEN) !== "0";
export const setCoachOpen = (v: boolean) => writeLocal(OPEN, v ? "1" : "0");

function parse(raw: string | null): Answers {
  try {
    const v: unknown = JSON.parse(raw ?? "{}");
    return v && typeof v === "object" && !Array.isArray(v) ? (v as Answers) : {};
  } catch {
    return {};
  }
}
export function useAnswers(): Answers {
  const raw = useLocalString(ANSWERS);
  return useMemo(() => parse(raw), [raw]);
}
export function saveAnswer(key: string, value: number, all: Answers) {
  writeLocal(ANSWERS, JSON.stringify({ ...all, [key]: value }));
}
