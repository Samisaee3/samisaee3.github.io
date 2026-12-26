"use client";
// One step per screen: someone says something, a picture shows the situation, the learner decides, and the reason comes back.
// Used by lessons, case studies and review sessions; the caller keeps the answers.
import { useEffect, useRef } from "react";
import { Volume2, X } from "lucide-react";
import { answerText, canCheck, check, retry, type Answer } from "@/lib/learning/answers";
import type { FinStep, LessonDoc, LessonStep, QuestionStep } from "@/lib/learning/content";
import { AV, SC, hudHTML, type SceneAnswer } from "./scenes";
import "./scenes.css";
import "./player.css";

const html = (s: string) => ({ __html: s });
const HELP: Record<QuestionStep["type"], string> = { tap: "اضغط داخل الرسم", order: "اضغط المراحل بالترتيب", pick: "اختر واحدة أو أكثر", input: "اكتب الرقم ثم اضغط تحقّق", choice: "اختر إجابة" };

function speak(text: string) {
  const u = new SpeechSynthesisUtterance(text);
  u.lang = "ar";
  const v = speechSynthesis.getVoices().find((x) => /^ar/i.test(x.lang));
  if (v) u.voice = v;
  speechSynthesis.cancel();
  speechSynthesis.speak(u);
}

/** The drawings' own names for what the learner has done. */
function sceneAnswer(s: QuestionStep, a: Answer): SceneAnswer {
  const right = s.type === "tap" ? Object.keys(s.targets).find((k) => s.targets[k]![0]) : undefined;
  return {
    sel: s.type === "pick" ? (a.picked ?? []) : a.sel,
    off: a.off, wrongNow: a.wrong, hint: a.hint, hintId: right, order: a.order, seen: 1,
    marks: s.type === "order" ? (a.done ? s.items.map(() => "ok") : (a.order ?? []).map((_, i) => a.marks?.[i] ?? "")) : a.marks,
  };
}

/** A fixed shuffle per step, so options keep their place when the page reloads. */
function shuffled(id: string, n: number): number[] {
  let h = 2166136261;
  for (const c of id) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  const p = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    h = Math.imul(h ^ (h >>> 13), 1540483477);
    const j = (h >>> 0) % (i + 1);
    [p[i], p[j]] = [p[j]!, p[i]!];
  }
  return p;
}

export interface PlayerProps {
  title: string;
  exit: string;
  onExit(): void;
  /** 0-based, out of `total`. */
  at: number;
  total: number;
  step: LessonStep;
  lesson: LessonDoc;
  answer: Answer;
  onAnswer(a: Answer): void;
  onWrong?(said: string, why: string): void;
  onNext(): void;
  nextLabel?: string;
  /** Shown above the question, e.g. which lesson a review step comes from. */
  note?: string;
  /** Tests and reviews: one try, then the reason and on to the next question. */
  single?: boolean;
  /** The last screen's own content. */
  finish?(s: FinStep): React.ReactNode;
}

export function Player(p: PlayerProps) {
  const { step: s, answer: a, lesson } = p;
  const q = s.type === "fin" ? null : s;
  const root = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const focusTarget = useRef<string | null>(null);
  const done = !!a.done;
  const locked = done || !!a.wrong;

  // A new step starts at the top, with the question in focus for keyboard and screen readers.
  useEffect(() => {
    body.current?.scrollTo(0, 0);
    root.current?.querySelector<HTMLElement>("[data-start]")?.focus({ preventScroll: true });
  }, [s.id, p.at]);
  // The picture is redrawn after a choice: put the focus back on the same part.
  useEffect(() => {
    if (focusTarget.current) root.current?.querySelector<HTMLElement>(focusTarget.current)?.focus({ preventScroll: true });
    focusTarget.current = null;
  });

  const go = () => {
    if (!q) return p.onNext();
    if (done) return p.onNext();
    if (a.wrong) return p.single ? p.onNext() : p.onAnswer(retry(q, a));
    if (!canCheck(q, a)) return;
    const next = check(q, a);
    if (next.wrong) p.onWrong?.(answerText(q, a), next.feedback ?? "");
    p.onAnswer(next);
  };
  const choose = (i: number) => !locked && !a.off?.includes(i) && p.onAnswer({ ...a, sel: i });
  const onScene = (e: React.MouseEvent) => {
    if (!q || locked) return;
    const el = (e.target as HTMLElement).closest<HTMLElement>("[data-t], [data-ch], [data-un]");
    if (!el || (el as HTMLButtonElement).disabled) return;
    const { t, ch, un } = el.dataset;
    const set = (next: Answer, focus: string) => {
      focusTarget.current = focus;
      p.onAnswer(next);
    };
    if (t !== undefined && q.type === "tap" && !a.off?.includes(t)) set({ ...a, sel: t }, `[data-t="${CSS.escape(t)}"]`);
    if (t !== undefined && q.type === "pick") {
      const had = a.picked ?? [];
      set({ ...a, picked: had.includes(t) ? had.filter((x) => x !== t) : [...had, t] }, `[data-t="${CSS.escape(t)}"]`);
    }
    if (ch !== undefined && !(a.order ?? []).includes(Number(ch))) set({ ...a, order: [...(a.order ?? []), Number(ch)] }, "[data-ch]:not(:disabled)");
    if (un !== undefined) set({ ...a, order: (a.order ?? []).filter((_, i) => i !== Number(un)) }, "[data-ch]:not(:disabled)");
  };

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || el.closest("input, textarea")) return;
      if (e.key === "Enter" && !el.closest("button, a")) return void (e.preventDefault(), root.current?.querySelector<HTMLButtonElement>("[data-go]:not(:disabled)")?.click());
      const n = "١٢٣٤٥٦٧٨٩".indexOf(e.key) + 1 || Number(e.key);
      if (n >= 1 && n <= 9) [...(root.current?.querySelectorAll<HTMLButtonElement>("[data-o], [data-t], [data-ch]") ?? [])][n - 1]?.click();
    };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, []);

  const who = (w: string) => (w === "l" ? "ليان، مديرة الحملات" : w === "c" ? (lesson.lab?.who ?? "العميل") : "سعيد، صاحب المتجر");
  const scene = q?.scene ? SC[q.scene.k]?.(q.scene, sceneAnswer(q, a), done, q.type === "order" ? { ...q, shuf: q.mix ?? q.items.map((_, i) => i).reverse() } : q) : undefined;
  const ready = !q || locked || canCheck(q, a);
  const percent = Math.round(((p.at + (done ? 1 : 0)) / p.total) * 100);

  return (
    <div className="ms" lang="ar" dir="rtl" ref={root}>
      <div className="ms-top">
        <button type="button" className="ms-x" aria-label={p.exit} title={p.exit} onClick={p.onExit}>
          <X className="size-5" aria-hidden="true" />
        </button>
        <div className="ms-bar" role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} aria-label="التقدّم">
          <b style={{ width: `${percent}%` }} />
        </div>
        <span className="ms-ttl">
          {p.title} · <bdi>{p.at + 1}/{p.total}</bdi>
        </span>
      </div>
      <div className="ms-body" ref={body}>
        <div className="ms-col">
          {s.type === "fin" ? (
            p.finish?.(s)
          ) : (
            <>
              {p.note && <p className="lbl">{p.note}</p>}
              {!!s.say?.length && (
                <div className="tut2">
                  {s.say.map(([w, text], i) => (
                    <div className="tut" key={i}>
                      <span className="av" dangerouslySetInnerHTML={html(AV[w === "c" ? (lesson.lab?.av ?? "p3") : w] ?? AV.l!)} />
                      <div className={`bub ${w}`}>
                        <span className="who">{who(w)}</span>
                        {text}
                        <button type="button" className="spk" aria-label="اقرأ بصوت" onClick={() => speak(text)}>
                          <Volume2 className="mx-auto size-4" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
              <h1 className="ms-q" id="ms-q" data-start tabIndex={-1}>
                {s.q ?? (s.type === "order" ? "رتّب المراحل" : (s.help ?? HELP[s.type]))}
              </h1>
              {scene !== undefined && (
                <div className="stg" onClick={onScene}>
                  {s.hud && <div dangerouslySetInnerHTML={html(hudHTML(done && s.after ? s.after : s.hud))} />}
                  <div inert={locked} dangerouslySetInnerHTML={html(scene)} />
                </div>
              )}
              {s.type === "choice" && (
                <div className="opts2" role="group" aria-labelledby="ms-q">
                  {shuffled(`${lesson.id}.${s.id}`, s.opts.length).map((i, pos) => {
                    const o = s.opts[i]!;
                    const off = a.off?.includes(i);
                    const look = done || (p.single && a.wrong && o[1]) ? (o[1] ? "ok" : "off") : a.wrong && a.sel === i ? "bad" : off ? "off" : a.hint && o[1] ? "hint" : a.sel === i ? "sel" : "";
                    return (
                      <button key={i} type="button" data-o={i} className={`o2 ${look}`} aria-pressed={a.sel === i} disabled={locked || off} onClick={() => choose(i)}>
                        <span className="k" aria-hidden="true">
                          {pos + 1}
                        </span>
                        {o[0]}
                      </button>
                    );
                  })}
                </div>
              )}
              {s.type === "input" && (
                <div className={`inp2 ${done ? "ok" : a.wrong ? "bad" : ""}`}>
                  <label htmlFor="ms-n">{s.lbl ?? "اكتب الرقم"}</label>
                  <span className="inw">
                    <input id="ms-n" inputMode="decimal" autoComplete="off" dir="ltr" value={done ? String(s.ans) : (a.val ?? "")} disabled={locked} onChange={(e) => p.onAnswer({ ...a, val: e.target.value })} onKeyDown={(e) => e.key === "Enter" && go()} />
                    {s.unit && <span className="u">{s.unit}</span>}
                  </span>
                </div>
              )}
            </>
          )}
        </div>
      </div>
      <div className={`ms-foot ${done ? "ok" : a.wrong ? "bad" : ""}`}>
        <div className="in">
          <div className="ms-fb" role="status">
            {q && done && (
              <>
                <div className="h">
                  <i aria-hidden="true">✓</i> صحيح
                </div>
                <div>{a.feedback}</div>
                {q.term && (
                  <span className="term">
                    مصطلح: {q.term[0]} <bdi className="en">{q.term[1]}</bdi>
                  </span>
                )}
              </>
            )}
            {q && a.wrong && (
              <>
                <div className="h">
                  <i aria-hidden="true">✕</i> ليس هذا
                </div>
                <div>{a.feedback}</div>
                {a.hint && q.hintT && <div className="hintt">تلميح: {q.hintT}</div>}
              </>
            )}
            {q && !locked && <span className="hint0">{a.hint && q.hintT ? `تلميح: ${q.hintT}` : (q.q || q.type === "order" ? (q.help ?? HELP[q.type]) : HELP[q.type])}</span>}
          </div>
          {q && a.wrong && !p.single && (a.tries ?? 0) >= 2 && !a.hint && (
            <button type="button" className="lbtn" onClick={() => p.onAnswer(q.type === "pick" || q.type === "order" ? { ...a, hint: true } : retry(q, { ...a, hint: true }))}>
              ساعدني
            </button>
          )}
          <button type="button" className="mbtn" data-go disabled={!ready} onClick={go}>
            {!q ? (p.nextLabel ?? "التالي") : done ? "متابعة" : a.wrong ? (p.single ? "متابعة" : "جرّب مرة ثانية") : "تحقّق"}
          </button>
        </div>
      </div>
    </div>
  );
}
