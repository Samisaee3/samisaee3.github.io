// Competitors that learn, for brands on the Jordan calendar. Everywhere else competitors keep their fixed strength.
//
// Each named competitor picks one of a few bid levels a day and learns from what that day earned it, with Exp3 (the
// adversarial-bandit rule: P. Auer et al., 2002). Modelling advertisers this way, without assuming they know the auction,
// follows M. Chen, S. Nabi, M. Siniscalchi, "Advancing Ad Auction Realism", https://arxiv.org/abs/2307.11732.
// So the market answers what you do: spend enough to win a real share, and rivals for whom clicks are still worth it learn to
// bid higher, while a weak one learns to back off. Written from the published rule; no code was copied.
//
// SIM MODEL: the levels, the value of a win and the size of the effect are assumptions for practice, not Jordan data.
import type { Rng } from "../core/rng.ts";
import type { Brand, BrandMarketState, RivalState } from "./types.ts";

/** Bid levels a competitor can choose, against its usual strength (1). */
export const RIVAL_LEVELS = [0.7, 0.85, 1, 1.2, 1.4] as const;
/** Exploration rate: how often a competitor tries a level at random. */
export const RIVAL_GAMMA = 0.15;
const PLATFORMS = ["meta", "google"] as const;
type P = (typeof PLATFORMS)[number];

const r3 = (n: number) => Math.round(n * 1000) / 1000;
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

export const learnsInMarket = (brand: Brand): boolean => brand.seasonality?.calendar === "JO";

/** Chance of each level under Exp3, from the log weights. */
export function rivalOdds(weights: readonly number[]): number[] {
  const top = Math.max(...weights);
  const e = weights.map((w) => Math.exp(w - top));
  const sum = e.reduce((a, x) => a + x, 0);
  return e.map((x) => (1 - RIVAL_GAMMA) * (x / sum) + RIVAL_GAMMA / weights.length);
}

/** Today's bid level of a competitor on a platform (1 = its usual strength). */
export const rivalLevel = (market: BrandMarketState | undefined, competitorId: string, platform: P): number => market?.rivals?.[competitorId]?.[platform].level ?? 1;

/** Meta prices follow the whole field: the strength-weighted average level, damped because most of Meta's auction is other trades. */
export function metaRivalCost(brand: Brand, market: BrandMarketState | undefined): number {
  if (!market?.rivals) return 1;
  const cs = (brand.competitors ?? []).filter((c) => c.monthlyBudget.meta > 0);
  const strength = cs.reduce((a, c) => a + c.aggressiveness * c.overlap, 0);
  if (!strength) return 1;
  const level = cs.reduce((a, c) => a + c.aggressiveness * c.overlap * rivalLevel(market, c.id, "meta"), 0) / strength;
  return clamp(Math.pow(level, 0.5), 0.85, 1.2);
}

/**
 * One day of learning. `yourSpend` is what the player spent yesterday per platform: it takes auctions away from competitors
 * in proportion to their own daily budgets.
 */
export function stepRivals(brand: Brand, market: BrandMarketState, rng: Rng, yourSpend: Record<P, number>): void {
  if (!learnsInMarket(brand) || market.quiet) return;
  const rivals = (market.rivals ??= {});
  const all = [...(brand.competitors ?? [])].sort((a, b) => (a.id < b.id ? -1 : 1));
  for (const id of Object.keys(rivals)) if (!all.some((c) => c.id === id)) delete rivals[id];
  for (const p of PLATFORMS) {
    const cs = all.filter((c) => c.monthlyBudget[p] > 0);
    if (!cs.length) continue;
    const daily = cs.reduce((a, c) => a + c.monthlyBudget[p], 0) / 30.4;
    // How hard you push, on the same scale as a competitor's strength.
    const you = clamp(yourSpend[p] / Math.max(1, daily), 0, 3) * 0.35;
    const now = cs.map((c) => c.aggressiveness * c.overlap * rivalLevel(market, c.id, p));
    const field = now.reduce((a, x) => a + x, 0) + you + 0.15;
    cs.forEach((c, i) => {
      const fresh = (): RivalState => ({ level: 1, weights: RIVAL_LEVELS.map(() => 0) });
      const s = (rivals[c.id] ??= { meta: fresh(), google: fresh() })[p];
      const odds = rivalOdds(s.weights);
      const arm = rng.weighted(RIVAL_LEVELS.map((_, k) => k), odds);
      const level = RIVAL_LEVELS[arm]!;
      const mine = c.aggressiveness * c.overlap * level;
      const win = mine / (field - now[i]! + mine);
      // A win is worth more to an aggressive advertiser; its price rises with the level it bids. Rewards stay in 0..1.
      const reward = clamp(0.5 + win * (1.1 + c.aggressiveness - level) * rng.range(0.85, 1.15), 0, 1);
      s.weights[arm] = s.weights[arm]! + (RIVAL_GAMMA * reward) / (odds[arm]! * RIVAL_LEVELS.length);
      const top = Math.max(...s.weights);
      s.weights = s.weights.map((w) => r3(Math.max(-8, w - top)));
      s.level = level;
    });
  }
}
