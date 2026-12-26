// Bid simulators: what the last 7 days could have looked like with another max. CPC (keyword or ad group, Manual CPC) or
// another target CPA or ROAS, all bids scaled, or another daily budget (campaign). https://support.google.com/google-ads/answer/2470105 (read 2026-12-26):
//   - estimates use the last 7 days, and need enough clicks;
//   - none while the campaign reached or nearly reached its daily budget, or has a running or just ended experiment;
//   - campaigns limited by budget get budget ideas instead of the campaign bid simulator;
//   - they open from the Max. CPC, Default max. CPC and Budget columns.
// How: the same auction the simulator serves with is evaluated at each bid, and the change is applied to the real last 7 days,
// so the row for the current bid is exactly what happened. Read-only: nothing here changes the workspace.
import { accountDate } from "../../core/clock.ts";
import { filterStats } from "../../core/stats.ts";
import { addDays, dayOfWeek } from "../../core/time.ts";
import type { SimState } from "../../core/types.ts";
import { hourlyDemandShare } from "../../market/conditions.ts";
import type { Device } from "../types.ts";
import { evalLadder } from "./auction.ts";
import { AUCTION, DEVICE_MIX } from "./constants.ts";
import { scheduleAt } from "./context.ts";
import { getPlan } from "./plan.ts";
import { unitBid } from "./serve.ts";
import { clamp, peekCampaignRt, r2 } from "./util.ts";

export type SimulatorScope = "KEYWORD" | "AD_GROUP" | "CAMPAIGN_TARGET" | "CAMPAIGN_BIDS" | "CAMPAIGN_BUDGET";
export interface BidPoint {
  /** Max. CPC, target CPA, target ROAS, bid multiplier (CAMPAIGN_BIDS; 1.25 = +25%) or daily budget. */
  bid: number;
  current: boolean;
  clicks: number;
  cost: number;
  impressions: number;
  topImpressions: number;
  /** null without conversion tracking or with too few conversions to say. */
  conversions: number | null;
  conversionValue: number | null;
  /** Daily budget this row needs beyond today's, when its cost would no longer fit. */
  extraBudget: number;
}
export type BidSimulation = { available: true; scope: SimulatorScope; from: string; to: string; points: BidPoint[] } | { available: false; reason: string };

/** SIM LIMITS: Google asks for "enough" clicks and conversions without saying how many. */
export const BID_SIMULATOR = { minClicks: 5, minConversions: 1, steps: [0.5, 0.65, 0.8, 1, 1.25, 1.5, 2, 3], budgetSteps: [0.5, 0.75, 1, 1.25, 1.5, 2, 3], nearBudget: 0.95, mostOfBudget: 0.7, experimentDays: 8 } as const;

const no = (reason: string): BidSimulation => ({ available: false, reason });

/** Did the campaign reach or nearly reach its own daily budget since `from`? */
function atBudget(state: SimState, campaignId: string, from: string): boolean {
  const c = state.google.campaigns[campaignId]!;
  const budget = state.google.budgets[c.budgetId];
  const amount = budget?.period === "DAILY" && !budget.explicitlyShared ? budget.amount : null;
  return !!peekCampaignRt(state, campaignId)?.hist.some((d) => d[0] >= from && ((d[6] > 0 && d[7] / d[6] > 0.02) || (amount && d[1] >= amount * BID_SIMULATOR.nearBudget)));
}

/** Which simulator the Budget column opens for a campaign, or null when there is none for it. */
export function campaignSimulator(state: SimState, campaignId: string): "CAMPAIGN_TARGET" | "CAMPAIGN_BIDS" | "CAMPAIGN_BUDGET" | null {
  const c = state.google.campaigns[campaignId];
  if (!c || c.type !== "SEARCH" || c.status === "REMOVED") return null;
  if (atBudget(state, campaignId, addDays(accountDate(state, c.customerId), -7))) return "CAMPAIGN_BUDGET";
  if (c.bidding.targetCpa || c.bidding.targetRoas) return "CAMPAIGN_TARGET";
  return c.bidding.type === "MANUAL_CPC" ? "CAMPAIGN_BIDS" : "CAMPAIGN_BUDGET";
}

export function simulateBids(state: SimState, scope: SimulatorScope, id: string): BidSimulation {
  const g = state.google;
  const criterion = scope === "KEYWORD" ? g.adGroupCriteria[id] : undefined;
  const group = scope === "AD_GROUP" ? g.adGroups[id] : criterion ? g.adGroups[criterion.adGroupId] : undefined;
  const campaign = g.campaigns[scope.startsWith("CAMPAIGN") ? id : (group?.campaignId ?? "")];
  if (!campaign || campaign.status === "REMOVED") return no("Not found.");
  if (campaign.type !== "SEARCH") return no("This simulator covers Search campaigns.");
  const today = accountDate(state, campaign.customerId);
  const cp = getPlan(state, campaign.customerId, today)?.campaigns.find((x) => x.id === campaign.id);
  const plan = getPlan(state, campaign.customerId, today);
  if (!cp || !plan) return no("The campaign isn't running, so there are no recent auctions to learn from.");
  const target = cp.strategy === "CONV" ? cp.bidding.targetCpa : cp.strategy === "VALUE" ? cp.bidding.targetRoas : null;
  if (scope === "CAMPAIGN_TARGET" && !target) return no("Available for campaigns with a target CPA or target ROAS.");
  if (scope === "CAMPAIGN_BUDGET" && cp.strategy === "IS") return no("Budget ideas aren't available with Target impression share.");
  if (["KEYWORD", "AD_GROUP", "CAMPAIGN_BIDS"].includes(scope) && cp.strategy !== "MANUAL") return no("Your bid strategy sets the bids. Bid simulators need Manual CPC.");
  const from = addDays(today, -7);
  const to = addDays(today, -1);

  const budget = g.budgets[campaign.budgetId];
  if (scope.startsWith("CAMPAIGN") && budget?.explicitlyShared) return no("The campaign uses a shared budget.");
  const live = peekCampaignRt(state, campaign.id);
  const amount = budget?.period === "DAILY" ? budget.amount : null;
  const bound = atBudget(state, campaign.id, from);
  if (scope === "CAMPAIGN_BUDGET") {
    if (!amount) return no("Budget ideas need an average daily budget.");
    // Without a target, automated bidding sizes its bids to the budget: spending most of it is enough to be held by it.
    const spends = !target && cp.strategy !== "MANUAL" && (live?.hist.filter((d) => d[0] >= from).reduce((x, d) => x + d[1], 0) ?? 0) >= amount * 7 * BID_SIMULATOR.mostOfBudget;
    if (!bound && !spends) return no("Your budget isn't limiting this campaign, so a higher one wouldn't bring more traffic.");
  } else if (bound) return no("The campaign reached or nearly reached its daily budget in the last 7 days. Look at the budget first.");
  const limit = addDays(today, -BID_SIMULATOR.experimentDays);
  if (Object.values(g.experiments).some((x) => (x.baseCampaignId === campaign.id || x.trialCampaignId === campaign.id) && x.startDate && x.startDate <= today && (!x.endDate || x.endDate >= limit) && !["REMOVED", "DRAFT"].includes(x.status))) return no("The campaign has an experiment that is running or ended in the last 8 days.");

  const rows = filterStats(state, { platform: "google", accountId: campaign.customerId, campaignId: campaign.id, from, to, totalsOnly: false } as Parameters<typeof filterStats>[1]).filter(
    (r) => !r.segment && r.date >= from && r.date <= to && r.campaignId === campaign.id && (scope === "KEYWORD" ? r.keys?.criterionId === id && r.keys?.grain === "keyword" : r.keys?.grain === "base" && (scope !== "AD_GROUP" || r.groupId === id)),
  );
  const sum = (m: string) => rows.reduce((a, r) => a + (r.metrics[m as keyof typeof r.metrics] ?? 0), 0);
  const real = { impressions: sum("impressions"), clicks: sum("clicks"), cost: sum("spend"), conversions: sum("conversions"), value: sum("conversion_value") };
  if (real.clicks < BID_SIMULATOR.minClicks) return no("Not enough clicks in the last 7 days. Check back when it has more traffic.");

  const units = cp.units.filter((u) => scope.startsWith("CAMPAIGN") || (scope === "KEYWORD" ? u.criterionId === id : u.groupId === id));
  const ownBid = (u: { criterionId: string }) => (scope === "AD_GROUP" ? (g.adGroupCriteria[u.criterionId]?.cpcBid ?? null) : null);
  const rt = live ? structuredClone(live) : null;
  if (!units.length || !rt) return no("Not enough recent auctions to estimate from.");

  const partners = cp.partners ? 1 + cp.channels.partnerScale * AUCTION.partners.volume * AUCTION.partners.ctr * AUCTION.partners.cpc : 1;
  const week = Array.from({ length: 7 }, (_, d) => addDays(from, d)).map((d) => dayOfWeek(d));
  const estimate = (bid: number, lambda = rt.lambda) => {
    const out = { impressions: 0, top: 0, clicks: 0, cost: 0, conversions: 0 };
    const targeted = scope !== "CAMPAIGN_TARGET" ? cp : { ...cp, bidding: { ...cp.bidding, ...(cp.strategy === "CONV" ? { targetCpa: bid } : { targetRoas: bid }) } };
    const bc = { cp: targeted, rt: { ...rt, lambda }, learning: false, limitedData: false, state, date: today };
    const maxCpc = (u: (typeof units)[number]) => (scope === "CAMPAIGN_BIDS" ? (u.maxCpc ?? 1) * bid : scope === "KEYWORD" || scope === "AD_GROUP" ? (ownBid(u) ?? bid) : u.maxCpc);
    for (const dow of week)
      for (let h = 0; h < 24; h++) {
        const sched = scheduleAt(cp.targeting, dow, h);
        const share = hourlyDemandShare(plan.brand, h) * sched.f;
        if (share <= 0) continue;
        for (const u of units)
          for (const d of ["MOBILE", "DESKTOP", "TABLET"] as Device[]) {
            const dv = cp.targeting.device[d];
            const vol = u.daily * share * dv.share;
            if (vol <= 0) continue;
            const b = unitBid(bc, { ...u, maxCpc: maxCpc(u) }, d, cp.strategy === "MANUAL" ? sched.mod : 1, dv.mod);
            const o = evalLadder(plan.field.ladders[u.tier]!, (b * u.q) / u.refBid);
            const impressions = vol * o.show * u.reach;
            const clicks = impressions * clamp(u.ctrTop * o.ctrF * DEVICE_MIX.ctr[d], 0, 0.65);
            out.impressions += impressions;
            out.top += vol * o.top * u.reach;
            out.clicks += clicks;
            out.cost += clicks * Math.min(b, Math.max(0.01, b * o.rho + 0.01)) * partners;
            out.conversions += clicks * u.cvr * DEVICE_MIX.cvr[d];
          }
      }
    return out;
  };

  const current = { KEYWORD: criterion?.cpcBid ?? group?.cpcBid, AD_GROUP: group?.cpcBid, CAMPAIGN_TARGET: target, CAMPAIGN_BIDS: 1, CAMPAIGN_BUDGET: amount }[scope] ?? 0;
  if (!(current > 0)) return no("Set a bid first.");
  const at = scope === "CAMPAIGN_BUDGET" ? budgetModel(estimate, cp.strategy === "MANUAL", !!target && cp.conv.biddable, real.cost, current, live!.hist.filter((d) => d[0] >= from)) : (bid: number) => estimate(bid);
  const base = at(current);
  if (!(base.clicks > 0)) return no("Not enough recent auctions to estimate from.");
  const conv = cp.conv.biddable && real.conversions >= BID_SIMULATOR.minConversions;
  const bids = [...new Set((scope === "CAMPAIGN_BUDGET" ? BID_SIMULATOR.budgetSteps : BID_SIMULATOR.steps).map((k) => Math.max(0.01, r2(current * k))))];
  const points = bids.map((bid): BidPoint => {
    const e = at(bid);
    const f = (k: keyof typeof base) => (base[k] > 0 ? e[k] / base[k] : 1);
    const cost = r2(real.cost * f("cost"));
    return {
      bid,
      current: bid === r2(current),
      clicks: Math.round(real.clicks * f("clicks")),
      cost,
      impressions: Math.round(real.impressions * f("impressions")),
      topImpressions: Math.round(real.impressions * f("impressions") * (e.impressions > 0 ? Math.min(1, e.top / e.impressions) : 0)),
      conversions: conv ? r2(real.conversions * f("conversions")) : null,
      conversionValue: conv ? r2(real.value * f("conversions")) : null,
      extraBudget: scope !== "CAMPAIGN_BUDGET" && amount && !budget?.explicitlyShared && cost / 7 > amount ? Math.ceil(cost / 7 - amount) : 0,
    };
  });
  return { available: true, scope, from, to, points };
}

type Estimate = { impressions: number; top: number; clicks: number; cost: number; conversions: number };

/**
 * What another daily budget buys. With manual bids the budget only decides how long ads keep showing, so results grow in
 * proportion until nothing is lost to budget. Automated strategies raise or lower their bids to use the budget, so the
 * bid level that spends it is searched for (a target caps that level at the target's own bids).
 */
function budgetModel(estimate: (bid: number, lambda?: number) => Estimate, manual: boolean, targeted: boolean, spent: number, budget: number, days: ReadonlyArray<ReadonlyArray<string | number>>): (amount: number) => Estimate {
  const eligible = days.reduce((a, d) => a + Number(d[6]), 0);
  const lost = eligible > 0 ? days.reduce((a, d) => a + Number(d[7]), 0) / eligible : 0;
  if (manual) {
    const full = estimate(1);
    const now = 1 - Math.min(0.95, lost);
    return (amount) => {
      const k = Math.min(1, (now * amount) / budget);
      return { impressions: full.impressions * k, top: full.top * k, clicks: full.clicks * k, cost: full.cost * k, conversions: full.conversions * k };
    };
  }
  const max = targeted ? 1 : 50;
  return (amount) => {
    const goal = (spent * amount) / budget;
    let lo = 0.01;
    let hi = max;
    for (let i = 0; i < 24; i++) {
      const mid = Math.sqrt(lo * hi);
      if (estimate(1, mid).cost > goal) hi = mid;
      else lo = mid;
    }
    return estimate(1, hi === max ? max : lo);
  };
}
