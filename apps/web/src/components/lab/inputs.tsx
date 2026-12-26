"use client";
// Plan inputs and scenario hypotheses. Forms keep a local draft; "حفظ" sends one plan.update.

import { useState } from "react";
import { plans } from "@paperbid/engine";
import { Button, Field, Input, Select, Textarea, toast } from "@/components/ui";
import { toNumber } from "@/lib/parse-number";
import { LabPanel, usePlanRun, type Plan } from "./campaign-lab";

const lines = (s: string) => s.split("\n").map((x) => x.trim()).filter(Boolean);
const num = (n: number) => String(Math.round(n * 1e6) / 1e6);

function toForm(p: Plan) {
  const i = p.inputs;
  return {
    name: i.name, code: i.code, brandName: i.brandName, productName: i.productName, productDescription: i.productDescription, website: i.website,
    orderValue: num(i.orderValue), margin: num(i.grossMargin * 100), startDate: i.startDate ?? "", days: String(i.days), metaBudget: num(i.budgets.meta), googleBudget: num(i.budgets.google),
    locations: i.locations as string[], objective: i.meta.objective, primaryTexts: i.meta.primaryTexts.join("\n"), metaHeadlines: i.meta.headlines.join("\n"), metaDescriptions: i.meta.descriptions.join("\n"),
    cta: i.meta.callToAction, ageMin: String(i.meta.ageMin), ageMax: String(i.meta.ageMax), googleType: i.google.type, googleHeadlines: i.google.headlines.join("\n"), googleDescriptions: i.google.descriptions.join("\n"),
    keywords: i.google.keywords.map((k) => `${k.text} | ${num(k.share * 100)}`).join("\n"),
  };
}

export function LabInputs({ plan }: { plan: Plan }) {
  const run = usePlanRun();
  const [f, setF] = useState(() => toForm(plan));
  const [busy, setBusy] = useState(false);
  const saved = JSON.stringify(toForm(plan));
  const dirty = JSON.stringify(f) !== saved;
  const set = (k: keyof typeof f, v: string | string[]) => setF((x) => ({ ...x, [k]: v }) as typeof f);
  const text = (k: keyof typeof f, label: string, opts: { hint?: string; type?: string; inputMode?: "decimal" | "numeric"; ltr?: boolean } = {}) => (
    <Field label={label} hint={opts.hint}>
      {(p) => <Input {...p} type={opts.type ?? "text"} inputMode={opts.inputMode} dir={opts.ltr ? "ltr" : undefined} value={f[k] as string} onChange={(e) => set(k, e.target.value)} />}
    </Field>
  );
  const area = (k: keyof typeof f, label: string, max: number, hint: string) => {
    const over = lines(f[k] as string).filter((l) => (k === "keywords" ? l.split("|")[0]!.trim() : l).length > max);
    return (
      <Field label={label} hint={hint} error={over.length ? `أطول من ${max} حرفاً: ${over[0]}` : null}>
        {(p) => <Textarea {...p} rows={4} value={f[k] as string} onChange={(e) => set(k, e.target.value)} />}
      </Field>
    );
  };
  const save = async () => {
    setBusy(true);
    const keywords = lines(f.keywords).map((l) => {
      const [t, s] = l.split("|");
      return { text: t!.trim(), share: toNumber(s ?? "10") / 100 };
    });
    const ok = await run<{ inputs: Plan["inputs"] }>("plan.update", {
      planId: plan.id,
      inputs: {
        name: f.name, code: f.code, brandName: f.brandName, productName: f.productName, productDescription: f.productDescription, website: f.website,
        orderValue: toNumber(f.orderValue), grossMargin: toNumber(f.margin) / 100, startDate: f.startDate || null, days: toNumber(f.days),
        budgets: { meta: toNumber(f.metaBudget), google: toNumber(f.googleBudget) },
        locations: f.locations,
        meta: { objective: f.objective, primaryTexts: lines(f.primaryTexts), headlines: lines(f.metaHeadlines), descriptions: lines(f.metaDescriptions), callToAction: f.cta, ageMin: toNumber(f.ageMin), ageMax: toNumber(f.ageMax) },
        google: { type: f.googleType, headlines: lines(f.googleHeadlines), descriptions: lines(f.googleDescriptions), keywords },
      },
    });
    setBusy(false);
    if (!ok) return;
    // Show what was stored ("٨٤" is saved as 84), so the form stops saying it has unsaved changes.
    setF(toForm({ ...plan, inputs: ok.inputs }));
    toast({ variant: "success", title: "حُفظت مدخلات الخطة" });
  };
  const toggle = (key: string) => {
    // "All of Jordan" already covers every place in it, so the two choices replace each other.
    const next = key === "JO" ? ["JO"] : f.locations.includes(key) ? f.locations.filter((x) => x !== key) : [...f.locations.filter((x) => x !== "JO"), key];
    set("locations", next.length ? next : ["JO"]);
  };
  const group = (type: string, label: string) => (
    <fieldset>
      <legend className="mb-1.5 text-sm text-ps-ink-2">{label}</legend>
      <div className="flex flex-wrap gap-1.5">
        {plans.PLAN_LOCATIONS.filter((p) => p.type === type).map((p) => (
          <label key={p.metaKey} className="ps-focus inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-md border border-ps-rule-strong px-2.5 text-sm has-checked:border-ps-primary has-checked:bg-ps-paper-2 has-checked:font-semibold">
            <input type="checkbox" checked={f.locations.includes(p.metaKey!)} onChange={() => toggle(p.metaKey!)} />
            {p.nameAr}
          </label>
        ))}
      </div>
    </fieldset>
  );
  return (
    <LabPanel
      id="lab-inputs"
      title="مدخلات الحملة"
      aside={
        <div className="flex items-center gap-3">
          {dirty && <span className="text-sm text-ps-ink-2">تغييرات غير محفوظة</span>}
          <Button size="sm" variant="primary" loading={busy} disabled={!dirty} onClick={save}>
            حفظ المدخلات
          </Button>
        </div>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {text("name", "اسم الحملة")}
        {text("code", "رقم الحملة")}
        {text("brandName", "اسم النشاط", { hint: "25 حرفاً كحد أقصى في Google" })}
        {text("productName", "المنتج")}
        {text("productDescription", "وصف المنتج")}
        {text("website", "رابط الموقع", { ltr: true })}
        {text("metaBudget", "ميزانية Meta مدى الحياة ($)", { inputMode: "decimal", hint: "Lifetime budget" })}
        {text("googleBudget", "ميزانية Google الإجمالية ($)", { inputMode: "decimal", hint: "Campaign total budget" })}
        {text("days", "المدة بالأيام", { inputMode: "numeric", hint: "من 3 إلى 90" })}
        {text("startDate", "تاريخ البدء بتوقيت عمّان", { type: "date", hint: "فارغ = اليوم التالي للإطلاق" })}
        {text("orderValue", "قيمة الطلب ($) - فرضية", { inputMode: "decimal" })}
        {text("margin", "هامش الربح (%) - فرضية", { inputMode: "decimal" })}
      </div>
      <div className="mt-5 grid gap-3">
        <h3 className="text-sm font-semibold">الموقع الجغرافي على المنصتين</h3>
        {group("Country", "البلد")}
        {group("Governorate", "المحافظات")}
        {group("City", "المدن")}
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <div className="grid content-start gap-4">
          <h3 className="text-sm font-semibold">Meta Ads</h3>
          <Field label="الهدف (Objective)" hint="7.5 دولار يومياً لا تكفي عادةً لنحو 50 عملية شراء أسبوعياً تحتاجها مرحلة التعلّم، لذلك يبدأ المثال بالزيارات.">
            {(p) => <Select {...p} value={f.objective} onChange={(e) => set("objective", e.target.value)} options={[{ value: "OUTCOME_TRAFFIC", label: "Traffic - زيارات" }, { value: "OUTCOME_SALES", label: "Sales - مبيعات" }]} />}
          </Field>
          {area("primaryTexts", "النص الأساسي", 2200, "نص في كل سطر، حتى 5")}
          {area("metaHeadlines", "العناوين", 255, "عنوان في كل سطر، حتى 5")}
          {area("metaDescriptions", "الوصف", 255, "اختياري")}
          <div className="grid grid-cols-3 gap-3">
            {text("ageMin", "العمر من", { inputMode: "numeric" })}
            {text("ageMax", "إلى", { inputMode: "numeric" })}
            <Field label="الزر">
              {(p) => <Select {...p} value={f.cta} onChange={(e) => set("cta", e.target.value)} options={["SHOP_NOW", "LEARN_MORE", "ORDER_NOW", "GET_OFFER"].map((v) => ({ value: v, label: v.replace("_", " ").toLowerCase().replace(/^./, (c) => c.toUpperCase()) }))} />}
            </Field>
          </div>
        </div>
        <div className="grid content-start gap-4">
          <h3 className="text-sm font-semibold">Google Ads</h3>
          <Field label="نوع الحملة" hint="Search يعتمد على حجم البحث. Demand Gen يعرض الصور في YouTube وDiscover وGmail.">
            {(p) => <Select {...p} value={f.googleType} onChange={(e) => set("googleType", e.target.value)} options={[{ value: "SEARCH", label: "Search" }, { value: "DEMAND_GEN", label: "Demand Gen" }]} />}
          </Field>
          {area("googleHeadlines", "العناوين", 30, "من 3 إلى 15 عنواناً، 30 حرفاً لكل عنوان")}
          {area("googleDescriptions", "الأوصاف", 90, "من 2 إلى 4، 90 حرفاً لكل وصف")}
          {f.googleType === "SEARCH" && area("keywords", "الكلمات المفتاحية (مطابقة تامة)", 80, "كلمة | حصتها % من حجم البحث المفترض")}
        </div>
      </div>
    </LabPanel>
  );
}

type Sc = plans.ScenarioAssumptions;
interface Row {
  label: string;
  get(s: Sc): number;
  patch(v: number): object;
  pct?: boolean;
}
const rowsFor = (type: "SEARCH" | "DEMAND_GEN"): Array<{ group: string; rows: Row[] }> => [
  {
    group: "Meta Ads",
    rows: [
      { label: "CPM ($)", get: (s) => s.meta.cpm, patch: (cpm) => ({ meta: { cpm } }) },
      { label: "نسبة النقر على الرابط (%)", get: (s) => s.meta.ctr, patch: (ctr) => ({ meta: { ctr } }), pct: true },
      { label: "معدل التحويل (%)", get: (s) => s.meta.cvr, patch: (cvr) => ({ meta: { cvr } }), pct: true },
    ],
  },
  type === "SEARCH"
    ? {
        group: "Google Search",
        rows: [
          { label: "عمليات البحث شهرياً في الأردن", get: (s) => s.googleSearch.monthlySearches, patch: (monthlySearches) => ({ googleSearch: { monthlySearches } }) },
          { label: "حصة الظهور في التوقع (%)", get: (s) => s.googleSearch.impressionShare, patch: (impressionShare) => ({ googleSearch: { impressionShare } }), pct: true },
          { label: "تكلفة النقرة CPC ($)", get: (s) => s.googleSearch.cpc, patch: (cpc) => ({ googleSearch: { cpc } }) },
          { label: "نسبة النقر (%)", get: (s) => s.googleSearch.ctr, patch: (ctr) => ({ googleSearch: { ctr } }), pct: true },
          { label: "معدل التحويل (%)", get: (s) => s.googleSearch.cvr, patch: (cvr) => ({ googleSearch: { cvr } }), pct: true },
        ],
      }
    : {
        group: "Google Demand Gen",
        rows: [
          { label: "CPM ($)", get: (s) => s.googleDemandGen.cpm, patch: (cpm) => ({ googleDemandGen: { cpm } }) },
          { label: "نسبة النقر (%)", get: (s) => s.googleDemandGen.ctr, patch: (ctr) => ({ googleDemandGen: { ctr } }), pct: true },
          { label: "معدل التحويل (%)", get: (s) => s.googleDemandGen.cvr, patch: (cvr) => ({ googleDemandGen: { cvr } }), pct: true },
        ],
      },
];
export const SCENARIO_LABEL: Record<plans.PlanScenarioId, string> = { conservative: "متحفظ", base: "أساسي", optimistic: "متفائل" };

export function LabHypotheses({ plan }: { plan: Plan }) {
  const run = usePlanRun();
  const commit = async (id: plans.PlanScenarioId, row: Row, el: HTMLInputElement) => {
    const v = toNumber(el.value) / (row.pct ? 100 : 1);
    if (v === row.get(plan.scenarios[id])) return;
    if (!(await run("plan.update", { planId: plan.id, scenarios: { [id]: row.patch(v) } }))) el.value = num(row.get(plan.scenarios[id]) * (row.pct ? 100 : 1));
  };
  return (
    <LabPanel id="lab-hypotheses" title="السيناريوهات" kind="hypothesis">
      <p className="mb-3 max-w-[70ch] text-sm text-ps-ink-2">أرقام أولية كتبناها للتجربة، ليست بيانات سوق ولا تقديرات من Google أو Meta. استبدلها بما تعرفه، ويُحفظ كل رقم عند الخروج من خانته.</p>
      <div className="overflow-x-auto">
        <table className="ps-tnum w-full min-w-[34rem] text-sm">
          <thead>
            <tr className="border-b border-ps-rule text-start text-xs text-ps-ink-3">
              <th scope="col" className="py-2 text-start font-medium">الفرضية</th>
              {plans.PLAN_SCENARIOS.map((id) => (
                <th key={id} scope="col" className="w-32 px-2 py-2 text-start font-medium">
                  {SCENARIO_LABEL[id]}
                </th>
              ))}
            </tr>
          </thead>
          {rowsFor(plan.inputs.google.type).map((g) => (
            <tbody key={g.group}>
              <tr>
                <th scope="rowgroup" colSpan={4} className="pt-4 pb-1 text-start font-semibold">
                  {g.group}
                </th>
              </tr>
              {g.rows.map((r) => (
                <tr key={r.label}>
                  <th scope="row" className="py-1 text-start font-normal text-ps-ink-2">
                    {r.label}
                  </th>
                  {plans.PLAN_SCENARIOS.map((id) => {
                    const shown = num(r.get(plan.scenarios[id]) * (r.pct ? 100 : 1));
                    return (
                      <td key={id} className="px-2 py-1">
                        <Input key={shown} defaultValue={shown} inputMode="decimal" aria-label={`${g.group}: ${r.label} - ${SCENARIO_LABEL[id]}`} onBlur={(e) => void commit(id, r, e.currentTarget)} onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()} />
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          ))}
        </table>
      </div>
    </LabPanel>
  );
}
