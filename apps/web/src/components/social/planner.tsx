"use client";
// /planner: a content calendar for social accounts (Arabic). It connects to nothing and publishes nothing: posts live in this
// browser, are checked against each network's rules (lib/social/rules.ts), and leave as a CSV or by copying the text.
import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Copy, Download, Plus, Trash2 } from "lucide-react";
import { jordanCalendar } from "@paperbid/engine/market";
import { BusinessNav } from "@/components/shell/home-dashboard";
import { useLocalString, writeLocal } from "@/components/learn/shared";
import { Button } from "@/components/ui/button";
import { cn } from "@/components/ui/cn";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input, Textarea } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { toast } from "@/components/ui/toast";
import { useSim } from "@/lib/sim/provider";
import { NETWORKS, STATUS_LABEL, checkPost, lengthOf, monthGrid, networkOf, readPosts, shiftMonth, toCsv, type Post, type PostStatus } from "@/lib/social/rules";

const KEY = "paperbid:planner";
const DAYS = ["السبت", "الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة"];
/** Occasions from the engine's Jordan calendar, in Arabic. */
const OCCASION: Record<string, string> = {
  "Getting ready for Ramadan": "الاستعداد لرمضان", Ramadan: "رمضان", "Eid al-Fitr shopping": "تسوق عيد الفطر", "Eid al-Fitr": "عيد الفطر", "Eid al-Adha shopping": "تسوق عيد الأضحى", "Eid al-Adha": "عيد الأضحى",
  "White Friday": "الجمعة البيضاء", "White Friday week": "أسبوع الجمعة البيضاء", "Mother's Day shopping (March 21)": "عيد الأم", "Back to school": "العودة إلى المدارس",
};
const occasion = (d: string) => jordanCalendar(d).events.map((e) => OCCASION[e] ?? e).at(-1);
const monthName = (m: string) => new Date(`${m}-01T00:00:00Z`).toLocaleDateString("ar-JO-u-nu-latn", { month: "long", year: "numeric", timeZone: "UTC" });
const dayName = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString("ar-JO-u-nu-latn", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });

export function Planner() {
  const { state } = useSim();
  const raw = useLocalString(KEY);
  const posts = useMemo(() => readPosts(raw), [raw]);
  const today = (state?.now ?? "2026-12-25").slice(0, 10);
  const [month, setMonth] = useState<string | null>(null);
  const [edit, setEdit] = useState<Post | null>(null);
  const shown = month ?? today.slice(0, 7);
  const save = (list: Post[]) => writeLocal(KEY, JSON.stringify(list));
  const create = (date: string) => {
    const n = Math.max(0, ...posts.map((p) => Number(p.id.replace("post-", "")) || 0)) + 1;
    setEdit({ id: `post-${n}`, date, time: "19:00", networks: ["instagram"], title: "", text: "", images: 1, videos: 0, status: "idea" });
  };
  const download = () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([toCsv(posts)], { type: "text/csv;charset=utf-8" }));
    a.download = "content-plan.csv";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  const grid = monthGrid(shown);
  const inMonth = posts.filter((p) => p.date.startsWith(shown));
  const chip = (p: Post) => {
    const bad = checkPost(p).some((i) => i.level === "error");
    return (
      <button key={p.id} type="button" onClick={() => setEdit(p)} className={cn("ps-focus block w-full rounded border px-1.5 py-1 text-start text-[12px] leading-snug hover:bg-ps-paper-2", bad ? "border-ps-alert" : "border-ps-rule", p.status === "published" && "opacity-60")}>
        <span className="ps-tnum text-ps-ink-2">{p.time}</span> <span className="break-words">{p.text.trim().split("\n")[0]?.slice(0, 40) || p.title || "بلا نص"}</span>
        <span className="block text-ps-ink-2">
          {p.networks.map((n) => networkOf(n)?.name).join("، ")}، {STATUS_LABEL[p.status]}
        </span>
      </button>
    );
  };
  return (
    <main className="ps-surface flex-1">
      <div className="mx-auto grid w-full max-w-[1240px] grid-cols-[minmax(0,1fr)] gap-6 px-4 pb-16 pt-6 sm:px-6 lg:grid-cols-[13rem_minmax(0,1fr)]">
        <BusinessNav active="/planner" />
        <div className="min-w-0" lang="ar" dir="rtl">
          <header className="mb-5 max-w-[65ch]">
            <h1 className="text-2xl font-semibold">مخطط المحتوى</h1>
            <p className="mt-2 leading-relaxed text-ps-ink-2">خطّط منشورات حساباتك، ويفحص المخطط حدود كل شبكة. لا يربط أي حساب ولا ينشر شيئاً: انسخ النص أو صدّر الجدول. الخطة محفوظة في هذا المتصفح فقط.</p>
          </header>
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <Button aria-label="الشهر السابق" onClick={() => setMonth(shiftMonth(shown, -1))}>
              <ChevronRight className="size-4" aria-hidden="true" />
            </Button>
            <h2 className="min-w-36 text-center font-semibold" aria-live="polite">
              {monthName(shown)}
            </h2>
            <Button aria-label="الشهر التالي" onClick={() => setMonth(shiftMonth(shown, 1))}>
              <ChevronLeft className="size-4" aria-hidden="true" />
            </Button>
            <span className="flex-1" />
            <Button onClick={download} disabled={!posts.length}>
              <Download className="size-4" aria-hidden="true" /> CSV
            </Button>
            <Button variant="primary" onClick={() => create(shown === today.slice(0, 7) ? today : `${shown}-01`)}>
              <Plus className="size-4" aria-hidden="true" /> منشور
            </Button>
          </div>

          <div className="hidden overflow-hidden rounded-lg border border-ps-rule bg-ps-card md:block">
            <div className="grid grid-cols-7 border-b border-ps-rule text-center text-[13px] text-ps-ink-2">
              {DAYS.map((d) => (
                <div key={d} className="py-2">
                  {d}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-7">
              {grid.map((d) => {
                const o = occasion(d);
                return (
                  <div key={d} className={cn("min-h-28 min-w-0 space-y-1 border-b border-e border-ps-rule p-1.5", !d.startsWith(shown) && "bg-ps-paper-2")}>
                    <button type="button" onClick={() => create(d)} aria-label={`منشور جديد، ${dayName(d)}`} className={cn("ps-focus ps-tnum grid size-7 place-items-center rounded-full text-[13px] hover:bg-ps-paper-2", d === today && "bg-ps-ink text-ps-paper hover:bg-ps-ink")}>
                      {Number(d.slice(8))}
                    </button>
                    {o && <p className="text-[11px] leading-tight text-ps-ink-2">{o}</p>}
                    {posts.filter((p) => p.date === d).sort((a, b) => (a.time < b.time ? -1 : 1)).map(chip)}
                  </div>
                );
              })}
            </div>
          </div>
          <div className="grid gap-3 md:hidden">
            {inMonth.length === 0 && <p className="rounded-lg border border-ps-rule bg-ps-card p-4 text-sm text-ps-ink-2">لا منشورات هذا الشهر.</p>}
            {[...new Set(inMonth.map((p) => p.date))].sort().map((d) => (
              <section key={d}>
                <h3 className="mb-1 text-sm font-semibold">{dayName(d)}</h3>
                <div className="grid gap-1">{inMonth.filter((p) => p.date === d).map(chip)}</div>
              </section>
            ))}
          </div>

          <section className="mt-8 rounded-lg border border-ps-rule bg-ps-card p-4">
            <h2 className="font-semibold">عندما تريد النشر الفعلي</h2>
            <p className="mt-1 max-w-[65ch] text-sm leading-relaxed text-ps-ink-2">
              هناك أدوات مفتوحة المصدر تجدول وتنشر على حساباتك الحقيقية وتُشغَّل على خادم خاص بك:{" "}
              <a className="underline underline-offset-2" href="https://github.com/gitroomhq/postiz-app" target="_blank" rel="noreferrer">
                Postiz
              </a>{" "}
              و{" "}
              <a className="underline underline-offset-2" href="https://github.com/inovector/mixpost" target="_blank" rel="noreferrer">
                Mixpost
              </a>
              . هي منفصلة عن هذه المنصة التدريبية.
            </p>
          </section>
          {edit && (
            <PostDialog
              post={edit}
              exists={posts.some((p) => p.id === edit.id)}
              onClose={() => setEdit(null)}
              onRemove={() => (save(posts.filter((p) => p.id !== edit.id)), setEdit(null))}
              onSave={(p) => {
                save([...posts.filter((x) => x.id !== p.id), p]);
                setMonth(p.date.slice(0, 7));
                setEdit(null);
              }}
            />
          )}
        </div>
      </div>
    </main>
  );
}

function PostDialog({ post, exists, onClose, onSave, onRemove }: { post: Post; exists: boolean; onClose(): void; onSave(p: Post): void; onRemove(): void }) {
  const [p, setP] = useState(post);
  const set = (o: Partial<Post>) => setP({ ...p, ...o });
  const issues = checkPost(p);
  const errors = issues.some((i) => i.level === "error");
  const ready = p.status === "ready" || p.status === "published";
  const smallest = Math.min(...p.networks.map((n) => networkOf(n)!.max), Infinity);
  const num = (v: string) => Math.max(0, Math.min(50, Math.floor(Number(v) || 0)));
  return (
    <Dialog
      open
      onClose={onClose}
      size="lg"
      title={exists ? "تعديل المنشور" : "منشور جديد"}
      footer={
        <>
          {exists && (
            <Button variant="ghost" onClick={onRemove}>
              <Trash2 className="size-4" aria-hidden="true" /> حذف
            </Button>
          )}
          <Button
            onClick={() =>
              void navigator.clipboard.writeText(p.text).then(
                () => toast({ title: "نُسخ النص" }),
                () => toast({ title: "لم يُسمح بالنسخ", variant: "error" }),
              )
            }
          >
            <Copy className="size-4" aria-hidden="true" /> انسخ النص
          </Button>
          <Button variant="primary" disabled={!/^\d{4}-\d{2}-\d{2}$/.test(p.date) || !/^\d{2}:\d{2}$/.test(p.time) || (ready && errors)} onClick={() => onSave(p)}>
            حفظ
          </Button>
        </>
      }
    >
      <div className="grid gap-4" lang="ar" dir="rtl">
        <fieldset>
          <legend className="mb-2 text-sm font-medium">الشبكات</legend>
          <div className="flex flex-wrap gap-x-4 gap-y-2">
            {NETWORKS.map((n) => (
              <label key={n.id} className="flex items-center gap-1.5 text-sm">
                <input type="checkbox" className="size-4 accent-ps-focus" checked={p.networks.includes(n.id)} onChange={(e) => set({ networks: e.target.checked ? [...p.networks, n.id] : p.networks.filter((x) => x !== n.id) })} />
                {n.name}
              </label>
            ))}
          </div>
        </fieldset>
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="التاريخ">
            {(f) => <Input {...f} type="date" value={p.date} onChange={(e) => set({ date: e.target.value })} />}
          </Field>
          <Field label="الوقت">
            {(f) => <Input {...f} type="time" value={p.time} onChange={(e) => set({ time: e.target.value })} />}
          </Field>
          <Field label="الحالة">
            {(f) => <Select {...f} value={p.status} onChange={(e) => set({ status: e.target.value as PostStatus })} options={Object.entries(STATUS_LABEL).map(([value, label]) => ({ value, label }))} />}
          </Field>
        </div>
        {p.networks.includes("youtube") && (
          <Field label="عنوان الفيديو (YouTube)" hint={`${lengthOf(p.title)} من 100`}>
            {(f) => <Input {...f} value={p.title} onChange={(e) => set({ title: e.target.value })} />}
          </Field>
        )}
        <Field label="النص" hint={Number.isFinite(smallest) ? `${lengthOf(p.text)} من ${smallest} (أقصر حد بين الشبكات المختارة)` : `${lengthOf(p.text)} حرفاً`}>
          {(f) => <Textarea {...f} rows={6} value={p.text} onChange={(e) => set({ text: e.target.value })} />}
        </Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="عدد الصور">
            {(f) => <Input {...f} type="number" min={0} max={50} value={p.images} onChange={(e) => set({ images: num(e.target.value) })} />}
          </Field>
          <Field label="عدد الفيديوهات">
            {(f) => <Input {...f} type="number" min={0} max={50} value={p.videos} onChange={(e) => set({ videos: num(e.target.value) })} />}
          </Field>
        </div>
        <ul className="grid gap-1 text-sm" aria-live="polite">
          {issues.map((i) => (
            <li key={`${i.network}-${i.text}`} className={i.level === "error" ? "text-ps-alert" : "text-ps-ink-2"}>
              {i.network && <strong>{networkOf(i.network)?.name}: </strong>}
              {i.text}
            </li>
          ))}
          {ready && errors && <li className="font-medium">أصلح الأخطاء قبل أن تجعله جاهزاً.</li>}
        </ul>
      </div>
    </Dialog>
  );
}
