"use client";
// What to do next, and how to open it: the same answer on the home page, the course page and after a lesson.
import { useRouter } from "next/navigation";
import { startLesson } from "@/components/academy/store";
import { LESSONS, lessonProgress, missionsFor, stepHref, type Lesson } from "@/lib/academy/lessons";
import type { Course } from "@/lib/learning/content";
import { nextStep, type Progress } from "@/lib/learning/progress";
import { useSim } from "@/lib/sim/provider";
import { useAnswers } from "@/components/academy/store";

export const missionIds = (c: Course) => (u: { n: number }) => missionsFor(c.id, u.n).map((m) => m.id);

export interface NextUp { label: string; title: string; href?: string; mission?: Lesson }
export function nextUp(p: Progress, c: Course): NextUp {
  const n = nextStep(p, c, missionIds(c));
  if (n.kind === "finished") return { label: "أنهيت المسار", title: c.title, href: `/academy/course?c=${c.id}` };
  if (n.kind === "test") return { label: `اختبار الوحدة ${n.unit.n}`, title: n.unit.title, href: `/academy/test?c=${c.id}&u=${n.unit.n}` };
  if (n.kind === "mission") {
    const mission = LESSONS.find((l) => l.id === n.id)!;
    return { label: `مهمة الوحدة ${n.unit.n}، في المحاكي`, title: mission.title, mission };
  }
  return { label: `الوحدة ${n.unit.n}: ${n.unit.title}`, title: n.unit.lessons.find((l) => l.id === n.id)!.title, href: `/academy/lesson?id=${n.id}` };
}

/** Opens a mission on its first unfinished screen, with the guide panel beside it. */
export function useOpenMission() {
  const { state } = useSim();
  const answers = useAnswers();
  const router = useRouter();
  return (m: Lesson) => {
    const step = m.steps[Math.max(0, lessonProgress(m, state, answers).next)];
    const first = step?.kind === "do" ? step : m.steps.find((s) => s.kind === "do");
    startLesson(m.id);
    router.push(first?.kind === "do" ? stepHref(first, state) : m.track === "google" ? "/google/aw/campaigns" : "/meta/adsmanager/manage/campaigns");
  };
}
