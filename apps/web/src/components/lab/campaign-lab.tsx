"use client";
// Campaign lab: one plan, both simulated platforms. The page is in Arabic (its users plan campaigns for Jordan); platform
// terms stay in English so they match the Ads Manager and Google Ads screens. Three kinds of numbers are kept in three
// separate sections: hypotheses you type, simulator output, and real results you enter yourself.

import { useState } from "react";
import { FlaskConical, Plus } from "lucide-react";
import { plans, type SimState } from "@paperbid/engine";
import { useSim } from "@/lib/sim/provider";
import { Badge, Button, EmptyState, Spinner, toast } from "@/components/ui";
import { BusinessNav } from "@/components/shell/home-dashboard";
import { LabAssets } from "./assets";
import { LabInputs, LabHypotheses } from "./inputs";
import { LabActuals, LabForecast, LabLaunches, LabSimulation } from "./results";

export type Plan = plans.CampaignPlan;

/** Dispatch a plan command; errors come back as a toast and `false`. */
export function usePlanRun() {
  const { dispatch } = useSim();
  return async <T,>(type: string, payload: unknown): Promise<T | false> => {
    const r = await dispatch<T>({ type, payload });
    if (r.ok) return (r.data ?? true) as T;
    toast({ variant: "error", title: "لم يُنفَّذ الأمر", description: r.error?.message });
    return false;
  };
}

export function CampaignLab() {
  const { state } = useSim();
  if (!state)
    return (
      <div className="ps-surface flex flex-1 items-center justify-center py-24">
        <Spinner label="Loading workspace" />
      </div>
    );
  return (
    <main className="ps-surface flex-1">
      <div className="mx-auto grid w-full max-w-[1240px] grid-cols-[minmax(0,1fr)] gap-6 px-4 pt-6 pb-16 sm:px-6 lg:grid-cols-[13rem_minmax(0,1fr)]">
        <BusinessNav active="/campaign-lab" />
        <div className="min-w-0" lang="ar" dir="rtl">
          <Lab state={state} />
        </div>
      </div>
    </main>
  );
}

function Lab({ state }: { state: SimState }) {
  const run = usePlanRun();
  const list = Object.values(state.plans ?? {});
  const [selected, setSelected] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const plan = list.find((p) => p.id === selected) ?? list.at(-1);
  const create = async () => {
    setBusy(true);
    const r = await run<{ id: string }>("plan.create", {});
    if (r) setSelected(r.id);
    setBusy(false);
  };
  return (
    <>
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="ps-display text-2xl">مختبر الحملة</h1>
          <p className="mt-1 max-w-[65ch] text-sm text-ps-ink-2">خطة واحدة تُشغَّل على Meta Ads وGoogle Ads داخل المحاكي بنقود وهمية. لا حسابات حقيقية ولا نشر ولا إنفاق.</p>
        </div>
        {list.length > 0 && (
          <Button size="sm" loading={busy} icon={<Plus className="size-4" aria-hidden="true" />} onClick={create}>
            خطة جديدة
          </Button>
        )}
      </header>
      {!plan ? (
        <EmptyState
          className="mt-6 bg-ps-card"
          title="ابدأ من خطة اختبار عامة"
          description="منتج وهمي في الأردن لمدة 14 يوماً بميزانية افتراضية 105 دولارات لكل منصة. كل المدخلات والفرضيات قابلة للتعديل."
          action={
            <Button variant="primary" loading={busy} icon={<FlaskConical className="size-4" aria-hidden="true" />} onClick={create}>
              أنشئ خطة اختبار
            </Button>
          }
        />
      ) : (
        <div className="mt-5 grid gap-5" key={plan.id}>
          {list.length > 1 && (
            <div className="flex flex-wrap gap-2" role="group" aria-label="الخطط">
              {list.map((p) => (
                <Button key={p.id} size="sm" variant={p.id === plan.id ? "primary" : "secondary"} aria-pressed={p.id === plan.id} onClick={() => setSelected(p.id)}>
                  {p.inputs.name}
                </Button>
              ))}
            </div>
          )}
          <LabInputs plan={plan} />
          <LabAssets plan={plan} state={state} />
          <LabHypotheses plan={plan} />
          <LabForecast plan={plan} state={state} />
          <LabSimulation plan={plan} state={state} />
          <LabLaunches plan={plan} state={state} />
          <LabActuals plan={plan} state={state} />
        </div>
      )}
    </>
  );
}

const KIND = { hypothesis: ["warn", "فرضية"], simulated: ["info", "ناتج محاكاة"], actual: ["money", "نتيجة فعلية"] } as const;

export function LabPanel({ id, title, kind, aside, children }: { id: string; title: string; kind?: keyof typeof KIND; aside?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id} className="scroll-mt-16 overflow-hidden rounded-lg border border-ps-rule bg-ps-card">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ps-rule px-4 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <h2 id={id} className="text-[15px] font-semibold">
            {title}
          </h2>
          {kind && <Badge tone={KIND[kind][0]}>{KIND[kind][1]}</Badge>}
        </div>
        {aside}
      </div>
      <div className="p-4">{children}</div>
    </section>
  );
}
