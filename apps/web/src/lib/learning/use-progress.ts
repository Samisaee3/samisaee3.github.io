"use client";
import { useMemo } from "react";
import { useLocalString, writeLocal } from "@/components/learn/shared";
import { parseProgress, type Progress } from "./progress";

export const PROGRESS_KEY = "hamla:learn";
export function useProgress(): Progress {
  const raw = useLocalString(PROGRESS_KEY);
  return useMemo(() => parseProgress(raw), [raw]);
}
/** Reads the latest saved progress first, so two open tabs don't undo each other. */
export function updateProgress(change: (p: Progress) => Progress) {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(PROGRESS_KEY);
  } catch {
    /* storage unavailable */
  }
  writeLocal(PROGRESS_KEY, JSON.stringify(change(parseProgress(raw))));
}
