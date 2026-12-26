"use client";
// /seo: the SEO lab (Arabic). Write a page, see how its result could look on Google, and fix what the checks find. Exercises
// start from a page with one problem. Checks and their official sources: lib/seo-lab/check.ts. Saved in this browser only.
import { useMemo, useState } from "react";
import { Check, CircleAlert, Copy, Info, Plus, Trash2 } from "lucide-react";
import { BusinessNav } from "@/components/shell/home-dashboard";
import { useLocalString, writeLocal } from "@/components/learn/shared";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/components/ui/cn";
import { Field, Input, Textarea } from "@/components/ui/input";
import { toast } from "@/components/ui/toast";
import { CHECKS, checkPage, headHtml, type Finding, type SeoPage } from "@/lib/seo-lab/check";
import { EXERCISES, MYTHS, exerciseDone } from "@/lib/seo-lab/exercises";

const KEY = "paperbid:seo-lab";
const SITE = "example.com";
interface Saved {
  own: SeoPage[];
  fixed: Record<string, SeoPage>;
}
const isPage = (p: unknown): p is SeoPage => {
  const x = p as SeoPage;
  return !!x && [x.id, x.topic, x.title, x.description, x.slug, x.h1, x.body].every((v) => typeof v === "string") && typeof x.noindex === "boolean" && Array.isArray(x.images) && x.images.every((i) => typeof i?.file === "string" && typeof i?.alt === "string");
};
function read(raw: string | null): Saved {
  try {
    const v = JSON.parse(raw ?? "{}") as Partial<Saved>;
    return { own: Array.isArray(v.own) ? v.own.filter(isPage) : [], fixed: Object.fromEntries(Object.entries(v.fixed ?? {}).filter(([, p]) => isPage(p))) };
  } catch {
    return { own: [], fixed: {} };
  }
}
const blank = (id: string): SeoPage => ({ id, topic: "", title: "", description: "", slug: "", h1: "", body: "", images: [], noindex: false });

export function SeoLab() {
  const raw = useLocalString(KEY);
  const saved = useMemo(() => read(raw), [raw]);
  const [open, setOpen] = useState<string>(EXERCISES[0]!.id);
  const exercise = EXERCISES.find((e) => e.id === open);
  const page = exercise ? (saved.fixed[exercise.id] ?? exercise.page) : (saved.own.find((p) => p.id === open) ?? EXERCISES[0]!.page);
  const put = (p: SeoPage) => writeLocal(KEY, JSON.stringify(exercise ? { ...saved, fixed: { ...saved.fixed, [exercise.id]: p } } : { ...saved, own: saved.own.map((x) => (x.id === p.id ? p : x)) }));
  const addPage = () => {
    const n = Math.max(0, ...saved.own.map((p) => Number(p.id.replace("own-", "")) || 0)) + 1;
    writeLocal(KEY, JSON.stringify({ ...saved, own: [...saved.own, blank(`own-${n}`)] }));
    setOpen(`own-${n}`);
  };
  const findings = checkPage(page, exercise ? [] : saved.own);
  const done = EXERCISES.filter((e) => exerciseDone(e, saved.fixed[e.id] ?? e.page)).length;
  const solved = !!exercise && exerciseDone(exercise, page);
  const after = exercise ? EXERCISES[EXERCISES.indexOf(exercise) + 1] : undefined;

  return (
    <main className="ps-surface flex-1">
      <div className="mx-auto grid w-full max-w-[1240px] grid-cols-[minmax(0,1fr)] gap-6 px-4 pb-16 pt-6 sm:px-6 lg:grid-cols-[13rem_minmax(0,1fr)]">
        <BusinessNav active="/seo" />
        <div className="min-w-0" lang="ar" dir="rtl">
          <header className="mb-5 max-w-[65ch]">
            <h1 className="text-2xl font-semibold">مختبر SEO</h1>
            <p className="mt-2 leading-relaxed text-ps-ink-2">أصلح الصفحة وشاهد نتيجتها كما قد تظهر في Google. كل فحص مأخوذ من مستند رسمي، ولا أحد يستطيع أن يعدك بترتيب.</p>
          </header>

          <nav aria-label="التمارين والصفحات" className="mb-5 flex flex-wrap items-center gap-2">
            {EXERCISES.map((e, i) => (
              <Tab key={e.id} active={open === e.id} onClick={() => setOpen(e.id)} done={exerciseDone(e, saved.fixed[e.id] ?? e.page)}>
                {i + 1}. {e.title}
              </Tab>
            ))}
            {saved.own.map((p) => (
              <Tab key={p.id} active={open === p.id} onClick={() => setOpen(p.id)}>
                {p.title.trim() || p.topic.trim() || "صفحة جديدة"}
              </Tab>
            ))}
            <Button size="sm" onClick={addPage}>
              <Plus className="size-4" aria-hidden="true" /> صفحتي
            </Button>
            <span className="ps-tnum text-sm text-ps-ink-2">
              {done} من {EXERCISES.length} تمارين
            </span>
          </nav>

          {exercise && (
            <section className="mb-5 rounded-lg border border-ps-rule bg-ps-card p-4" aria-live="polite">
              <h2 className="font-semibold">{exercise.title}</h2>
              <p className="mt-1 max-w-[65ch] text-sm leading-relaxed text-ps-ink-2">{exercise.explain}</p>
              <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
                {solved ? <strong className="text-ps-money">أصلحتها.</strong> : <span>المطلوب: {exercise.must.map((m) => CHECKS[m]).join("، ")}.</span>}
                {solved && after && (
                  <Button size="sm" variant="primary" onClick={() => setOpen(after.id)}>
                    التمرين التالي
                  </Button>
                )}
                {saved.fixed[exercise.id] && (
                  <Button size="sm" variant="ghost" onClick={() => writeLocal(KEY, JSON.stringify({ ...saved, fixed: Object.fromEntries(Object.entries(saved.fixed).filter(([k]) => k !== exercise.id)) }))}>
                    أعد التمرين
                  </Button>
                )}
              </div>
            </section>
          )}

          <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,24rem)]">
            <PageForm key={page.id} page={page} onChange={put} onRemove={exercise ? undefined : () => (writeLocal(KEY, JSON.stringify({ ...saved, own: saved.own.filter((p) => p.id !== page.id) })), setOpen(EXERCISES[0]!.id))} />
            <div className="min-w-0 space-y-5">
              <ResultPreview page={page} />
              <Findings list={findings} must={exercise?.must ?? []} />
              <Button
                onClick={() =>
                  void navigator.clipboard.writeText(headHtml(page, SITE)).then(
                    () => toast({ title: "نُسخت الوسوم" }),
                    () => toast({ title: "لم يُسمح بالنسخ", variant: "error" }),
                  )
                }
              >
                <Copy className="size-4" aria-hidden="true" /> انسخ وسوم HTML للمبرمج
              </Button>
            </div>
          </div>

          <section className="mt-10">
            <h2 className="text-lg font-semibold">لا تضيّع وقتك على هذه</h2>
            <p className="mt-1 text-sm text-ps-ink-2">
              من{" "}
              <a className="underline underline-offset-2" href="https://developers.google.com/search/docs/fundamentals/seo-starter-guide" target="_blank" rel="noreferrer">
                دليل Google للمبتدئين
              </a>
              .
            </p>
            <dl className="mt-3 divide-y divide-ps-rule rounded-lg border border-ps-rule bg-ps-card">
              {MYTHS.map((m) => (
                <div key={m.myth} className="grid gap-1 px-4 py-3 text-sm sm:grid-cols-2 sm:gap-4">
                  <dt className="font-medium">{m.myth}</dt>
                  <dd className="text-ps-ink-2">{m.truth}</dd>
                </div>
              ))}
            </dl>
          </section>
        </div>
      </div>
    </main>
  );
}

function Tab({ active, done, onClick, children }: { active: boolean; done?: boolean; onClick(): void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} aria-current={active ? "page" : undefined} className={cn("ps-focus inline-flex h-9 max-w-56 items-center gap-1.5 rounded-md border px-3 text-sm", active ? "border-ps-ink bg-ps-paper-2 font-semibold" : "border-ps-rule bg-ps-card text-ps-ink-2 hover:bg-ps-paper-2")}>
      {done && <Check className="size-4 shrink-0 text-ps-money" aria-label="تم" />}
      <span className="truncate">{children}</span>
    </button>
  );
}

function PageForm({ page, onChange, onRemove }: { page: SeoPage; onChange(p: SeoPage): void; onRemove?: () => void }) {
  const set = (o: Partial<SeoPage>) => onChange({ ...page, ...o });
  const count = (t: string) => `${[...t].length} حرفاً`;
  return (
    <form className="grid min-w-0 content-start gap-4" onSubmit={(e) => e.preventDefault()}>
      <Field label="ماذا سيكتب الباحث؟">
        {(f) => <Input {...f} value={page.topic} onChange={(e) => set({ topic: e.target.value })} />}
      </Field>
      <Field label="عنوان الصفحة (title)" hint={count(page.title)}>
        {(f) => <Input {...f} value={page.title} onChange={(e) => set({ title: e.target.value })} />}
      </Field>
      <Field label="وصف الصفحة (meta description)" hint={count(page.description)}>
        {(f) => <Textarea {...f} rows={3} value={page.description} onChange={(e) => set({ description: e.target.value })} />}
      </Field>
      <Field label="الرابط بعد اسم الموقع">
        {(f) => <Input {...f} value={page.slug} onChange={(e) => set({ slug: e.target.value })} />}
      </Field>
      <Field label="العنوان الظاهر في الصفحة (H1)">
        {(f) => <Input {...f} value={page.h1} onChange={(e) => set({ h1: e.target.value })} />}
      </Field>
      <Field label="نص الصفحة" hint="عنوان فرعي: ## ثم النص. رابط: [نص الرابط](/الصفحة)">
        {(f) => <Textarea {...f} rows={10} value={page.body} onChange={(e) => set({ body: e.target.value })} />}
      </Field>
      <fieldset className="grid gap-3">
        <legend className="mb-2 text-sm font-medium">الصور</legend>
        {page.images.map((im, i) => (
          <div key={i} className="grid items-end gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)_auto]">
            <Field label="اسم الملف">
              {(f) => <Input {...f} value={im.file} onChange={(e) => set({ images: page.images.map((x, j) => (j === i ? { ...x, file: e.target.value } : x)) })} />}
            </Field>
            <Field label="النص البديل (alt)">
              {(f) => <Input {...f} value={im.alt} onChange={(e) => set({ images: page.images.map((x, j) => (j === i ? { ...x, alt: e.target.value } : x)) })} />}
            </Field>
            <Button variant="ghost" aria-label={`احذف الصورة ${i + 1}`} onClick={() => set({ images: page.images.filter((_, j) => j !== i) })}>
              <Trash2 className="size-4" aria-hidden="true" />
            </Button>
          </div>
        ))}
        <Button size="sm" className="w-fit" onClick={() => set({ images: [...page.images, { file: "", alt: "" }] })}>
          <Plus className="size-4" aria-hidden="true" /> صورة
        </Button>
      </fieldset>
      <label className="flex w-fit items-center gap-2 text-sm">
        <input type="checkbox" className="size-4 accent-ps-focus" checked={page.noindex} onChange={(e) => set({ noindex: e.target.checked })} />
        امنع Google من فهرسة الصفحة (noindex)
      </label>
      {onRemove && (
        <Button variant="ghost" className="w-fit" onClick={onRemove}>
          <Trash2 className="size-4" aria-hidden="true" /> احذف هذه الصفحة
        </Button>
      )}
    </form>
  );
}

/** How the result could look. Google picks the title and snippet itself and cuts them to the device's width. */
function ResultPreview({ page }: { page: SeoPage }) {
  const path = page.slug.trim().replace(/^\/+|\/+$/g, "").split("/").filter(Boolean);
  return (
    <section aria-label="معاينة النتيجة" className="rounded-lg border border-ps-rule bg-white p-4 text-[#202124]">
      {page.noindex ? (
        <p className="text-sm">لن تظهر هذه الصفحة في النتائج.</p>
      ) : (
        <>
          <p className="truncate text-xs text-[#4d5156]" dir="ltr">
            {[SITE, ...path].join(" › ")}
          </p>
          <p className="mt-1 truncate text-lg leading-snug text-[#1a0dab]">{page.title.trim() || page.h1.trim() || "بلا عنوان"}</p>
          <p className="mt-1 line-clamp-2 text-sm leading-relaxed text-[#4d5156]">{page.description.trim() || page.body.replace(/^#+\s*/gm, "").replace(/\[([^\]]*)\]\([^)]*\)/g, "$1").slice(0, 170) || "بلا وصف"}</p>
        </>
      )}
      <p className="mt-3 border-t border-[#dadce0] pt-2 text-xs text-[#5f6368]">معاينة تقريبية. قد يعرض Google عنواناً أو وصفاً مختلفاً.</p>
    </section>
  );
}

const ORDER = { error: 0, note: 1, ok: 2 } as const;
function Findings({ list, must }: { list: Finding[]; must: string[] }) {
  const errors = list.filter((f) => f.level === "error").length;
  return (
    <section aria-label="الفحوص" aria-live="polite">
      <div className="mb-2 flex items-center justify-between gap-2">
        <h2 className="font-semibold">الفحوص</h2>
        <Badge tone={errors ? "alert" : "money"}>{errors ? `${errors} تحتاج إصلاحاً` : "لا أخطاء"}</Badge>
      </div>
      <ul className="divide-y divide-ps-rule rounded-lg border border-ps-rule bg-ps-card">
        {[...list]
          .sort((a, b) => Number(must.includes(b.id)) - Number(must.includes(a.id)) || ORDER[a.level] - ORDER[b.level])
          .map((f) => {
            const Icon = f.level === "ok" ? Check : f.level === "note" ? Info : CircleAlert;
            return (
              <li key={f.id} className="flex gap-2.5 px-3 py-2.5 text-sm">
                <Icon className={cn("mt-0.5 size-4 shrink-0", f.level === "ok" ? "text-ps-money" : f.level === "error" ? "text-ps-alert" : "text-ps-ink-2")} aria-label={f.level === "ok" ? "سليم" : f.level === "error" ? "خطأ" : "ملاحظة"} />
                <div className="min-w-0">
                  <p className="font-medium">{CHECKS[f.id]}</p>
                  {f.level !== "ok" && (
                    <p className="mt-0.5 leading-relaxed text-ps-ink-2">
                      {f.text}{" "}
                      <a href={f.source} target="_blank" rel="noreferrer" className="underline underline-offset-2">
                        المصدر
                      </a>
                    </p>
                  )}
                </div>
              </li>
            );
          })}
      </ul>
    </section>
  );
}
