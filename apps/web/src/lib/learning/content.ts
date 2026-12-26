// The Arabic lessons. Generated from «تعلّم» by scripts/import-lessons.mjs; the types here describe that format.
import courses from "@/content/learn/courses.json";

export type CourseId = "google" | "meta" | "mb" | "smm" | "tiktok" | "seo";
export type Speaker = "l" | "s" | "c";
/** [text, 1 if right, the reason shown after checking] */
export type Option = [string, 0 | 1, string];
export interface Scene {
  k: string;
  tap?: 1;
  // Every scene kind has its own fields (scenes.ts).
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  [field: string]: any;
}
interface Base {
  id: string;
  /** Skill id, from Lesson.skills. */
  sk?: string;
  say?: Array<[Speaker, string]>;
  q?: string;
  help?: string;
  scene?: Scene;
  hud?: Record<string, number>;
  after?: Record<string, number>;
  hintT?: string;
  /** [Arabic, English] */
  term?: [string, string];
  /** A new case, without help: counts most for the skill. */
  transfer?: 1;
}
export interface ChoiceStep extends Base { type: "choice"; opts: Option[] }
export interface TapStep extends Base { type: "tap"; scene: Scene; names?: Record<string, string>; targets: Record<string, [0 | 1, string]> }
export interface OrderStep extends Base { type: "order"; scene: Scene; items: string[]; mix?: number[]; pay?: string; fbOk: string; fbBad: string }
/** items: [id, text, 1 if it belongs, reason] */
export interface PickStep extends Base { type: "pick"; scene: Scene; items: Array<[string, string, 0 | 1, string]>; fbOk: string; fbMany?: string }
export interface InputStep extends Base { type: "input"; lbl?: string; unit?: string; ans: number; tol?: number; near?: Array<[number, string, number?]>; fbOk: string; fbBad: string }
export interface FinStep extends Base { type: "fin"; title: string; sub?: string; can: string[]; tease?: string; next?: string }
export type QuestionStep = ChoiceStep | TapStep | OrderStep | PickStep | InputStep;
export type LessonStep = QuestionStep | FinStep;

export interface LessonDoc {
  id: string;
  course: CourseId;
  unit?: number;
  title: string;
  en?: string;
  minutes: number;
  skills: Array<[string, string]>;
  sources: Array<[string, string]>;
  steps: LessonStep[];
  quiz: Array<{ q: string; opts: Option[] }>;
  sheet?: { title: string; fields: Array<{ k: string; label: string; model: string }> };
  /** Set on the case studies: the client who talks, and which face they get. */
  lab?: { n: number; lv: number; client: string; who: string; av: string; sym: string };
}
export interface Unit {
  n: number;
  title: string;
  why: string;
  out: string;
  lessons: Array<{ id: string; title: string; goal: string; minutes: number }>;
}
export interface Course {
  id: CourseId;
  title: string;
  en: string;
  promise: string;
  job: string;
  project: { name: string; brief: string };
  units: Unit[];
  cases: Array<{ id: string; title: string; client: string; level: number; symptom: string; minutes: number }>;
}

export const COURSES = courses as Course[];
export const course = (id: string | null | undefined) => COURSES.find((c) => c.id === id);
export const unitKey = (c: string, n: number) => `${c}-${n}`;

const HOME = new Map<string, { course: Course; unit?: Unit; title: string }>();
for (const c of COURSES) {
  for (const u of c.units) for (const l of u.lessons) HOME.set(l.id, { course: c, unit: u, title: l.title });
  for (const x of c.cases) HOME.set(x.id, { course: c, title: x.title });
}
/** Where a lesson or case lives. */
export const lessonHome = (id: string | null | undefined) => (id ? HOME.get(id) : undefined);

const FILES: Record<CourseId, () => Promise<{ default: unknown }>> = {
  google: () => import("@/content/learn/lessons/google.json"),
  meta: () => import("@/content/learn/lessons/meta.json"),
  mb: () => import("@/content/learn/lessons/mb.json"),
  smm: () => import("@/content/learn/lessons/smm.json"),
  tiktok: () => import("@/content/learn/lessons/tiktok.json"),
  seo: () => import("@/content/learn/lessons/seo.json"),
};
/** All lessons of one course, loaded once when first needed. */
export const loadLessons = async (id: CourseId) => (await FILES[id]()).default as Record<string, LessonDoc>;
