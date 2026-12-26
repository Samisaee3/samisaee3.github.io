// Channel prioritization and budget allocation (rolling out since 2026-10-15), at campaign level for Search and
// Performance Max. Rules: https://support.google.com/google-ads/answer/18385152
//   - Every channel is High by default. High channels spend first; Low ones get what is left when the budget is limited.
//   - A Low channel can have a daily allocation: a best-effort percentage of the average daily budget. 0% = no spend.
//   - Not for campaign total budgets. On Search, setting priorities replaces Display Expansion's own allocation.
// How much a Low channel loses in a limited campaign is this simulator's estimate; Google doesn't publish it.
import type { SimState } from "../../core/types.ts";
import type { GoogleCampaign } from "../types.ts";
import { AUCTION } from "./constants.ts";

/** Share of its usual volume a Low channel keeps while the budget runs out on High channels (sim model). */
const LOW_WHEN_LIMITED = 0.15;
const LIMITED_FROM = 0.05;

export interface ChannelLimits {
  /** Multiplies search partners' volume. */
  partnerScale: number;
  /** Multiplies the Display inventory the campaign can reach. */
  displayScale: number;
  /** Most the Display Network may spend in a day; null = no allocation. */
  displayCapDaily: number | null;
}
const OPEN: ChannelLimits = { partnerScale: 1, displayScale: 1, displayCapDaily: null };

export function channelLimits(state: SimState, c: GoogleCampaign): ChannelLimits {
  const p = c.channelPriorities;
  const budget = state.google.budgets[c.budgetId];
  if (!p || !budget || budget.period !== "DAILY") return OPEN;
  const limited = (c.serving.searchLostIsBudget ?? 0) > LIMITED_FROM;
  const low = limited ? LOW_WHEN_LIMITED : 1;
  // Partners add this share on top of Search spend, so an allocation only bites below it.
  const usual = AUCTION.partners.volume * AUCTION.partners.ctr * AUCTION.partners.cpc;
  const partnerCap = p.searchPartners.dailyAllocationPercent;
  const isLow = (x: { priority: string }) => x.priority === "LOW";
  return {
    partnerScale: isLow(p.searchPartners) ? Math.min(low, partnerCap === null ? 1 : (partnerCap / 100) * ((1 + usual) / usual)) : 1,
    displayScale: isLow(p.display) ? (p.display.dailyAllocationPercent === 0 ? 0 : low) : 1,
    displayCapDaily: isLow(p.display) && p.display.dailyAllocationPercent !== null ? ((budget.amount ?? 0) * p.display.dailyAllocationPercent) / 100 : null,
  };
}
