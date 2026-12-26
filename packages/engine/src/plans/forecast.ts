// Plain arithmetic on the user's hypotheses. No engine, no randomness: anyone can redo it on paper.
import type { CampaignPlan, PlanScenarioId } from "./types.ts";

export interface PlanNumbers {
  spend: number;
  impressions: number;
  clicks: number;
  purchases: number;
  revenue: number;
  /** Revenue x margin - spend. */
  profit: number;
  cpa: number | null;
  roas: number | null;
}
export interface PlatformForecast extends PlanNumbers {
  /** What stops spend: the budget, or too few searches in the hypothesis. */
  limitedBy: "budget" | "search_demand";
}

const r2 = (n: number) => Math.round(n * 100) / 100;

export function toNumbers(m: { spend: number; impressions: number; clicks: number; purchases: number; revenue: number }, margin: number): PlanNumbers {
  return {
    spend: r2(m.spend),
    impressions: Math.round(m.impressions),
    clicks: Math.round(m.clicks),
    purchases: r2(m.purchases),
    revenue: r2(m.revenue),
    profit: r2(m.revenue * margin - m.spend),
    cpa: m.purchases > 0 ? r2(m.spend / m.purchases) : null,
    roas: m.spend > 0 ? r2(m.revenue / m.spend) : null,
  };
}

export function forecastScenario(plan: CampaignPlan, id: PlanScenarioId): { meta: PlatformForecast; google: PlatformForecast } {
  const { inputs } = plan;
  const a = plan.scenarios[id];
  const fromCpm = (budget: number, x: { cpm: number; ctr: number; cvr: number }): PlatformForecast => {
    const impressions = (budget / x.cpm) * 1000;
    const clicks = impressions * x.ctr;
    const purchases = clicks * x.cvr;
    return { ...toNumbers({ spend: budget, impressions, clicks, purchases, revenue: purchases * inputs.orderValue }, inputs.grossMargin), limitedBy: "budget" };
  };
  const meta = fromCpm(inputs.budgets.meta, a.meta);
  if (inputs.google.type === "DEMAND_GEN") return { meta, google: fromCpm(inputs.budgets.google, a.googleDemandGen) };
  const s = a.googleSearch;
  const demandClicks = s.monthlySearches * (inputs.days / 30.4) * s.impressionShare * s.ctr;
  const budgetClicks = inputs.budgets.google / s.cpc;
  const clicks = Math.min(demandClicks, budgetClicks);
  const purchases = clicks * s.cvr;
  return {
    meta,
    google: { ...toNumbers({ spend: clicks * s.cpc, impressions: clicks / s.ctr, clicks, purchases, revenue: purchases * inputs.orderValue }, inputs.grossMargin), limitedBy: demandClicks < budgetClicks ? "search_demand" : "budget" },
  };
}
