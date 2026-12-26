"use client";
// The landing page's live table: a new campaign on $20 a day of practice money, run by the engine's sample model.
import { useState } from "react";
import { Button } from "@/components/ui/button";

export interface SampleDay {
  day: number;
  spend: number;
  conversions: number;
  learning: boolean;
}
const FIRST = 3;
const sold = (n: number) => (n === 0 ? "لا مبيعات" : n === 1 ? "بيعة واحدة" : n === 2 ? "بيعتان" : n <= 10 ? `${n} مبيعات` : `${n} بيعة`);
const usd = (n: number) => n.toLocaleString("en-US", { style: "currency", currency: "USD" });

export function Demonstration({ days }: { days: SampleDay[] }) {
  const [shown, setShown] = useState(FIRST);
  const rows = days.slice(0, shown);
  const spend = rows.reduce((a, d) => a + d.spend, 0);
  const sales = rows.reduce((a, d) => a + d.conversions, 0);
  const done = shown >= days.length;
  const out = days.find((d) => !d.learning)?.day;
  return (
    <div className="rounded-xl border border-ps-rule bg-ps-card p-4 shadow-ps sm:p-6">
      <dl className="grid grid-cols-3 gap-3 border-b border-ps-rule pb-4" aria-live="polite">
        {[
          ["صُرف تجريبياً", usd(spend)],
          ["المبيعات", String(sales)],
          ["تكلفة البيعة", sales ? usd(spend / sales) : "لا يوجد بعد"],
        ].map(([k, v]) => (
          <div key={k}>
            <dt className="text-sm text-ps-ink-2">{k}</dt>
            <dd className="ps-tnum mt-1 text-xl font-semibold sm:text-2xl">{v}</dd>
          </div>
        ))}
      </dl>
      <p className="pt-3 text-sm text-ps-ink-2">أرقام يولّدها المحاكي للتدريب، وليست من السوق الأردني ولا توقعاً لنتائجك.</p>
      <ol className="ps-tnum mt-2 h-72 overflow-y-auto" tabIndex={0} aria-label="نتائج الأيام">
        {[...rows].reverse().map((d) => (
          <li key={d.day} className="grid grid-cols-[4.5rem_5rem_1fr] items-baseline gap-3 border-b border-ps-rule py-2.5 text-[15px]">
            <span className="text-ps-ink-2">اليوم {d.day}</span>
            <span>{usd(d.spend)}</span>
            <span>
              {sold(d.conversions)}
              <span className="ms-3 text-sm text-ps-ink-2">{d.day === out ? "انتهت مرحلة التعلم" : d.learning ? "مرحلة التعلم" : ""}</span>
            </span>
          </li>
        ))}
      </ol>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <Button onClick={() => setShown((n) => (done ? FIRST : Math.min(days.length, n + 1)))}>{done ? "أعد من البداية" : "شغّل يوماً آخر"}</Button>
        {!done && (
          <Button variant="ghost" onClick={() => setShown((n) => Math.min(days.length, n + 7))}>
            أسبوع كامل
          </Button>
        )}
      </div>
    </div>
  );
}
