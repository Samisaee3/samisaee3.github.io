// Checking one step of a lesson. Pure, so the rules can be tested over every lesson.
import type { QuestionStep } from "./content.ts";

/** What the learner has done on a step so far. Saved, so a lesson continues where it stopped. */
export interface Answer {
  sel?: string | number | null;
  picked?: string[];
  order?: number[];
  val?: string;
  /** Wrong choices already tried; they stay switched off. */
  off?: Array<string | number>;
  tries?: number;
  wrong?: boolean;
  done?: boolean;
  /** Right on the first try, without a hint. */
  first?: boolean;
  hint?: boolean;
  feedback?: string;
  marks?: Record<string, "ok" | "bad" | "miss">;
}

/** Latin, Arabic or Persian digits, with either decimal mark. NaN when there's no number. */
export function toNumber(v: string | undefined): number {
  const t = (v ?? "").replace(/[٠-٩۰-۹]/g, (d) => String(d.charCodeAt(0) & 15)).replace(/٫/g, ".").replace(/[^0-9.-]/g, "");
  return t === "" ? NaN : Number(t);
}

export function canCheck(s: QuestionStep, a: Answer): boolean {
  if (s.type === "pick") return (a.picked ?? []).length > 0;
  if (s.type === "order") return (a.order ?? []).length === s.items.length;
  if (s.type === "input") return Number.isFinite(toNumber(a.val));
  if (s.type === "choice") return typeof a.sel === "number" && !!s.opts[a.sel];
  return !!s.targets[String(a.sel)];
}

export function grade(s: QuestionStep, a: Answer): { ok: boolean; why: string } {
  if (s.type === "input") {
    const v = toNumber(a.val);
    const tol = s.tol ?? 0.01;
    if (Math.abs(v - s.ans) <= tol) return { ok: true, why: s.fbOk };
    return { ok: false, why: s.near?.find(([n, , t]) => Math.abs(v - n) <= (t ?? tol))?.[1] ?? s.fbBad };
  }
  if (s.type === "choice") {
    const o = s.opts[a.sel as number];
    return { ok: !!o?.[1], why: o?.[2] ?? "" };
  }
  if (s.type === "tap") {
    const t = s.targets[String(a.sel)];
    return { ok: !!t?.[0], why: t?.[1] ?? "" };
  }
  if (s.type === "order") {
    const ok = (a.order ?? []).length === s.items.length && a.order!.every((v, i) => v === i);
    return { ok, why: ok ? s.fbOk : s.fbBad };
  }
  const wrong = s.items.filter(([id, , ok]) => !!ok !== (a.picked ?? []).includes(id));
  if (!wrong.length) return { ok: true, why: s.fbOk };
  return { ok: false, why: wrong.length === 1 ? wrong[0]![3] : (s.fbMany ?? wrong[0]![3]) };
}

export function check(s: QuestionStep, a: Answer): Answer {
  const { ok, why } = grade(s, a);
  if (ok) return { ...a, done: true, wrong: false, first: !a.tries && !a.hint, feedback: why, marks: undefined };
  const next: Answer = { ...a, wrong: true, tries: (a.tries ?? 0) + 1, feedback: why };
  if (s.type === "choice" || s.type === "tap") next.off = [...new Set([...(a.off ?? []), a.sel as string | number])];
  if (s.type === "pick") {
    const picked = a.picked ?? [];
    next.marks = {};
    for (const [id, , good] of s.items) if (!!good !== picked.includes(id)) next.marks[id] = good ? "miss" : "bad";
  }
  if (s.type === "order") next.marks = Object.fromEntries((a.order ?? []).map((v, i) => [i, v === i ? "ok" : "bad"] as const));
  return next;
}

/** After a wrong try: keep what was right, clear the rest. */
export function retry(s: QuestionStep, a: Answer): Answer {
  const next: Answer = { ...a, wrong: false, marks: undefined };
  if (s.type === "order") {
    const o = a.order ?? [];
    let k = 0;
    while (k < o.length && o[k] === k) k++;
    next.order = o.slice(0, k);
  } else if (s.type === "pick") next.picked = (a.picked ?? []).filter((x) => a.marks?.[x] !== "bad");
  else if (s.type !== "input") next.sel = null;
  return next;
}

/** What the learner answered, in words: for the list of mistakes. */
export function answerText(s: QuestionStep, a: Answer): string {
  if (s.type === "input") return a.val ?? "";
  if (s.type === "choice") return s.opts[a.sel as number]?.[0] ?? "";
  if (s.type === "tap") return s.names?.[String(a.sel)] ?? "";
  if (s.type === "pick") return s.items.filter(([id]) => a.picked?.includes(id)).map((i) => i[1]).join("، ");
  return (a.order ?? []).map((i) => s.items[i]).join(" ← ");
}
