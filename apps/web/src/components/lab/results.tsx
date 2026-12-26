"use client";
// The numbers, in separate panels by where they come from. Nothing here adds a hypothesis to a result or fills a gap in
// one with the other.

import { useState } from "react";
import Link from "next/link";
import { Play, Rocket, Trash2 } from "lucide-react";
import { plans, query, type SimState } from "@paperbid/engine";
import { useSim } from "@/lib/sim/provider";
import { Button, Field, Input, Select, toast } from "@/components/ui";
import { LabPanel, usePlanRun, type Plan } from "./campaign-lab";
import { toNumber } from "@/lib/parse-number";
import { SCENARIO_LABEL } from "./inputs";

type N = plans.PlanNumbers;
type Sim = { meta: plans.PlatformResult; google: plans.PlatformResult };
const usd = (n: number | null | undefined) => (n === null || n === undefined ? "-" : `${n < 0 ? "-" : ""}$${Math.abs(n).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`);
const int = (n: number) => Math.round(n).toLocaleString("en-US");
const dec = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: 1 });
const HEAD = ["الإنفاق", "مرات الظهور", "النقرات", "المشتريات", "الإيراد", "تكلفة الشراء", "الربح بعد الإعلان"];
const cells = (r: N) => [usd(r.spend), int(r.impressions), int(r.clicks), dec(r.purchases), usd(r.revenue), usd(r.cpa), usd(r.profit)];

function NumbersTable({ first, rows }: { first: string; rows: Array<{ key: string; label: React.ReactNode; note?: string; values: string[] }> }) {
  return (
    <div className="overflow-x-auto">
      <table className="ps-tnum w-full min-w-[48rem] text-sm">
        <thead>
          <tr className="border-b border-ps-rule text-xs text-ps-ink-3">
            <th scope="col" className="py-2 pe-3 text-start font-medium">{first}</th>
            {HEAD.map((h) => (
              <th key={h} scope="col" className="px-2 py-2 text-start font-medium whitespace-nowrap">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-ps-rule">
          {rows.map((r) => (
            <tr key={r.key}>
              <th scope="row" className="py-2.5 pe-3 text-start font-medium">
                {r.label}
                {r.note && <span className="block text-xs font-normal text-ps-ink-3">{r.note}</span>}
              </th>
              {r.values.map((v, i) => (
                <td key={i} className="px-2 py-2.5 whitespace-nowrap">
                  <bdi dir="ltr">{v}</bdi>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function LabForecast({ plan, state }: { plan: Plan; state: SimState }) {
  const f = query<{ scenarios: Record<plans.PlanScenarioId, { meta: plans.PlatformForecast; google: plans.PlatformForecast }> }>(state, "plan.forecast", { planId: plan.id });
  return (
    <LabPanel id="lab-forecast" title="حساب مباشر من الفرضيات" kind="hypothesis">
      <p className="mb-3 max-w-[70ch] text-sm text-ps-ink-2">ضرب وقسمة على أرقام الجدول السابق فقط: لا مزاد ولا مرحلة تعلّم ولا عشوائية.</p>
      <NumbersTable
        first="السيناريو والمنصة"
        rows={plans.PLAN_SCENARIOS.flatMap((id) =>
          (["meta", "google"] as const).map((p) => {
            const r = f.scenarios[id][p];
            return { key: `${id}-${p}`, label: `${SCENARIO_LABEL[id]} · ${p === "meta" ? "Meta" : "Google"}`, note: r.limitedBy === "search_demand" ? "حجم البحث المفترض أقل من الميزانية" : undefined, values: cells(r) };
          }),
        )}
      />
    </LabPanel>
  );
}

const SEEDS = [73, 74, 75, 76, 77];
const pause = () => new Promise((r) => setTimeout(r, 0));

export function LabSimulation({ plan, state }: { plan: Plan; state: SimState }) {
  const [runs, setRuns] = useState<{ stamp: string; data: Record<string, Sim[]> } | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const stamp = JSON.stringify([plan.inputs, plan.scenarios, plan.assets.map((a) => a.id + a.role)]);
  const go = async () => {
    const data: Record<string, Sim[]> = {};
    let done = 0;
    setProgress(0);
    try {
      for (const id of plans.PLAN_SCENARIOS)
        for (const seed of SEEDS) {
          await pause(); // let the page paint between runs; each one plays the whole flight through the engine
          (data[id] ??= []).push(query<Sim>(state, "plan.simulate", { planId: plan.id, scenario: id, seed }));
          setProgress(++done);
        }
      setRuns({ stamp, data });
    } catch (e) {
      toast({ variant: "error", title: "تعذّر تشغيل المحاكاة", description: (e as Error).message });
    }
    setProgress(null);
  };
  const total = SEEDS.length * plans.PLAN_SCENARIOS.length;
  const range = (xs: number[], fmt: (n: number) => string) => {
    const [a, b] = [fmt(Math.min(...xs)), fmt(Math.max(...xs))];
    return a === b ? a : `${a} – ${b}`;
  };
  return (
    <LabPanel
      id="lab-simulation"
      title="تشغيل تجريبي بمحرك المحاكي"
      kind="simulated"
      aside={
        <Button size="sm" variant="primary" loading={progress !== null} icon={<Play className="size-4" aria-hidden="true" />} onClick={() => void go()}>
          {progress !== null ? `${progress} من ${total}` : "شغّل السيناريوهات"}
        </Button>
      }
    >
      <p className="mb-3 max-w-[70ch] text-sm text-ps-ink-2">
        يشغّل المحرك المدة كاملة {SEEDS.length} مرات لكل سيناريو في عوالم مؤقتة لا تُحفظ، ويعرض أدنى نتيجة وأعلاها. النتائج مبنية على فرضياتك ونموذج مبسّط للمزاد، وليست تنبؤاً بأداء حقيقي. قد ترفض مراجعة المحاكي إعلاناً سليماً أحياناً، فيبقى إنفاقه صفراً في ذلك التشغيل.
      </p>
      {runs && runs.stamp !== stamp && <p className="mb-3 text-sm font-medium text-ps-alert">تغيّرت الخطة بعد هذا التشغيل. شغّل السيناريوهات من جديد.</p>}
      {runs ? (
        <div data-testid="simulation-results">
          <NumbersTable
            first="السيناريو والمنصة"
            rows={plans.PLAN_SCENARIOS.flatMap((id) =>
              (["meta", "google"] as const).map((p) => {
                const rs = runs.data[id]!.map((r) => r[p]);
                const cpas = rs.flatMap((r) => (r.cpa === null ? [] : [r.cpa]));
                const unserved = rs.filter((r) => r.impressions === 0).length;
                return {
                  key: `${id}-${p}`,
                  label: `${SCENARIO_LABEL[id]} · ${p === "meta" ? "Meta" : "Google"}`,
                  note: [unserved ? `لم يُعرض الإعلان في ${unserved} من ${rs.length}` : "", cpas.length < rs.length ? `بلا مشتريات في ${rs.length - cpas.length} من ${rs.length}` : ""].filter(Boolean).join(" · ") || undefined,
                  values: [range(rs.map((r) => r.spend), usd), range(rs.map((r) => r.impressions), int), range(rs.map((r) => r.clicks), int), range(rs.map((r) => r.purchases), dec), range(rs.map((r) => r.revenue), usd), cpas.length ? range(cpas, usd) : "-", range(rs.map((r) => r.profit), usd)],
                };
              }),
            )}
          />
        </div>
      ) : (
        <p className="text-sm text-ps-ink-3">لم تُشغَّل بعد.</p>
      )}
    </LabPanel>
  );
}

export function LabLaunches({ plan, state }: { plan: Plan; state: SimState }) {
  const run = usePlanRun();
  const { advance } = useSim();
  const [scenario, setScenario] = useState<plans.PlanScenarioId>("base");
  const [busy, setBusy] = useState<"launch" | "advance" | null>(null);
  const r = query<{ simulated: Array<{ launch: plans.PlanLaunch; meta: plans.PlatformResult | null; google: plans.PlatformResult | null }> }>(state, "plan.results", { planId: plan.id });
  const launch = async () => {
    setBusy("launch");
    const l = await run<plans.PlanLaunch>("plan.launch", { planId: plan.id, scenario });
    setBusy(null);
    if (l) toast({ variant: "success", title: "أُنشئت الحملتان داخل المحاكي", description: `من ${l.startDate} إلى ${l.endDate}` });
  };
  return (
    <LabPanel
      id="lab-launches"
      title="الحملات داخل المحاكي"
      kind="simulated"
      aside={
        <div className="flex flex-wrap items-center gap-2">
          <Select aria-label="السيناريو" className="w-32" value={scenario} onChange={(e) => setScenario(e.target.value as plans.PlanScenarioId)} options={plans.PLAN_SCENARIOS.map((id) => ({ value: id, label: SCENARIO_LABEL[id] }))} />
          <Button size="sm" variant="primary" loading={busy === "launch"} icon={<Rocket className="size-4" aria-hidden="true" />} onClick={() => void launch()}>
            أنشئ الحملتين
          </Button>
        </div>
      }
    >
      <p className="mb-3 max-w-[70ch] text-sm text-ps-ink-2">تُنشأ حملة حقيقية البنية في كل منصة محاكاة، ويمكنك فتحها وتعديلها هناك. قدّم الساعة لترى الصرف يوماً بيوم.</p>
      {r.simulated.length === 0 && <p className="text-sm text-ps-ink-3">لم تُطلق هذه الخطة بعد.</p>}
      <div className="grid gap-6">
        {[...r.simulated].reverse().map(({ launch: l, meta, google }) => (
          <div key={l.id} data-testid="plan-launch">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold">
                {SCENARIO_LABEL[l.scenario]} · <bdi dir="ltr">{l.startDate} – {l.endDate}</bdi>
              </h3>
              <div className="flex flex-wrap items-center gap-3 text-sm">
                <Link className="ps-focus rounded text-ps-primary hover:underline" href={`/meta/adsmanager/manage/campaigns?act=${encodeURIComponent(l.metaAccountId)}`}>Ads Manager</Link>
                <Link className="ps-focus rounded text-ps-primary hover:underline" href={`/google/aw/campaigns?ocid=${encodeURIComponent(l.googleAccountId)}`}>Google Ads</Link>
                <Button size="xs" loading={busy === "advance"} onClick={async () => { setBusy("advance"); await advance(24); setBusy(null); }}>قدّم يوماً</Button>
              </div>
            </div>
            {l.usedPlaceholder && <p className="mb-2 text-sm text-ps-ink-2">استُخدمت صورة بديلة لأن الأصول المطلوبة لم تُرفع بالمقاسات المناسبة.</p>}
            <NumbersTable
              first="المنصة"
              rows={(["meta", "google"] as const).flatMap((p) => {
                const x = p === "meta" ? meta : google;
                return x ? [{ key: p, label: p === "meta" ? "Meta" : "Google", note: `${x.status} · الميزانية ${usd(x.budget)}`, values: cells(x) }] : [];
              })}
            />
          </div>
        ))}
      </div>
    </LabPanel>
  );
}

const EMPTY = { platform: "meta", from: "", to: "", spend: "", impressions: "", clicks: "", purchases: "", revenue: "", source: "" };

export function LabActuals({ plan, state }: { plan: Plan; state: SimState }) {
  const run = usePlanRun();
  const [f, setF] = useState(EMPTY);
  const r = query<{ actual: { meta: N | null; google: N | null } }>(state, "plan.results", { planId: plan.id }).actual;
  const field = (k: keyof typeof EMPTY, label: string, type = "text") => (
    <Field label={label}>{(p) => <Input {...p} type={type} inputMode={type === "text" && k !== "source" ? "decimal" : undefined} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} />}</Field>
  );
  const add = async () => {
    const n = (k: keyof typeof EMPTY) => toNumber(f[k]);
    if (await run("plan.recordActual", { planId: plan.id, actual: { platform: f.platform, from: f.from, to: f.to, spend: n("spend"), impressions: n("impressions"), clicks: n("clicks"), purchases: n("purchases"), revenue: n("revenue"), source: f.source } })) setF({ ...EMPTY, platform: f.platform });
  };
  return (
    <LabPanel id="lab-actuals" title="نتائج حقيقية تُدخلها أنت" kind="actual">
      <p className="mb-3 max-w-[70ch] text-sm text-ps-ink-2">إن شغّلت الحملة يوماً على المنصات الحقيقية، انسخ أرقامها هنا مع مصدرها. لا يقرأها المحاكي ولا يعدّل بها أي توقع.</p>
      {r.meta || r.google ? (
        <NumbersTable first="المنصة" rows={(["meta", "google"] as const).flatMap((p) => (r[p] ? [{ key: p, label: p === "meta" ? "Meta" : "Google", values: cells(r[p]) }] : []))} />
      ) : (
        <p className="text-sm text-ps-ink-3">لا توجد نتائج فعلية مسجلة.</p>
      )}
      {plan.actuals.length > 0 && (
        <ul className="mt-3 divide-y divide-ps-rule border-y border-ps-rule text-sm">
          {plan.actuals.map((a) => (
            <li key={a.id} className="flex items-center justify-between gap-3 py-2">
              <span>
                {a.platform === "meta" ? "Meta" : "Google"} · <bdi dir="ltr">{a.from} – {a.to}</bdi> · <bdi dir="ltr">{usd(a.spend)}</bdi> · <span dir="auto">{a.source}</span>
              </span>
              <Button size="xs" variant="ghost" aria-label="احذف الإدخال" icon={<Trash2 className="size-3.5" aria-hidden="true" />} onClick={() => void run("plan.removeActual", { planId: plan.id, actualId: a.id })} />
            </li>
          ))}
        </ul>
      )}
      <form className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5" onSubmit={(e) => { e.preventDefault(); void add(); }}>
        <Field label="المنصة">{(p) => <Select {...p} value={f.platform} onChange={(e) => setF({ ...f, platform: e.target.value })} options={[{ value: "meta", label: "Meta" }, { value: "google", label: "Google" }]} />}</Field>
        {field("from", "من", "date")}
        {field("to", "إلى", "date")}
        {field("spend", "الإنفاق ($)")}
        {field("impressions", "مرات الظهور")}
        {field("clicks", "النقرات")}
        {field("purchases", "المشتريات")}
        {field("revenue", "الإيراد ($)")}
        {field("source", "المصدر")}
        <div className="flex items-end">
          <Button type="submit" className="w-full">أضف نتيجة</Button>
        </div>
      </form>
    </LabPanel>
  );
}
