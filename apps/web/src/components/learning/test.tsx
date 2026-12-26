"use client";
// /academy/test?c=google&u=6: the unit's questions, one try each. The score is saved; 80% passes.
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import type { Answer } from "@/lib/learning/answers";
import { course, unitKey, type Course, type LessonDoc, type LessonStep, type Unit } from "@/lib/learning/content";
import { PASS, saveTest } from "@/lib/learning/progress";
import { updateProgress } from "@/lib/learning/use-progress";
import { Loading } from "./lesson";
import { nextUp } from "./next-up";
import { Player } from "./player";
import { useLessons } from "./use-lessons";
import { useProgress } from "@/lib/learning/use-progress";

export function TestPage() {
  const q = useSearchParams();
  const c = course(q.get("c"));
  const unit = c?.units.find((u) => u.n === Number(q.get("u")));
  const all = useLessons(c ? [c.id] : []);
  if (!c || !unit || all === null) return <Loading failed href="/academy/paths" />;
  if (!all) return <Loading href="/academy/paths" />;
  return <Run key={unitKey(c.id, unit.n)} c={c} unit={unit} lessons={unit.lessons.map((l) => all[l.id]!)} />;
}

function Run({ c, unit, lessons }: { c: Course; unit: Unit; lessons: LessonDoc[] }) {
  const router = useRouter();
  const p = useProgress();
  // The lessons' closing questions, then each lesson's "new case without help".
  const items = lessons.flatMap((lesson) => [
    ...lesson.quiz.map((q, i): { lesson: LessonDoc; step: LessonStep } => ({ lesson, step: { id: `quiz${i}`, type: "choice", q: q.q, opts: q.opts } })),
    ...lesson.steps.filter((s) => s.type === "choice" && s.transfer).slice(0, 1).map((step) => ({ lesson, step: { ...step, hintT: undefined, term: undefined } as LessonStep })),
  ]);
  const [i, setI] = useState(0);
  const [answers, setAnswers] = useState<Answer[]>([]);
  const back = `/academy/course?c=${c.id}`;
  const score = Math.round((answers.filter((a) => a.first).length / items.length) * 100);
  const done = i >= items.length;
  const item = items[Math.min(i, items.length - 1)]!;
  const next = () => {
    if (done) return router.push(back);
    if (i + 1 === items.length) updateProgress((x) => saveTest(x, unitKey(c.id, unit.n), score, new Date()));
    setI(i + 1);
  };
  const n = nextUp(p, c);
  return (
    <Player
      title={`اختبار الوحدة ${unit.n}`}
      exit="اخرج من الاختبار"
      onExit={() => router.push(back)}
      at={Math.min(i, items.length)}
      total={items.length + 1}
      lesson={item.lesson}
      step={done ? { id: "end", type: "fin", title: score >= PASS ? "نجحت" : "لم تصل بعد", can: [] } : item.step}
      // One try: a wrong answer shows the reason and moves on.
      answer={done ? {} : (answers[i] ?? {})}
      single
      onAnswer={(a) => setAnswers((x) => Object.assign([...x], { [i]: a }))}
      onNext={next}
      nextLabel="ارجع إلى الوحدة"
      finish={(s) => (
        <div className="fin">
          <div className="badge" aria-hidden="true" style={score >= PASS ? undefined : { background: "var(--badbg)", color: "var(--bad)" }}>
            {score >= PASS ? "✓" : "↻"}
          </div>
          <h1 data-start tabIndex={-1} className="font-bold">
            {s.type === "fin" ? s.title : ""}: <bdi>{score}%</bdi>
          </h1>
          <p className="mute">
            {answers.filter((a) => a.first).length} من {items.length}. النجاح من {PASS}%.
          </p>
          {score >= PASS ? (
            <div className="simcta">
              <div>
                <b>التالي: {n.title}</b>
                <span>{n.label}</span>
              </div>
            </div>
          ) : (
            <>
              <p className="mt-3">راجع هذه الدروس ثم أعد الاختبار:</p>
              <ul className="can2">
                {[...new Set(items.filter((_, k) => !answers[k]?.first).map((x) => x.lesson))].map((l) => (
                  <li key={l.id}>
                    <a className="underline" href={`/academy/lesson?id=${l.id}`}>
                      {l.title}
                    </a>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      )}
    />
  );
}
