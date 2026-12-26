"use client";
// The lesson coach: a panel that stays with the learner through the Google and Meta screens. It explains the current step,
// opens the right screen, points at the control, and ticks the step by itself once the workspace shows it's done.
// Mounted by the sim bar. Lessons: lib/academy/lessons.ts.
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookOpen, Check, ChevronDown, Crosshair, X } from "lucide-react";
import { useSim } from "@/lib/sim/provider";
import { updateProgress, useProgress } from "@/lib/learning/use-progress";
import { Button, ButtonLink } from "@/components/ui/button";
import { cn } from "@/components/ui/cn";
import { LESSONS, answerKey, lessonProgress, needsCampaign, stepHref, type AskStep, type Lesson } from "@/lib/academy/lessons";
import { pointAt } from "./point";
import { saveAnswer, setCoachOpen, startLesson, useActiveLesson, useAnswers, useCoachOpen } from "./store";

export function LessonCoach() {
  const { state } = useSim();
  const id = useActiveLesson();
  const open = useCoachOpen();
  const pathname = usePathname() ?? "";
  const lesson = LESSONS.find((l) => l.id === id);
  // A graded scenario has its own panel and its own rules; the coach stays out of the way.
  const graded = !!state?.scenario && state.scenario.status === "active";
  // Only inside its own simulator: a Google task has nothing to say in Meta.
  if (!lesson || !state || graded || !pathname.startsWith(`/${lesson.track}`)) return null;
  return (
    <div data-coach className="ps-surface pointer-events-none fixed bottom-4 start-4 z-[640] max-w-[calc(100vw-2rem)] bg-transparent">
      {open ? <Panel lesson={lesson} /> : <Pill lesson={lesson} />}
    </div>
  );
}

function Pill({ lesson }: { lesson: Lesson }) {
  const { state } = useSim();
  const p = lessonProgress(lesson, state, useAnswers());
  return (
    <button type="button" lang="ar" dir="rtl" onClick={() => setCoachOpen(true)} aria-expanded={false} className="ps-focus pointer-events-auto inline-flex h-10 items-center gap-2 rounded-full bg-ps-bar px-3.5 text-[13px] font-medium text-ps-bar-ink shadow-ps hover:bg-ps-bar-2">
      <BookOpen className="size-4 text-ps-marker" aria-hidden="true" />
      المهمة: <span className="ps-tnum">{p.count}/{lesson.steps.length}</span>
    </button>
  );
}

function Panel({ lesson }: { lesson: Lesson }) {
  const { state } = useSim();
  const answers = useAnswers();
  const p = lessonProgress(lesson, state, answers);
  // A mission stays done once finished, even if the learner later opens another business.
  const finished = p.next < 0;
  const known = !!useProgress().missions[lesson.id];
  useEffect(() => {
    if (finished && !known) updateProgress((x) => ({ ...x, missions: { ...x.missions, [lesson.id]: new Date().toISOString() } }));
  }, [finished, known, lesson.id]);
  const [picked, setPicked] = useState<number | null>(null);
  const [list, setList] = useState(false);
  const [missing, setMissing] = useState(false);
  const pathname = usePathname() ?? "";
  // Follow the first open step unless the learner opened another one. A finished step hands over to the next by itself.
  const [seen, setSeen] = useState(p.next);
  if (seen !== p.next) {
    setSeen(p.next);
    setPicked(null);
    setMissing(false);
  }
  const at = picked ?? p.next;
  const step = at >= 0 ? lesson.steps[at] : undefined;

  // Keep the page's last buttons reachable above the panel.
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const prev = document.body.style.paddingBottom;
    const ro = new ResizeObserver(() => {
      document.body.style.paddingBottom = `${Math.ceil(el.getBoundingClientRect().height) + 24}px`;
    });
    ro.observe(el);
    return () => {
      ro.disconnect();
      document.body.style.paddingBottom = prev;
    };
  }, []);

  // Step aside when the panel would cover the control it is pointing at, unless the learner is already using the panel again.
  const aside = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stay = () => {
    if (aside.current) clearTimeout(aside.current);
    aside.current = null;
  };
  useEffect(() => stay, []);
  const show = () => {
    const el = step?.kind === "do" ? pointAt(step.find) : null;
    setMissing(!el);
    if (!el) return;
    aside.current = setTimeout(() => {
      const a = el.getBoundingClientRect();
      const b = ref.current?.getBoundingClientRect();
      if (b && a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top) setCoachOpen(false);
    }, 600);
  };

  return (
    <section ref={ref} onPointerDown={stay} onKeyDown={stay} lang="ar" dir="rtl" aria-label="المهمة" className="pointer-events-auto flex max-h-[70vh] w-[23rem] max-w-full flex-col overflow-hidden rounded-xl border border-ps-rule bg-ps-card text-ps-ink shadow-ps">
      <header className="flex items-start gap-2 bg-ps-bar px-3.5 py-2.5 text-ps-bar-ink">
        <BookOpen className="mt-0.5 size-4 shrink-0 text-ps-marker" aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <h2 className="text-sm font-semibold leading-snug">{lesson.title}</h2>
          <button type="button" onClick={() => setList(!list)} aria-expanded={list} className="ps-focus ps-tnum inline-flex items-center gap-1 rounded text-[12px] text-ps-bar-ink-2 hover:text-ps-bar-ink">
            {p.count} من {lesson.steps.length}
            <span className="underline underline-offset-2">{list ? "أخفِ الخطوات" : "كل الخطوات"}</span>
          </button>
        </div>
        <button type="button" onClick={() => setCoachOpen(false)} aria-label="تصغير المهمة" className="ps-focus rounded p-1 text-ps-bar-ink-2 hover:bg-ps-bar-2 hover:text-ps-bar-ink">
          <ChevronDown className="size-4" aria-hidden="true" />
        </button>
        <button type="button" onClick={() => startLesson(null)} aria-label="إغلاق المهمة" className="ps-focus rounded p-1 text-ps-bar-ink-2 hover:bg-ps-bar-2 hover:text-ps-bar-ink">
          <X className="size-4" aria-hidden="true" />
        </button>
      </header>
      <div className="min-h-0 overflow-y-auto">
        {list && <ol className="grid gap-0.5 border-b border-ps-rule p-2">
          {lesson.steps.map((s, i) => (
            <li key={s.id}>
              <button type="button" onClick={() => (setPicked(i), setMissing(false), setList(false))} aria-current={i === at ? "step" : undefined} className={cn("ps-focus flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-start text-[13px]", i === at ? "bg-ps-paper-2 font-semibold" : "text-ps-ink-2 hover:bg-ps-paper-2")}>
                <span className={cn("grid size-5 shrink-0 place-items-center rounded-full border text-[11px]", p.done[i] ? "border-ps-money bg-ps-money text-white" : "border-ps-rule")}>{p.done[i] ? <Check className="size-3" aria-label="تمّت" /> : i + 1}</span>
                {s.title}
              </button>
            </li>
          ))}
        </ol>}
        <div className="grid gap-2.5 p-3.5 text-sm leading-relaxed" aria-live="polite">
          {!step && (
            <>
              <p className="font-semibold">أنهيت المهمة.</p>
              <p className="text-ps-ink-2">{lesson.myth}</p>
              <div className="flex flex-wrap gap-2">
                <ButtonLink href="/academy" variant="primary" onClick={() => startLesson(null)}>
                  خطوتك التالية
                </ButtonLink>
                <ButtonLink href="/simulators">كل المهام</ButtonLink>
              </div>
            </>
          )}
          {step?.kind === "do" && (
            <>
              <h3 className="text-[15px] font-semibold">
                {at + 1}. {step.title}
              </h3>
              <p className="text-ps-ink-2 max-sm:hidden">
                <strong>لماذا؟</strong> {step.why}
              </p>
              <p>
                <strong>كيف؟</strong> {step.how}
              </p>
              {needsCampaign(step, state) && (
                <p className="rounded-md bg-ps-warn-soft px-3 py-2">
                  هذه الخطوة تعمل على حملة بحث، ولا توجد عندك واحدة بعد.{" "}
                  <Link className="font-semibold underline" href="/google/aw/campaigns/new">
                    أنشئ حملة
                  </Link>
                </p>
              )}
              <div className="flex flex-wrap items-center gap-2">
                {(pathname !== step.href || step.campaign) && (
                  <ButtonLink variant="primary" href={stepHref(step, state)} onClick={() => setMissing(false)}>
                    افتح الصفحة
                  </ButtonLink>
                )}
                <Button variant="secondary" onClick={show}>
                  <Crosshair className="size-4" aria-hidden="true" /> دلّني على الزر
                </Button>
              </div>
              {missing && <p className="text-[13px] text-ps-ink-2">لا أجده في هذه الشاشة. {pathname === step.href ? "قد يكون في خطوة لاحقة من النموذج أو داخل قسم مغلق." : "افتح الصفحة أولاً."}</p>}
              <p className="text-[13px] text-ps-ink-2">{p.done[at] ? "هذه الخطوة تمّت. إذا ألغيتها في الحساب ستعود مفتوحة." : "سأضع علامة الإنجاز وحدي عندما يتغير حسابك."}</p>
            </>
          )}
          {step?.kind === "ask" && <Question key={answerKey(lesson, step)} step={step} value={answers[answerKey(lesson, step)]} onAnswer={(v) => (setPicked(at), saveAnswer(answerKey(lesson, step), v, answers))} />}
          {step?.kind === "ask" && p.done[at] && picked !== null && (
            <Button variant="secondary" onClick={() => setPicked(null)}>
              متابعة
            </Button>
          )}
          <Link href={lesson.source} target="_blank" rel="noreferrer" className="ps-focus w-fit text-[12px] text-ps-ink-2 underline underline-offset-2">
            المرجع الرسمي
          </Link>
        </div>
      </div>
    </section>
  );
}

export function Question({ step, value, onAnswer }: { step: AskStep; value: number | undefined; onAnswer(v: number): void }) {
  return (
    <fieldset className="grid gap-2">
      <legend className="mb-2 font-semibold">{step.title}</legend>
      {step.options.map((o, i) => (
        <button key={o} type="button" onClick={() => onAnswer(i)} aria-pressed={value === i} className={cn("ps-focus rounded-md border px-3 py-2 text-start text-[13px]", value === i ? (i === step.correct ? "border-ps-money bg-ps-paper-2" : "border-ps-alert bg-ps-paper-2") : "border-ps-rule hover:bg-ps-paper-2")}>
          {o}
        </button>
      ))}
      {value !== undefined && (
        <p>
          <strong>{value === step.correct ? "صحيح." : "ليس هذا."}</strong> {value === step.correct ? step.explain : "فكّر مرة ثانية واختر جواباً آخر."}
        </p>
      )}
    </fieldset>
  );
}
