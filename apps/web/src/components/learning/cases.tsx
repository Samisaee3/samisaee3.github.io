"use client";
// /academy/cases: 20 client problems to diagnose from their numbers.
import Link from "next/link";
import { useState } from "react";
import { Check } from "lucide-react";
import { cn } from "@/components/ui/cn";
import { COURSES } from "@/lib/learning/content";
import { useProgress } from "@/lib/learning/use-progress";
import { LearnShell, minutes } from "./shell";

const LEVEL = ["", "مبتدئ", "متوسط", "متقدم"];

export function Cases() {
  const p = useProgress();
  const [only, setOnly] = useState<string>("all");
  const groups = COURSES.filter((c) => c.cases.length);
  return (
    <LearnShell>
      <h1 className="text-3xl font-bold">حالات للتشخيص</h1>
      <p className="mt-3 max-w-[60ch] leading-loose text-ps-ink-2">عميل يشتكي ومعه أرقام. ابحث عن السبب، احسب كم كلّفه، واختر الحل. ادخلها بعد أن تنهي وحدات القياس والتقارير.</p>
      <div className="mt-6 flex flex-wrap gap-2" role="group" aria-label="المجال">
        {[{ id: "all", title: "الكل" }, ...groups].map((c) => (
          <button key={c.id} type="button" aria-pressed={only === c.id} onClick={() => setOnly(c.id)} className={cn("ps-focus min-h-11 rounded-full border px-4", only === c.id ? "border-ps-primary bg-ps-primary/10 font-semibold text-ps-primary" : "border-ps-rule-strong bg-ps-card")}>
            {c.title}
          </button>
        ))}
      </div>
      {groups
        .filter((c) => only === "all" || only === c.id)
        .map((c) => (
          <section key={c.id} aria-labelledby={`cases-${c.id}`} className="mt-8">
            <h2 id={`cases-${c.id}`} className="text-xl font-semibold">
              {c.title}
            </h2>
            <ul className="mt-3 divide-y divide-ps-rule overflow-hidden rounded-2xl border border-ps-rule bg-ps-card">
              {c.cases.map((x) => {
                const mine = p.lessons[x.id];
                return (
                  <li key={x.id}>
                    <Link href={`/academy/lesson?id=${x.id}`} className="ps-focus flex items-center gap-4 px-5 py-4 hover:bg-ps-paper-2">
                      <span className="min-w-0 flex-1">
                        <span className="block text-lg font-semibold">{x.symptom}</span>
                        <span className="ps-tnum block text-sm text-ps-ink-2">
                          {x.client}، {LEVEL[x.level]}، {minutes(x.minutes)}
                        </span>
                      </span>
                      {mine?.doneAt && (
                        <span className="ps-tnum inline-flex shrink-0 items-center gap-1 font-semibold text-ps-money">
                          <Check className="size-4" aria-hidden="true" /> {Math.round((mine.best ?? 0) * 100)}%
                        </span>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
    </LearnShell>
  );
}
