"use client";
// /academy/lesson?id=g1-1: plays one lesson or case study, and keeps the place, the answers and the mistakes.
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { ButtonLink } from "@/components/ui/button";
import { missionsFor } from "@/lib/academy/lessons";
import { lessonHome, type FinStep, type LessonDoc } from "@/lib/learning/content";
import type { Answer } from "@/lib/learning/answers";
import { addMistake, finishLesson, goTo, restart, saveStep } from "@/lib/learning/progress";
import { updateProgress, useProgress } from "@/lib/learning/use-progress";
import { nextUp, useOpenMission } from "./next-up";
import { Player } from "./player";
import { useLessons } from "./use-lessons";

export function Loading({ failed, href }: { failed?: boolean; href: string }) {
  return (
    <div lang="ar" dir="rtl" className="ps-surface grid min-h-dvh place-content-center gap-4 px-6 text-center" role="status">
      {failed ? (
        <>
          <p className="text-lg">لم يفتح هذا الدرس. تأكد من الاتصال ثم حدّث الصفحة.</p>
          <ButtonLink href={href}>ارجع</ButtonLink>
        </>
      ) : (
        <p>لحظة…</p>
      )}
    </div>
  );
}

export function LessonPage() {
  const id = useSearchParams().get("id");
  const home = lessonHome(id);
  const all = useLessons(home ? [home.course.id] : []);
  const lesson = id && all ? all[id] : undefined;
  if (!home || all === null || (all && !lesson)) return <Loading failed href="/academy" />;
  if (!lesson) return <Loading href="/academy" />;
  return <Play key={lesson.id} lesson={lesson} />;
}

function Play({ lesson }: { lesson: LessonDoc }) {
  const p = useProgress();
  const router = useRouter();
  const mine = p.lessons[lesson.id];
  const last = lesson.steps.length - 1;
  // Opening a finished lesson again starts it over; the first result stays.
  const [again] = useState(() => !!mine?.doneAt);
  const [fresh, setFresh] = useState(false);
  if (again && !fresh) {
    setFresh(true);
    queueMicrotask(() => updateProgress((x) => restart(x, lesson.id)));
  }
  const home = lessonHome(lesson.id)!;
  const exit = lesson.lab ? "/academy/cases" : `/academy/course?c=${lesson.course}`;
  const i = Math.min(mine?.i ?? 0, last);
  const step = lesson.steps[i]!;
  const next = () => {
    if (i >= last) return router.push(exit);
    updateProgress((x) => {
      const y = goTo(x, lesson.id, i + 1);
      if (i + 1 < last) return y;
      const asked = lesson.steps.filter((s) => s.type !== "fin");
      return finishLesson(y, lesson.id, asked.filter((s) => y.lessons[lesson.id]?.ans[s.id]?.first).length / asked.length, new Date(), !lesson.lab);
    });
  };
  return (
    <Player
      title={lesson.title}
      exit="اخرج، ومكانك محفوظ"
      onExit={() => router.push(exit)}
      at={i}
      total={lesson.steps.length}
      step={step}
      lesson={lesson}
      answer={mine?.ans[step.id] ?? {}}
      onAnswer={(a: Answer) => updateProgress((x) => saveStep(x, lesson.id, i, step.id, a))}
      onWrong={(said, why) => updateProgress((x) => addMistake(x, { lesson: lesson.id, step: step.id, q: step.q ?? step.say?.at(-1)?.[1] ?? "", said, why }, new Date()))}
      onNext={next}
      nextLabel={lesson.lab ? "كل الحالات" : "ارجع إلى الوحدة"}
      finish={(s) => <Finish s={s} lesson={lesson} unit={home.unit?.n} />}
    />
  );
}

function Finish({ s, lesson, unit }: { s: FinStep; lesson: LessonDoc; unit?: number }) {
  const p = useProgress();
  const open = useOpenMission();
  const c = lessonHome(lesson.id)!.course;
  const asked = lesson.steps.filter((x) => x.type !== "fin");
  const first = asked.filter((x) => p.lessons[lesson.id]?.ans[x.id]?.first).length;
  const n = nextUp(p, c);
  const missions = unit ? missionsFor(c.id, unit).filter((m) => !p.missions[m.id]) : [];
  return (
    <div className="fin">
      <div className="badge" aria-hidden="true">
        ✓
      </div>
      <h1 data-start tabIndex={-1} className="font-bold">
        {s.title}
      </h1>
      <p className="mute">
        صحيح من أول محاولة: <bdi>{first}</bdi> من <bdi>{asked.length}</bdi>
      </p>
      <ul className="can2">
        {s.can.map((x) => (
          <li key={x}>{x}</li>
        ))}
      </ul>
      {!lesson.lab && (
        <div className="simcta">
          <div>
            <b>التالي: {n.title}</b>
            <span>{n.label}</span>
          </div>
          {n.mission ? (
            <button type="button" className="mbtn" onClick={() => open(n.mission!)}>
              ابدأ المهمة
            </button>
          ) : (
            <Link className="mbtn grid place-content-center" href={n.href!}>
              تابع
            </Link>
          )}
        </div>
      )}
      {missions.length > 0 && !n.mission && <p className="lbl mt-3">بعد دروس الوحدة تنفّذ: {missions.map((m) => m.title).join("، ")}.</p>}
      {lesson.sheet && <Sheet lesson={lesson} />}
      {lesson.sources.some(([, u]) => u) && (
        <p className="lbl mt-4">
          المرجع الرسمي:{" "}
          {lesson.sources
            .filter(([, u]) => u)
            .map(([t, u]) => (
              <a key={u} href={u} target="_blank" rel="noreferrer" className="mx-1 underline">
                <bdi>{t}</bdi>
              </a>
            ))}
        </p>
      )}
    </div>
  );
}

/** The learner writes the unit's document in their own words first; the model answer is for comparing. */
export function Sheet({ lesson }: { lesson: LessonDoc }) {
  const p = useProgress();
  const [show, setShow] = useState(false);
  const mine = p.sheets[lesson.id] ?? {};
  const wrote = lesson.sheet!.fields.some((f) => (mine[f.k] ?? "").trim());
  return (
    <section className="mx-auto mt-6 max-w-[560px] rounded-2xl border-2 border-(--line,var(--ps-rule)) bg-(--card,var(--ps-card)) p-4 text-start" aria-label={lesson.sheet!.title}>
      <h2 className="text-lg! font-semibold">لملف أعمالك: {lesson.sheet!.title}</h2>
      <p className="mt-1 text-sm">اكتبه بكلامك، ثم قارنه بالإجابة النموذجية. يُحفظ تلقائياً.</p>
      {lesson.sheet!.fields.map((f) => (
        <label key={f.k} className="mt-3 block">
          <span className="mb-1 block text-sm font-semibold">{f.label}</span>
          <textarea rows={2} defaultValue={mine[f.k] ?? ""} onChange={(e) => updateProgress((x) => ({ ...x, sheets: { ...x.sheets, [lesson.id]: { ...x.sheets[lesson.id], [f.k]: e.target.value.slice(0, 2000) } } }))} className="ps-focus w-full rounded-lg border border-(--line,var(--ps-rule-strong)) bg-transparent px-3 py-2" />
          {show && f.model && <span className="mt-1 block text-sm leading-relaxed">النموذج: {f.model}</span>}
        </label>
      ))}
      <button type="button" className="ps-focus mt-3 min-h-11 rounded-lg px-1 font-semibold underline disabled:no-underline disabled:opacity-60" disabled={!wrote && !show} onClick={() => setShow(!show)}>
        {show ? "أخفِ النموذج" : wrote ? "قارن بالنموذج" : "اكتب شيئاً أولاً لترى النموذج"}
      </button>
    </section>
  );
}
