"use client";
// /academy: one clear next step, what is due for review, and the paths.
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Button, ButtonLink } from "@/components/ui/button";
import { COURSES, course, lessonHome } from "@/lib/learning/content";
import { dueLessons, unitDone, unitState } from "@/lib/learning/progress";
import { updateProgress, useProgress } from "@/lib/learning/use-progress";
import { missionIds, nextUp, useOpenMission } from "./next-up";
import { useNow } from "./now";
import { Bar, count, LearnShell } from "./shell";

export function Today() {
  const p = useProgress();
  const now = useNow();
  const open = useOpenMission();
  const c = course(p.course);
  const due = now ? dueLessons(p, now) : [];
  const mistakes = p.mistakes.length;
  if (!c)
    return (
      <LearnShell>
        <h1 className="text-3xl font-bold">بأي شيء تبدأ؟</h1>
        <p className="mt-3 max-w-[60ch] leading-loose text-ps-ink-2">كل درس موقف حقيقي مع عميل: تقرأ، تقرر، وتعرف فوراً لماذا أصبت أو أخطأت. بعد الدروس تنفّذ المهمة بيدك في المحاكي.</p>
        <PathList onPick={(id) => updateProgress((x) => ({ ...x, course: id }))} />
      </LearnShell>
    );
  const n = nextUp(p, c);
  const units = c.units.map((u) => ({ u, s: unitState(p, c, u, missionIds(c)(u)) }));
  const lessons = c.units.reduce((a, u) => a + u.lessons.length, 0);
  const done = units.reduce((a, x) => a + x.s.lessons, 0);
  return (
    <LearnShell>
      <h1 className="text-3xl font-bold">خطوتك التالية</h1>
      <section aria-label="الخطوة التالية" className="mt-5 rounded-2xl bg-ps-primary p-6 text-ps-primary-ink sm:p-8">
        <p>{n.label}</p>
        <h2 className="mt-1 text-2xl font-bold leading-snug sm:text-[28px]">{n.title}</h2>
        <div className="mt-5">
          {n.mission ? (
            <Button size="lg" onClick={() => open(n.mission!)}>
              ابدأ المهمة
            </Button>
          ) : (
            <ButtonLink size="lg" href={n.href!}>
              {n.label === "أنهيت المسار" ? "افتح المسار" : "ابدأ"}
            </ButtonLink>
          )}
        </div>
      </section>

      <section aria-labelledby="path-h" className="mt-6 rounded-2xl border border-ps-rule bg-ps-card p-5 sm:p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h2 id="path-h" className="text-xl font-semibold">
            مسار {c.title}
          </h2>
          <Link href={`/academy/course?c=${c.id}`} className="ps-focus inline-flex min-h-11 items-center gap-1.5 rounded-md font-semibold text-ps-primary hover:underline">
            كل الوحدات <ArrowLeft className="size-4" aria-hidden="true" />
          </Link>
        </div>
        <p className="ps-tnum mb-3 mt-1 text-ps-ink-2">
          {done} من {lessons} درساً، و{count(units.filter((x) => unitDone(x.s, x.u)).length, "وحدة مكتملة", "وحدتان مكتملتان", "وحدات مكتملة", "وحدة مكتملة").replace(/^0 وحدة مكتملة$/, "لا وحدات مكتملة بعد")}
        </p>
        <Bar value={done / lessons} label="دروس المسار" />
      </section>

      <section aria-labelledby="review-h" className="mt-6 rounded-2xl border border-ps-rule bg-ps-card p-5 sm:p-6">
        <h2 id="review-h" className="text-xl font-semibold">
          المراجعة
        </h2>
        {due.length || mistakes ? (
          <>
            <p className="mt-1 leading-relaxed text-ps-ink-2">
              {due.length > 0 && `حان وقت ${count(due.length, "درس واحد", "درسين", "دروس", "درساً")}. `}
              {mistakes > 0 && `عندك ${count(mistakes, "سؤال واحد أخطأت فيه", "سؤالان أخطأت فيهما", "أسئلة أخطأت فيها", "سؤالاً أخطأت فيه")}.`}
            </p>
            <ButtonLink href="/academy/review" className="mt-4">
              راجع الآن
            </ButtonLink>
          </>
        ) : (
          <p className="mt-1 leading-relaxed text-ps-ink-2">لا شيء اليوم. كل درس تنهيه يعود بسؤالين بعد يوم، ثم 3 أيام، ثم أسبوع، ثم 3 أسابيع.</p>
        )}
      </section>
      {due.length > 0 && <p className="sr-only">{due.map((id) => lessonHome(id)?.title).join("، ")}</p>}
    </LearnShell>
  );
}

export function PathList({ onPick }: { onPick?(id: (typeof COURSES)[number]["id"]): void }) {
  const p = useProgress();
  return (
    <ul className="mt-6 divide-y divide-ps-rule overflow-hidden rounded-2xl border border-ps-rule bg-ps-card">
      {COURSES.map((c) => {
        const total = c.units.reduce((a, u) => a + u.lessons.length, 0);
        const done = c.units.reduce((a, u) => a + u.lessons.filter((l) => p.lessons[l.id]?.doneAt).length, 0);
        const sim = c.id === "google" || c.id === "meta";
        return (
          <li key={c.id} className="flex flex-wrap items-center gap-x-5 gap-y-3 p-5">
            <div className="min-w-0 flex-1 basis-72">
              <h2 className="text-lg font-semibold">{c.title}</h2>
              <p className="mt-1 max-w-[62ch] leading-relaxed text-ps-ink-2">{c.promise}</p>
              <p className="ps-tnum mt-1.5 text-sm text-ps-ink-2">
                {c.units.length} وحدة، {total} درساً{sim ? "، ومهام في المحاكي" : ""}
                {done > 0 && `. أنهيت ${done}`}
              </p>
            </div>
            {onPick ? (
              <Button size="lg" onClick={() => onPick(c.id)} aria-label={`ابدأ ${c.title}`}>
                ابدأ
              </Button>
            ) : (
              <ButtonLink size="lg" href={`/academy/course?c=${c.id}`} aria-label={`افتح ${c.title}`}>
                افتح
              </ButtonLink>
            )}
          </li>
        );
      })}
    </ul>
  );
}

export function Paths() {
  return (
    <LearnShell>
      <h1 className="text-3xl font-bold">المسارات</h1>
      <p className="mt-3 max-w-[60ch] leading-loose text-ps-ink-2">ابدأ بإعلانات جوجل إذا كنت جديداً، فنيّة الشراء فيها أوضح. ثم ميتا، ثم الدور الذي تريده.</p>
      <PathList />
    </LearnShell>
  );
}
