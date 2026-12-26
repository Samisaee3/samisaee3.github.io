"use client";
// The Arabic learning space: one menu for learning, with the two simulators opened as places of their own.
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookMarked, CalendarDays, ChartNoAxesColumn, FileSearch, House, MonitorPlay, RotateCcw, Route, Settings, Stethoscope, type LucideIcon } from "lucide-react";
import { cn } from "@/components/ui/cn";
import { arabicFont } from "@/components/marketing/font";
import { PaperbidGlyph } from "@/components/shell/mark";
import { SITE } from "@/lib/site";
import { dueLessons } from "@/lib/learning/progress";
import { useProgress } from "@/lib/learning/use-progress";
import { useNow } from "./now";

interface Item { href: string; label: string; icon: LucideIcon; also?: string }
const MAIN: Item[] = [
  { href: "/academy", label: "اليوم", icon: House },
  { href: "/academy/paths", label: "المسارات", icon: Route, also: "/academy/course" },
  { href: "/simulators", label: "المحاكيات", icon: MonitorPlay },
  { href: "/academy/cases", label: "حالات للتشخيص", icon: Stethoscope },
  { href: "/academy/review", label: "المراجعة", icon: RotateCcw },
  { href: "/academy/progress", label: "تقدّمي", icon: ChartNoAxesColumn },
];
const TOOLS: Item[] = [
  { href: "/seo", label: "مختبر SEO", icon: FileSearch },
  { href: "/planner", label: "مخطط المحتوى", icon: CalendarDays },
  { href: "/academy/glossary", label: "المصطلحات", icon: BookMarked },
  { href: "/settings", label: "الإعدادات", icon: Settings },
];

export function LearnShell({ children, wide }: { children: React.ReactNode; wide?: boolean }) {
  const path = usePathname() ?? "";
  const progress = useProgress();
  const now = useNow();
  const due = now ? dueLessons(progress, now).length : 0;
  const on = (i: Item) => path === i.href || (!!i.also && path.startsWith(i.also));
  const link = (i: Item) => (
    <li key={i.href}>
      <Link href={i.href} aria-current={on(i) ? "page" : undefined} className={cn("ps-focus flex min-h-11 items-center gap-3 rounded-lg px-3 text-[15px]", on(i) ? "bg-ps-primary/10 font-semibold text-ps-primary" : "text-ps-ink-2 hover:bg-ps-paper-2 hover:text-ps-ink")}>
        <i.icon className="size-[18px] shrink-0" aria-hidden="true" />
        {i.label}
        {i.href === "/academy/review" && due > 0 && <span className="ps-tnum ms-auto rounded-full bg-ps-primary px-2 text-[13px] font-semibold text-ps-primary-ink">{due}</span>}
      </Link>
    </li>
  );
  return (
    <div lang="ar" dir="rtl" className={`${arabicFont.variable} ps-surface flex min-h-dvh flex-1 flex-col lg:flex-row`} style={{ fontFamily: "var(--font-ar), system-ui, sans-serif" }}>
      <aside className="hidden w-60 shrink-0 border-e border-ps-rule bg-ps-card lg:block">
        <div className="sticky top-0 flex h-dvh flex-col gap-6 overflow-y-auto px-3 py-5">
          <Link href="/" className="ps-focus flex items-center gap-2.5 rounded-lg px-3 text-lg font-bold">
            <PaperbidGlyph size={26} />
            {SITE.nameAr}
          </Link>
          <nav aria-label="التعلّم">
            <ul className="grid gap-0.5">{MAIN.map(link)}</ul>
          </nav>
          <nav aria-labelledby="tools-h">
            <h2 id="tools-h" className="mb-1 px-3 text-[13px] text-ps-ink-2">
              أدوات
            </h2>
            <ul className="grid gap-0.5">{TOOLS.map(link)}</ul>
          </nav>
        </div>
      </aside>
      <header className="flex items-center justify-between border-b border-ps-rule bg-ps-card px-4 py-2 lg:hidden">
        <Link href="/" className="ps-focus flex min-h-11 items-center gap-2 rounded-lg font-bold">
          <PaperbidGlyph size={24} />
          {SITE.nameAr}
        </Link>
        <details className="relative">
          <summary className="ps-focus flex min-h-11 cursor-pointer list-none items-center rounded-lg px-3 text-[15px] hover:bg-ps-paper-2">أدوات</summary>
          <ul className="absolute end-0 top-full z-50 mt-1 grid w-52 gap-0.5 rounded-xl border border-ps-rule bg-ps-card p-2 shadow-ps">{[MAIN[3]!, ...TOOLS].map(link)}</ul>
        </details>
      </header>
      <main className={cn("mx-auto w-full min-w-0 flex-1 px-4 pb-28 pt-6 sm:px-8 lg:pb-16 lg:pt-10", wide ? "max-w-[76rem]" : "max-w-[60rem]")}>{children}</main>
      <nav aria-label="القائمة" className="fixed inset-x-0 bottom-0 z-40 border-t border-ps-rule bg-ps-card pb-[env(safe-area-inset-bottom)] lg:hidden">
        <ul className="grid grid-cols-5">
          {MAIN.filter((i) => i.href !== "/academy/cases").map((i) => (
            <li key={i.href}>
              <Link href={i.href} aria-current={on(i) ? "page" : undefined} className={cn("ps-focus relative flex min-h-14 flex-col items-center justify-center gap-1 text-[12px]", on(i) ? "font-semibold text-ps-primary" : "text-ps-ink-2")}>
                <i.icon className="size-5" aria-hidden="true" />
                {i.label}
                {i.href === "/academy/review" && due > 0 && <span className="ps-tnum absolute start-1/2 top-1 rounded-full bg-ps-primary px-1.5 text-[11px] font-semibold text-ps-primary-ink">{due}</span>}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}

export function Bar({ value, label }: { value: number; label: string }) {
  return (
    <div role="progressbar" aria-label={label} aria-valuenow={Math.round(value * 100)} aria-valuemin={0} aria-valuemax={100} className="h-2 overflow-hidden rounded-full bg-ps-paper-2">
      <div className="h-full rounded-full bg-ps-primary" style={{ width: `${Math.round(value * 100)}%` }} />
    </div>
  );
}
/** Arabic count forms: one, two, 3–10, 11+. */
export const count = (n: number, one: string, two: string, few: string, many: string) => (n === 1 ? one : n === 2 ? two : n >= 3 && n <= 10 ? `${n} ${few}` : `${n} ${many}`);
export const minutes = (n: number) => count(n, "دقيقة", "دقيقتان", "دقائق", "دقيقة");
