"use client";
// /academy: the Arabic lesson list. Starting a lesson opens the coach panel (coach.tsx) on the simulator screens.
import { useRouter } from "next/navigation";
import { Check } from "lucide-react";
import { useSim } from "@/lib/sim/provider";
import { Button, ButtonLink } from "@/components/ui/button";
import { BusinessNav } from "@/components/shell/home-dashboard";
import { LESSONS, lessonProgress, stepHref, type Lesson } from "@/lib/academy/lessons";
import { startLesson, useActiveLesson, useAnswers } from "./store";

const TRACKS = [
  { id: "google", title: "Google Ads من الصفر" },
  { id: "meta", title: "Meta Ads لمن يعرف السوشال ميديا" },
] as const;

export function Academy() {
  const { state } = useSim();
  const answers = useAnswers();
  const active = useActiveLesson();
  const router = useRouter();
  const all = LESSONS.map((l) => ({ l, p: lessonProgress(l, state, answers) }));
  const finished = all.filter(({ l, p }) => p.count === l.steps.length).length;
  // One filled button: the lesson to do next.
  const upNext = (active && all.find(({ l, p }) => l.id === active && p.next >= 0)?.l.id) || all.find(({ p }) => p.next >= 0)?.l.id;
  const go = (l: Lesson) => {
    const step = l.steps[Math.max(0, lessonProgress(l, state, answers).next)];
    startLesson(l.id);
    const first = step?.kind === "do" ? step : l.steps.find((s) => s.kind === "do");
    router.push(first?.kind === "do" ? stepHref(first, state) : "/google/aw/campaigns");
  };
  return (
    <main className="ps-surface flex-1">
      <div className="mx-auto grid w-full max-w-[1240px] grid-cols-[minmax(0,1fr)] gap-6 px-4 pb-16 pt-6 sm:px-6 lg:grid-cols-[13rem_minmax(0,1fr)]">
        <BusinessNav active="/academy" />
        <div className="min-w-0" lang="ar" dir="rtl">
          <header className="mb-6 max-w-[65ch]">
            <h1 className="text-2xl font-semibold">تعلّم داخل المنصة</h1>
            <p className="mt-2 leading-relaxed text-ps-ink-2">اختر درساً، وتبقى معك لوحة صغيرة تشرح كل خطوة وتدلّك على الزر، وتضع علامة الإنجاز وحدها عندما يتغير حسابك التجريبي. لا مال حقيقياً ولا حسابات حقيقية.</p>
            <p className="ps-tnum mt-2 text-sm">
              أنهيت {finished} من {LESSONS.length} درساً
            </p>
          </header>
          {TRACKS.map((t) => (
            <section key={t.id} className="mb-8" aria-labelledby={`track-${t.id}`}>
              <h2 id={`track-${t.id}`} className="mb-2 text-lg font-semibold">
                {t.title}
              </h2>
              <ol className="divide-y divide-ps-rule overflow-hidden rounded-lg border border-ps-rule bg-ps-card">
                {all
                  .filter(({ l }) => l.track === t.id)
                  .map(({ l, p }, i) => {
                    const done = p.count === l.steps.length;
                    return (
                      <li key={l.id} className="flex flex-wrap items-start gap-x-4 gap-y-3 px-4 py-4">
                        <span className="ps-tnum mt-0.5 grid size-7 shrink-0 place-items-center rounded-full border border-ps-rule text-sm">{done ? <Check className="size-4 text-ps-money" aria-label="مكتمل" /> : i + 1}</span>
                        <div className="min-w-0 max-w-[65ch] flex-1 basis-64">
                          <h3 className="font-semibold">{l.title}</h3>
                          <p className="mt-1 text-sm leading-relaxed text-ps-ink-2">{l.intro}</p>
                          <p className="ps-tnum mt-1.5 text-[13px] text-ps-ink-2">
                            {l.minutes} دقائق، {p.count} من {l.steps.length} خطوات
                          </p>
                        </div>
                        <Button className="ms-auto" variant={l.id === upNext ? "primary" : "secondary"} onClick={() => go(l)} aria-label={`${done ? "راجع" : p.count > 0 || active === l.id ? "أكمل" : "ابدأ"}: ${l.title}`}>
                          {done ? "راجع" : p.count > 0 || active === l.id ? "أكمل" : "ابدأ"}
                        </Button>
                      </li>
                    );
                  })}
              </ol>
            </section>
          ))}
          <section className="rounded-lg border border-ps-rule bg-ps-card p-4">
            <h2 className="font-semibold">بعد الدروس</h2>
            <p className="mt-1 max-w-[65ch] text-sm leading-relaxed text-ps-ink-2">تعلّم SEO على صفحة تكتبها بنفسك، وخطّط محتوى حسابات التواصل، ثم امتحن نفسك بسيناريوهات عليها علامة.</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <ButtonLink href="/seo" variant="secondary">
                مختبر SEO
              </ButtonLink>
              <ButtonLink href="/planner" variant="secondary">
                مخطط المحتوى
              </ButtonLink>
              <ButtonLink href="/learn" variant="secondary">
                السيناريوهات (بالإنجليزية)
              </ButtonLink>
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}
