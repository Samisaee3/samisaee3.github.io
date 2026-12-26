"use client";
// /simulators: the door to the two simulators. Each has its own account, money and missions.
import Link from "next/link";
import { Check } from "lucide-react";
import { Button, ButtonLink } from "@/components/ui/button";
import { PLATFORM_HOME } from "@/components/shell/deep-link";
import { LESSONS } from "@/lib/academy/lessons";
import { useProgress } from "@/lib/learning/use-progress";
import { useSim } from "@/lib/sim/provider";
import { useOpenMission } from "./next-up";
import { LearnShell } from "./shell";

const usd = (n: number) => n.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
const SIMS = [
  { id: "google", title: "محاكي Google Ads", body: "حساب كامل: Search وPerformance Max وDemand Gen وVideo وDisplay وShopping وApp، مع التقارير والتجارب وKeyword Planner." },
  { id: "meta", title: "محاكي Meta Ads", body: "Ads Manager كامل: الأهداف الستة، والجماهير، وEvents Manager، والكتالوج، والنماذج، واختبارات A/B، ومراجعة الإعلان." },
] as const;

export function Simulators() {
  const { state } = useSim();
  const p = useProgress();
  const open = useOpenMission();
  const accounts = state ? Object.values(state.accounts) : [];
  return (
    <LearnShell wide>
      <h1 className="text-3xl font-bold">المحاكيات</h1>
      <p className="mt-3 max-w-[62ch] leading-loose text-ps-ink-2">
        كل محاكٍ يفتح وحده بحسابه وماله، والواجهة بالإنجليزية كما ستجدها في العمل.
        {accounts.length > 0 && state ? ` النشاط المفتوح: ${state.name}.` : ""}
      </p>
      {state && accounts.length === 0 && (
        <section className="mt-6 rounded-2xl bg-ps-primary p-6 text-ps-primary-ink">
          <h2 className="text-xl font-bold">اختر نشاطاً تتدرب عليه أولاً</h2>
          <p className="mt-1">ضغطة واحدة تفتح الحسابين بمال تجريبي.</p>
          <ButtonLink href="/start" size="lg" className="mt-4">
            اختر نشاطاً
          </ButtonLink>
        </section>
      )}
      <div className="mt-6 grid gap-5 lg:grid-cols-2">
        {SIMS.map((s) => {
          const acc = accounts.find((a) => a.platform === s.id);
          const campaigns = !state ? 0 : s.id === "google" ? Object.values(state.google.campaigns).filter((c) => c.status !== "REMOVED" && !c.isDraft).length : Object.values(state.meta.campaigns).filter((c) => !c.deletedAt && !c.archivedAt).length;
          const missions = LESSONS.filter((l) => l.track === s.id).sort((a, b) => a.unit - b.unit);
          const next = missions.find((m) => !p.missions[m.id]);
          return (
            <section key={s.id} aria-labelledby={`sim-${s.id}`} className="flex flex-col rounded-2xl border border-ps-rule bg-ps-card p-5 sm:p-6">
              <h2 id={`sim-${s.id}`} className="text-2xl font-bold">
                {s.title}
              </h2>
              <p className="mt-2 leading-loose text-ps-ink-2">{s.body}</p>
              {acc && (
                <dl className="ps-tnum mt-4 grid grid-cols-3 gap-3 border-y border-ps-rule py-4">
                  {[
                    ["الرصيد", usd(acc.balance)],
                    ["المصروف", usd(acc.amountSpent)],
                    ["الحملات", String(campaigns)],
                  ].map(([k, v]) => (
                    <div key={k}>
                      <dt className="text-sm text-ps-ink-2">{k}</dt>
                      <dd className="text-xl font-semibold">{v}</dd>
                    </div>
                  ))}
                </dl>
              )}
              <div className="mt-5 flex flex-wrap gap-3">
                {acc && (
                  <ButtonLink href={PLATFORM_HOME[s.id]} variant="primary" size="lg">
                    افتح المحاكي
                  </ButtonLink>
                )}
                {acc && next && (
                  <Button size="lg" onClick={() => open(next)}>
                    {next === missions[0] ? "ابدأ المهمة الأولى" : "أكمل المهام"}
                  </Button>
                )}
              </div>
              <h3 className="mb-2 mt-7 font-semibold">
                المهام: <span className="ps-tnum">{missions.filter((m) => p.missions[m.id]).length} من {missions.length}</span>
              </h3>
              <ol className="divide-y divide-ps-rule">
                {missions.map((m) => (
                  <li key={m.id}>
                    <button type="button" disabled={!acc} onClick={() => open(m)} className="ps-focus flex min-h-11 w-full items-center gap-3 rounded py-2 text-start enabled:hover:text-ps-primary disabled:text-ps-ink-2">
                      <span className="ps-tnum grid size-6 shrink-0 place-items-center text-sm text-ps-ink-2">{p.missions[m.id] ? <Check className="size-5 text-ps-money" aria-label="تمّت" /> : m.unit}</span>
                      {m.title}
                    </button>
                  </li>
                ))}
              </ol>
            </section>
          );
        })}
      </div>
      <section aria-labelledby="more" className="mt-8">
        <h2 id="more" className="text-xl font-semibold">
          أيضاً
        </h2>
        <ul className="mt-2 grid gap-1 leading-loose">
          <li>
            <Link className="ps-focus rounded underline" href="/start">
              نشاط جديد أو نشاطك أنت
            </Link>
          </li>
          <li>
            <Link className="ps-focus rounded underline" href="/learn">
              سيناريوهات عليها علامة: حسابات فيها مشكلة تصلحها خلال أيام (بالإنجليزية)
            </Link>
          </li>
          <li>
            <Link className="ps-focus rounded underline" href="/home">
              ملخص الحسابين معاً (بالإنجليزية)
            </Link>
          </li>
        </ul>
      </section>
    </LearnShell>
  );
}
