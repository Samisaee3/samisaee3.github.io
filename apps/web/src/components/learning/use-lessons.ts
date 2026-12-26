"use client";
import { useEffect, useState } from "react";
import { loadLessons, type CourseId, type LessonDoc } from "@/lib/learning/content";

/** The lessons of the given courses; undefined while loading, null when they couldn't be loaded. */
export function useLessons(ids: CourseId[]): Record<string, LessonDoc> | undefined | null {
  const key = [...new Set(ids)].sort().join();
  const [got, setGot] = useState<{ key: string; all: Record<string, LessonDoc> | null }>();
  useEffect(() => {
    let on = true;
    Promise.all((key ? key.split(",") : []).map((c) => loadLessons(c as CourseId))).then(
      (all) => on && setGot({ key, all: Object.assign({}, ...all) as Record<string, LessonDoc> }),
      () => on && setGot({ key, all: null }),
    );
    return () => {
      on = false;
    };
  }, [key]);
  return got?.key === key ? got.all : undefined;
}
