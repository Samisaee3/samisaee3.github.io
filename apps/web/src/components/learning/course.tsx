"use client";
// /academy/course?c=google: the units of one path. Each unit is lessons, then missions in the simulator, then a test.
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Check, ChevronDown } from "lucide-react";
import { Button, ButtonLink } from "@/components/ui/button";
import { cn } from "@/components/ui/cn";
import { missionsFor } from "@/lib/academy/lessons";
import { course, COURSES, unitKey } from "@/lib/learning/content";
import { PASS, nextStep, unitDone, unitState } from "@/lib/learning/progress";
import { updateProgress, useProgress } from "@/lib/learning/use-progress";
import { missionIds, useOpenMission } from "./next-up";
import { LearnShell, minutes } from "./shell";

function Mark({ done }: { done: boolean }) {
  return <span className={cn("grid size-6 shrink-0 place-items-center rounded-full border", done ? "border-ps-money bg-ps-money text-ps-money-ink" : "border-ps-rule-strong")}>{done && <Check className="size-4" aria-label="تمّ" />}</span>;
}
const row = "ps-focus flex min-h-14 w-full items-center gap-3 px-4 py-3 text-start hover:bg-ps-paper-2 sm:px-5";

export function CoursePage() {
  const c = course(useSearchParams().get("c")) ?? COURSES[0]!;
  const p = useProgress();
  const open = useOpenMission();
  const next = nextStep(p, c, missionIds(c));
  const at = next.kind === "finished" ? -1 : next.unit.n;
  return (
    <LearnShell>
      <h1 className="text-3xl font-bold">{c.title}</h1>
      <p className="mt-3 max-w-[62ch] leading-loose text-ps-ink-2">{c.promise}</p>
      <details className="mt-4 max-w-[62ch] rounded-xl border border-ps-rule bg-ps-card px-4 py-1">
        <summary className="ps-focus min-h-11 cursor-pointer content-center rounded font-semibold">عميلك في هذا المسار: {c.project.name}</summary>
        <p className="pb-3 leading-loose text-ps-ink-2">
          {c.project.brief} {c.job}
        </p>
      </details>
      {p.course !== c.id && (
        <Button className="mt-4" onClick={() => updateProgress((x) => ({ ...x, course: c.id }))}>
          اجعله مساري الحالي
        </Button>
      )}
      <ol className="mt-8 grid gap-3">
        {c.units.map((u) => {
          const missions = missionsFor(c.id, u.n);
          const s = unitState(p, c, u, missions.map((m) => m.id));
          const test = p.tests[unitKey(c.id, u.n)];
          return (
            <li key={u.n}>
              <details open={u.n === at} className="group overflow-hidden rounded-2xl border border-ps-rule bg-ps-card">
                <summary className="ps-focus flex cursor-pointer list-none items-center gap-4 p-4 sm:p-5">
                  <span className={cn("ps-tnum grid size-9 shrink-0 place-items-center rounded-full font-semibold", unitDone(s, u) ? "bg-ps-money text-ps-money-ink" : u.n === at ? "bg-ps-primary text-ps-primary-ink" : "bg-ps-paper-2")}>{unitDone(s, u) ? <Check className="size-5" aria-label="مكتملة" /> : u.n}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-lg font-semibold leading-snug">{u.title}</span>
                    <span className="ps-tnum block text-sm text-ps-ink-2">
                      {s.lessons} من {u.lessons.length} دروس{missions.length > 0 && `، ${s.missions} من ${missions.length} مهام`}
                      {s.test !== null && `، الاختبار ${s.test}%`}
                    </span>
                  </span>
                  <ChevronDown className="size-5 shrink-0 text-ps-ink-2 transition-transform group-open:rotate-180" aria-hidden="true" />
                </summary>
                <p className="px-4 pb-4 leading-relaxed text-ps-ink-2 sm:px-5">{u.why}</p>
                <ul className="divide-y divide-ps-rule border-t border-ps-rule">
                  {u.lessons.map((l) => (
                    <li key={l.id}>
                      <Link href={`/academy/lesson?id=${l.id}`} className={row}>
                        <Mark done={!!p.lessons[l.id]?.doneAt} />
                        <span className="min-w-0 flex-1">
                          <span className="block font-medium">{l.title}</span>
                          <span className="block text-sm leading-relaxed text-ps-ink-2">{l.goal}</span>
                        </span>
                        <span className="ps-tnum shrink-0 text-sm text-ps-ink-2">{minutes(l.minutes)}</span>
                      </Link>
                    </li>
                  ))}
                  {missions.map((m) => (
                    <li key={m.id}>
                      <button type="button" onClick={() => open(m)} className={row}>
                        <Mark done={!!p.missions[m.id]} />
                        <span className="min-w-0 flex-1">
                          <span className="block font-medium">مهمة في المحاكي: {m.title}</span>
                          <span className="block text-sm text-ps-ink-2">{m.steps.length} خطوات، يتحقق منها النظام في حسابك التجريبي</span>
                        </span>
                        <span className="ps-tnum shrink-0 text-sm text-ps-ink-2">{minutes(m.minutes)}</span>
                      </button>
                    </li>
                  ))}
                  <li className="flex flex-wrap items-center gap-3 px-4 py-3 sm:px-5">
                    <Mark done={!!test && test.best >= PASS} />
                    <span className="min-w-0 flex-1 basis-48">
                      <span className="block font-medium">اختبار الوحدة</span>
                      <span className="ps-tnum block text-sm text-ps-ink-2">النجاح من {PASS}%{test && `. أفضل نتيجة لك ${test.best}%`}</span>
                    </span>
                    <ButtonLink href={`/academy/test?c=${c.id}&u=${u.n}`} aria-label={`اختبار الوحدة ${u.n}`}>
                      {test ? "أعد الاختبار" : "ابدأ الاختبار"}
                    </ButtonLink>
                  </li>
                </ul>
              </details>
            </li>
          );
        })}
      </ol>
    </LearnShell>
  );
}
