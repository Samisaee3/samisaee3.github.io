// Reads launched campaigns back through each platform's own reporting code, so a plan never shows different numbers from
// the simulated Ads Manager and Google Ads tables.
import { addDays, addHours, localDateOf, zonedStartOfDay, type ISODate } from "../core/time.ts";
import type { Metrics, SimState } from "../core/types.ts";
import { runInsights, insightsSchema } from "../meta/reporting/insights.ts";
import { selectRows, sumInto, visibleMetrics } from "../google/reporting/metrics.ts";
import { campaignPrimaryStatus } from "../google/model.ts";
import { computeDeliveryStatus } from "../meta/model.ts";
import { truthView } from "../scenarios/metrics.ts";
import { blankWorld, worldAdvance } from "../scenarios/runtime.ts";
import { toNumbers, type PlanNumbers } from "./forecast.ts";
import { launchPlan, PLAN_TIMEZONE } from "./launch.ts";
import type { CampaignPlan, PlanLaunch, PlanScenarioId } from "./types.ts";

export interface PlatformResult extends PlanNumbers {
  budget: number;
  daily: Array<{ date: ISODate; spend: number; clicks: number }>;
  /** Delivery status in the platform's own words. */
  status: string;
}

export function launchResults(state: SimState, plan: CampaignPlan, l: PlanLaunch): { meta: PlatformResult | null; google: PlatformResult | null } {
  const margin = plan.inputs.grossMargin;
  const range = { since: l.startDate, until: l.endDate };
  let meta: PlatformResult | null = null;
  const mc = state.meta.campaigns[l.metaCampaignId];
  if (mc && state.accounts[l.metaAccountId]) {
    const fields = ["spend", "impressions", "link_clicks", "purchases", "purchase_value"];
    const read = (timeIncrement: 1 | "all_days") => runInsights(state, insightsSchema.parse({ accountId: l.metaAccountId, level: "campaign", ids: [mc.id], timeRange: range, timeIncrement, fields, includeDeleted: true }));
    const num = (v: Record<string, unknown>, k: string) => (typeof v[k] === "number" ? (v[k] as number) : 0);
    const t = read("all_days").summary.values as Record<string, unknown>;
    const budget = Object.values(state.meta.adSets).filter((s) => s.campaignId === mc.id).reduce((n, s) => n + (s.budget?.amount ?? 0), mc.budget?.amount ?? 0);
    meta = {
      ...toNumbers({ spend: num(t, "spend"), impressions: num(t, "impressions"), clicks: num(t, "link_clicks"), purchases: num(t, "purchases"), revenue: num(t, "purchase_value") }, margin),
      budget,
      daily: read(1).rows.map((r) => ({ date: r.dateStart, spend: num(r.values, "spend"), clicks: num(r.values, "link_clicks") })),
      status: computeDeliveryStatus(state, "campaign", mc.id)?.label ?? "",
    };
  }
  let google: PlatformResult | null = null;
  const gc = state.google.campaigns[l.googleCampaignId];
  if (gc && state.accounts[l.googleAccountId]) {
    const rows = selectRows(state, { accountId: l.googleAccountId, from: l.startDate, to: l.endDate, grain: "base", campaignIds: new Set([gc.id]) });
    const m: Metrics = {};
    const days = new Map<ISODate, { spend: number; clicks: number }>();
    for (const r of rows) {
      const v = visibleMetrics(state, r);
      sumInto(m, v);
      const d = days.get(r.date) ?? { spend: 0, clicks: 0 };
      d.spend += v.spend ?? 0;
      d.clicks += v.clicks ?? 0;
      days.set(r.date, d);
    }
    google = {
      ...toNumbers({ spend: m.spend ?? 0, impressions: m.impressions ?? 0, clicks: m.clicks ?? 0, purchases: m.conversions ?? 0, revenue: m.conversion_value ?? 0 }, margin),
      budget: state.google.budgets[gc.budgetId]?.totalAmount ?? 0,
      daily: [...days].sort(([a], [b]) => (a < b ? -1 : 1)).map(([date, d]) => ({ date, spend: Math.round(d.spend * 100) / 100, clicks: d.clicks })),
      status: campaignPrimaryStatus(state, gc.id).label,
    };
  }
  return { meta, google };
}

/** Days after the flight that late conversions still count in a dry run. */
export const LAG_DAYS = 7;

/** Run a plan in a throwaway world: same engine, same clock, nothing saved to the workspace. Deterministic for (plan, scenario, seed). */
export function simulatePlan(state: SimState, plan: CampaignPlan, scenario: PlanScenarioId, seed: number): { launch: PlanLaunch; meta: PlatformResult; google: PlatformResult } {
  const world = blankWorld({ id: "plan_dry_run", name: "Plan dry run", seed, start: state.now, settings: { chaosLevel: 0, reportingDelay: false, coaching: false } });
  const start = plan.inputs.startDate;
  const today = localDateOf(world.now, PLAN_TIMEZONE);
  // A flight in the future starts from the evening before; no need to simulate the empty days.
  if (start && start > addDays(today, 1)) world.now = world.startedAt = addHours(zonedStartOfDay(start, PLAN_TIMEZONE), -12);
  const launch = launchPlan(world, plan, scenario, "dry-run");
  const end = addHours(zonedStartOfDay(addDays(launch.endDate, 1), PLAN_TIMEZONE), LAG_DAYS * 24);
  worldAdvance(world, Math.round((Date.parse(end) - Date.parse(world.now)) / 3_600_000));
  const r = launchResults(truthView(world), plan, launch);
  return { launch, meta: r.meta!, google: r.google! };
}
