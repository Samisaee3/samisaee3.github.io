// The learner's progress: which lessons are done, what is due for review, mistakes, unit tests, missions and worksheets.
// Kept in this browser only. Pure functions over one plain object; use-progress.ts stores it.
import type { Answer } from "./answers.ts";
import type { Course, CourseId, Unit } from "./content.ts";

export interface LessonProgress {
  /** Current step and saved answers of an open lesson. */
  i: number;
  ans: Record<string, Answer>;
  doneAt?: string;
  /** Best share of steps right on the first try. */
  best?: number;
}
export interface Mistake {
  lesson: string;
  step: string;
  q: string;
  said: string;
  why: string;
  at: string;
  /** Right answers in review since; two clear it. */
  fixed: number;
}
export interface Progress {
  v: 1;
  course?: CourseId;
  lessons: Record<string, LessonProgress>;
  /** Next review per finished lesson; `n` counts reviews passed in a row. */
  due: Record<string, { on: string; n: number }>;
  mistakes: Mistake[];
  /** Best score per unit test, 0 to 100. */
  tests: Record<string, { best: number; at: string; tries: number }>;
  /** Missions finished in the simulators, by mission id. */
  missions: Record<string, string>;
  /** Worksheets: the learner's own answers. */
  sheets: Record<string, Record<string, string>>;
}

export const EMPTY: Progress = { v: 1, lessons: {}, due: {}, mistakes: [], tests: {}, missions: {}, sheets: {} };
export const PASS = 80;
/** Days between reviews. */
export const GAPS = [1, 3, 7, 21];
const MAX_MISTAKES = 200;

const isRecord = (v: unknown): v is Record<string, never> => !!v && typeof v === "object" && !Array.isArray(v);
/** Reads saved or imported progress; anything unusable becomes empty rather than breaking the page. */
export function parseProgress(raw: string | null): Progress {
  try {
    const p: unknown = JSON.parse(raw ?? "null");
    if (!isRecord(p) || (p as { v?: unknown }).v !== 1) return EMPTY;
    const x = p as Partial<Progress>;
    const rec = <T,>(v: unknown) => (isRecord(v) ? (v as Record<string, T>) : {});
    return {
      v: 1,
      course: typeof x.course === "string" ? x.course : undefined,
      lessons: Object.fromEntries(Object.entries(rec<LessonProgress>(x.lessons)).filter(([, l]) => isRecord(l)).map(([k, l]) => [k, { ...l, i: Number.isInteger(l.i) ? l.i : 0, ans: isRecord(l.ans) ? l.ans : {} }])),
      due: rec(x.due), tests: rec(x.tests), missions: rec(x.missions), sheets: rec(x.sheets),
      mistakes: Array.isArray(x.mistakes) ? x.mistakes.filter((m) => isRecord(m) && typeof m.lesson === "string") : [],
    };
  } catch {
    return EMPTY;
  }
}

/** Local calendar day, YYYY-MM-DD. */
export const day = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const plus = (d: Date, n: number) => day(new Date(d.getFullYear(), d.getMonth(), d.getDate() + n));

export const saveStep = (p: Progress, id: string, i: number, step: string, a: Answer): Progress => {
  const l = p.lessons[id] ?? { i: 0, ans: {} };
  return { ...p, lessons: { ...p.lessons, [id]: { ...l, i, ans: { ...l.ans, [step]: a } } } };
};
export const goTo = (p: Progress, id: string, i: number): Progress => ({ ...p, lessons: { ...p.lessons, [id]: { ...(p.lessons[id] ?? { ans: {} }), i } } });
export const restart = (p: Progress, id: string): Progress => ({ ...p, lessons: { ...p.lessons, [id]: { ...p.lessons[id], i: 0, ans: {} } } });

export function finishLesson(p: Progress, id: string, share: number, now: Date, review = true): Progress {
  const l = p.lessons[id] ?? { i: 0, ans: {} };
  return {
    ...p,
    lessons: { ...p.lessons, [id]: { ...l, doneAt: l.doneAt ?? now.toISOString(), best: Math.max(l.best ?? 0, share) } },
    // Doing a lesson again doesn't push back a review that is already planned.
    due: !review || p.due[id] ? p.due : { ...p.due, [id]: { on: plus(now, GAPS[0]!), n: 0 } },
  };
}

export function addMistake(p: Progress, m: Omit<Mistake, "at" | "fixed">, now: Date): Progress {
  const rest = p.mistakes.filter((x) => x.lesson !== m.lesson || x.step !== m.step);
  return { ...p, mistakes: [{ ...m, at: now.toISOString(), fixed: 0 }, ...rest].slice(0, MAX_MISTAKES) };
}

/** One lesson was reviewed: right moves it to the next gap, wrong brings it back tomorrow. */
export function reviewed(p: Progress, id: string, ok: boolean, now: Date): Progress {
  const n = ok ? (p.due[id]?.n ?? 0) + 1 : 0;
  return { ...p, due: { ...p.due, [id]: { on: plus(now, GAPS[Math.min(n, GAPS.length - 1)]!), n } } };
}
export const mistakeReviewed = (p: Progress, lesson: string, step: string, ok: boolean): Progress => ({
  ...p,
  mistakes: p.mistakes.flatMap((m) => (m.lesson !== lesson || m.step !== step ? [m] : !ok ? [{ ...m, fixed: 0 }] : m.fixed >= 1 ? [] : [{ ...m, fixed: m.fixed + 1 }])),
});

export const saveTest = (p: Progress, key: string, score: number, now: Date): Progress => ({
  ...p,
  tests: { ...p.tests, [key]: { best: Math.max(score, p.tests[key]?.best ?? 0), at: now.toISOString(), tries: (p.tests[key]?.tries ?? 0) + 1 } },
});

export const dueLessons = (p: Progress, now: Date) => Object.entries(p.due).filter(([, d]) => d.on <= day(now)).sort((a, b) => a[1].on.localeCompare(b[1].on)).map(([id]) => id);

export interface UnitState {
  lessons: number;
  missions: number;
  test: number | null;
  /** Three separate measures, as in the «تعلّم» plan: knowing, doing, remembering. */
  knows: boolean;
  does: boolean | null;
  remembers: boolean;
}
export function unitState(p: Progress, c: Course, u: Unit, missions: string[]): UnitState {
  const t = p.tests[`${c.id}-${u.n}`]?.best ?? null;
  return {
    lessons: u.lessons.filter((l) => p.lessons[l.id]?.doneAt).length,
    missions: missions.filter((m) => p.missions[m]).length,
    test: t,
    knows: t !== null && t >= PASS,
    does: missions.length ? missions.every((m) => p.missions[m]) : null,
    // Two reviews passed in a row: at least four days after the lesson.
    remembers: u.lessons.every((l) => (p.due[l.id]?.n ?? 0) >= 2),
  };
}
export const unitDone = (s: UnitState, u: Unit) => s.lessons === u.lessons.length && s.does !== false && s.knows;

export type Next = { kind: "lesson"; id: string; unit: Unit } | { kind: "mission"; id: string; unit: Unit } | { kind: "test"; unit: Unit } | { kind: "finished" };
/** The next thing to do in a course: lessons, then the unit's missions, then its test. */
export function nextStep(p: Progress, c: Course, missionsOf: (unit: Unit) => string[]): Next {
  for (const unit of c.units) {
    const lesson = unit.lessons.find((l) => !p.lessons[l.id]?.doneAt);
    if (lesson) return { kind: "lesson", id: lesson.id, unit };
    const mission = missionsOf(unit).find((m) => !p.missions[m]);
    if (mission) return { kind: "mission", id: mission, unit };
    if ((p.tests[`${c.id}-${unit.n}`]?.best ?? 0) < PASS) return { kind: "test", unit };
  }
  return { kind: "finished" };
}
