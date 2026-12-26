"use client";
// /academy/review: a short session of questions from lessons that are due and from earlier mistakes.
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, ButtonLink } from "@/components/ui/button";
import type { Answer } from "@/lib/learning/answers";
import { lessonHome, type LessonDoc, type QuestionStep } from "@/lib/learning/content";
import { dueLessons, mistakeReviewed, reviewed } from "@/lib/learning/progress";
import { updateProgress, useProgress } from "@/lib/learning/use-progress";
import { Loading } from "./lesson";
import { useNow } from "./now";
import { Player } from "./player";
import { count, LearnShell } from "./shell";
import { useLessons } from "./use-lessons";

const MAX_LESSONS = 5;
const MAX_MISTAKES = 5;
interface Item { lesson: LessonDoc; step: QuestionStep; mistake?: true; last?: true }

export function Review() {
  const p = useProgress();
  const now = useNow();
  const [plan, setPlan] = useState<{ due: string[]; wrong: Array<{ lesson: string; step: string }> } | null>(null);
  const due = now ? dueLessons(p, now) : [];
  const upcoming = Object.entries(p.due).filter(([id]) => !due.includes(id)).sort((a, b) => a[1].on.localeCompare(b[1].on)).slice(0, 5);
  if (plan) return <Session plan={plan} onEnd={() => setPlan(null)} />;
  const n = Math.min(due.length, MAX_LESSONS) * 2 + Math.min(p.mistakes.length, MAX_MISTAKES);
  return (
    <LearnShell>
      <h1 className="text-3xl font-bold">المراجعة</h1>
      <p className="mt-3 max-w-[60ch] leading-loose text-ps-ink-2">ما تتذكره بعد أسبوع هو ما تعلمته فعلاً. الإجابة الصحيحة تؤجل الدرس، والخاطئة تعيده غداً.</p>
      {n > 0 ? (
        <section className="mt-6 rounded-2xl border border-ps-rule bg-ps-card p-6">
          <h2 className="text-xl font-semibold">جلسة اليوم: {count(n, "سؤال واحد", "سؤالان", "أسئلة", "سؤالاً")}</h2>
          <p className="mt-1 text-ps-ink-2">
            {[due.length > 0 && count(due.length, "درس واحد حان وقته", "درسان حان وقتهما", "دروس حان وقتها", "درساً حان وقته"), p.mistakes.length > 0 && count(p.mistakes.length, "سؤال واحد أخطأت فيه", "سؤالان أخطأت فيهما", "أسئلة أخطأت فيها", "سؤالاً أخطأت فيه")].filter(Boolean).join("، و")}
          </p>
          <Button variant="primary" size="lg" className="mt-4" onClick={() => setPlan({ due: due.slice(0, MAX_LESSONS), wrong: p.mistakes.slice(0, MAX_MISTAKES).map(({ lesson, step }) => ({ lesson, step })) })}>
            ابدأ المراجعة
          </Button>
        </section>
      ) : (
        <section className="mt-6 rounded-2xl border border-ps-rule bg-ps-card p-6">
          <h2 className="text-xl font-semibold">لا شيء للمراجعة الآن</h2>
          <p className="mt-1 text-ps-ink-2">{upcoming.length ? "أقرب المراجعات في الأسفل." : "أنهِ درساً، ويعود إليك بسؤالين غداً."}</p>
          <ButtonLink href="/academy" className="mt-4">
            خطوتك التالية
          </ButtonLink>
        </section>
      )}
      {upcoming.length > 0 && (
        <section aria-labelledby="soon" className="mt-8">
          <h2 id="soon" className="text-xl font-semibold">
            القادمة
          </h2>
          <ul className="mt-3 divide-y divide-ps-rule rounded-2xl border border-ps-rule bg-ps-card">
            {upcoming.map(([id, d]) => (
              <li key={id} className="flex justify-between gap-4 px-5 py-3">
                {lessonHome(id)?.title}
                <span className="ps-tnum shrink-0 text-ps-ink-2">{new Date(`${d.on}T12:00:00`).toLocaleDateString("ar-JO-u-nu-latn", { weekday: "long", day: "numeric", month: "long" })}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </LearnShell>
  );
}

function Session({ plan, onEnd }: { plan: { due: string[]; wrong: Array<{ lesson: string; step: string }> }; onEnd(): void }) {
  const router = useRouter();
  const all = useLessons([...plan.due, ...plan.wrong.map((w) => w.lesson)].flatMap((id) => lessonHome(id)?.course.id ?? []));
  const [i, setI] = useState(0);
  const [answers, setAnswers] = useState<Answer[]>([]);
  if (!all) return <Loading failed={all === null} href="/academy" />;
  const items: Item[] = [
    ...plan.due.flatMap((id) => {
      const lesson = all[id];
      if (!lesson) return [];
      const qs = lesson.steps.filter((s): s is QuestionStep => s.type !== "fin");
      // The case without help first, then another question that changes with every review.
      const main = qs.find((s) => s.transfer) ?? qs.at(-1)!;
      const rest = qs.filter((s) => s !== main);
      const other = rest[(new Date().getDate() + id.length) % rest.length];
      return [{ lesson, step: main }, ...(other ? [{ lesson, step: other }] : [])].map((x, k, a) => (k === a.length - 1 ? { ...x, last: true as const } : x));
    }),
    ...plan.wrong.flatMap((w) => {
      const step = all[w.lesson]?.steps.find((s) => s.id === w.step);
      return step && step.type !== "fin" ? [{ lesson: all[w.lesson]!, step, mistake: true as const }] : [];
    }),
  ];
  if (!items.length) return <Loading failed href="/academy" />;
  const done = i >= items.length;
  const item = items[Math.min(i, items.length - 1)]!;
  const next = () => {
    if (done) return onEnd();
    const ok = !!answers[i]?.first;
    if (item.mistake) updateProgress((x) => mistakeReviewed(x, item.lesson.id, item.step.id, ok));
    // A lesson passes its review when both of its questions were right.
    if (item.last) updateProgress((x) => reviewed(x, item.lesson.id, items.every((y, k) => y.lesson !== item.lesson || y.mistake || !!answers[k]?.first), new Date()));
    setI(i + 1);
  };
  const right = answers.filter((a) => a.first).length;
  return (
    <Player
      title="المراجعة"
      exit="أوقف المراجعة"
      onExit={() => router.push("/academy")}
      at={Math.min(i, items.length)}
      total={items.length + 1}
      lesson={item.lesson}
      step={done ? { id: "end", type: "fin", title: "انتهت المراجعة", can: [] } : { ...item.step, say: item.step.say }}
      note={done ? undefined : `${item.mistake ? "أخطأت فيه سابقاً" : "من درس"}: ${item.lesson.title}`}
      answer={done ? {} : (answers[i] ?? {})}
      single
      onAnswer={(a) => setAnswers((x) => Object.assign([...x], { [i]: a }))}
      onNext={next}
      nextLabel="تم"
      finish={() => (
        <div className="fin">
          <div className="badge" aria-hidden="true">
            ✓
          </div>
          <h1 data-start tabIndex={-1} className="font-bold">
            {right} من {items.length}
          </h1>
          <p className="mute">{right === items.length ? "كل الدروس تأجلت إلى موعد أبعد." : "ما أخطأت فيه يعود غداً."}</p>
        </div>
      )}
    />
  );
}
