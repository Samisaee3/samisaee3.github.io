"use client";
// /academy/progress: three measures per unit (knows, does, remembers), the learner's work file, and a backup.
import { useRef, useState } from "react";
import { Check, Download, Printer, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/components/ui/cn";
import { COURSES, course as findCourse, unitKey } from "@/lib/learning/content";
import { EMPTY, parseProgress, unitState } from "@/lib/learning/progress";
import { updateProgress, useProgress } from "@/lib/learning/use-progress";
import { Sheet } from "./lesson";
import { missionIds } from "./next-up";
import { LearnShell } from "./shell";
import { useLessons } from "./use-lessons";

export function ProgressPage() {
  const p = useProgress();
  const [picked, setPicked] = useState<string | null>(null);
  const c = findCourse(picked ?? p.course) ?? COURSES[0]!;
  const lessons = useLessons([c.id]);
  const file = useRef<HTMLInputElement>(null);
  const [note, setNote] = useState("");
  const done = c.units.flatMap((u) => u.lessons).filter((l) => p.lessons[l.id]?.doneAt);

  const save = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(p)], { type: "application/json" }));
    Object.assign(document.createElement("a"), { href: url, download: "hamla-lab-progress.json" }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const load = async (f: File) => {
    const next = parseProgress(await f.text().catch(() => null));
    if (next === EMPTY) return setNote("هذا الملف ليس نسخة تقدّم صالحة. لم يتغير شيء.");
    if ((Object.keys(p.lessons).length > 0) && !window.confirm("سيحل هذا الملف محل تقدّمك في هذا المتصفح. تكمل؟")) return;
    updateProgress(() => next);
    setNote("تم استرجاع تقدّمك.");
  };
  const cell = (v: boolean | null, label: string) => (
    <td className="px-1.5 py-3 sm:px-3 text-center">{v === null ? <span className="text-sm text-ps-ink-2">لا مهمة</span> : v ? <Check className="mx-auto size-5 text-ps-money" aria-label={label} /> : <span className="text-ps-ink-2">ليس بعد</span>}</td>
  );
  return (
    <LearnShell>
      <h1 className="text-3xl font-bold">تقدّمي</h1>
      <p className="mt-3 max-w-[62ch] leading-loose text-ps-ink-2">فتح الدرس ليس إتقاناً. لكل وحدة ثلاثة أسئلة: هل تعرف (اختبار 80%)؟ هل تنفّذ (مهمة المحاكي)؟ هل تتذكر (مراجعتان ناجحتان متباعدتان)؟</p>
      <div className="mt-6 flex flex-wrap gap-2 print:hidden" role="group" aria-label="المسار">
        {COURSES.map((x) => (
          <button key={x.id} type="button" aria-pressed={x.id === c.id} onClick={() => setPicked(x.id)} className={cn("ps-focus min-h-11 rounded-full border px-4", x.id === c.id ? "border-ps-primary bg-ps-primary/10 font-semibold text-ps-primary" : "border-ps-rule-strong bg-ps-card")}>
            {x.title}
          </button>
        ))}
      </div>
      <div className="mt-5 overflow-x-auto rounded-2xl border border-ps-rule bg-ps-card">
        <table className="ps-tnum w-full min-w-[21rem] text-[15px]">
          <caption className="sr-only">وحدات {c.title}</caption>
          <thead>
            <tr className="border-b border-ps-rule text-sm text-ps-ink-2">
              <th scope="col" className="px-4 py-3 text-start font-medium">الوحدة</th>
              <th scope="col" className="px-1.5 py-3 sm:px-3 font-medium">الدروس</th>
              <th scope="col" className="px-1.5 py-3 sm:px-3 font-medium">تعرف</th>
              <th scope="col" className="px-1.5 py-3 sm:px-3 font-medium">تنفّذ</th>
              <th scope="col" className="px-1.5 py-3 sm:px-3 font-medium">تتذكر</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-ps-rule">
            {c.units.map((u) => {
              const s = unitState(p, c, u, missionIds(c)(u));
              return (
                <tr key={unitKey(c.id, u.n)}>
                  <th scope="row" className="px-3 py-3 text-start font-medium sm:px-4">{u.n}. {u.title}</th>
                  <td className="px-1.5 py-3 sm:px-3 text-center">{s.lessons}/{u.lessons.length}</td>
                  {cell(s.knows, "تعرف")}
                  {cell(s.does, "تنفّذ")}
                  {cell(s.remembers, "تتذكر")}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <section aria-labelledby="work" className="mt-10">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="work" className="text-2xl font-bold">ملف أعمالك في {c.title}</h2>
          <Button icon={<Printer className="size-4" aria-hidden="true" />} onClick={() => window.print()} className="print:hidden">اطبع أو احفظ PDF</Button>
        </div>
        <p className="mt-2 max-w-[62ch] leading-loose text-ps-ink-2">وثيقة من كل درس، بكلامك أنت، عن عميل تدريبي ({c.project.name}). إذا عرضتها على أحد فقل إنها تدريب.</p>
        {lessons && done.length > 0 ? done.map((l) => lessons[l.id]?.sheet && <Sheet key={l.id} lesson={lessons[l.id]!} />) : <p className="mt-4 rounded-2xl border border-ps-rule bg-ps-card p-5">يبدأ الملف من أول درس تنهيه في هذا المسار.</p>}
      </section>

      <section aria-labelledby="backup" className="mt-10 print:hidden">
        <h2 id="backup" className="text-2xl font-bold">نسخة احتياطية</h2>
        <p className="mt-2 max-w-[62ch] leading-loose text-ps-ink-2">تقدّمك محفوظ في هذا المتصفح فقط. نزّل ملفاً لتنقله إلى جهاز آخر. حساباتك التجريبية تُصدَّر من الإعدادات.</p>
        <div className="mt-3 flex flex-wrap gap-3">
          <Button icon={<Download className="size-4" aria-hidden="true" />} onClick={save}>نزّل تقدّمي</Button>
          <Button icon={<Upload className="size-4" aria-hidden="true" />} onClick={() => file.current?.click()}>استرجع من ملف</Button>
          <input ref={file} type="file" accept="application/json,.json" className="hidden" aria-label="ملف التقدّم" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void load(f); }} />
        </div>
        <p role="status" className="mt-3 min-h-6">{note}</p>
      </section>
    </LearnShell>
  );
}
