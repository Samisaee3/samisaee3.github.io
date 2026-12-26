import { test } from "node:test";
import assert from "node:assert/strict";
import { advance } from "../../core/engine.ts";
import type { SimState } from "../../core/types.ts";
import { campaignSimulator, simulateBids, type BidPoint, type SimulatorScope } from "./bid-simulator.ts";
import { addSearchCampaign, workspaceWithGoogle } from "./fixtures.ts";
import { peekCampaignRt } from "./util.ts";

const KEYWORDS = [{ text: "rain jacket", matchType: "EXACT" as const }, { text: "puffer jacket", matchType: "EXACT" as const }];
function manual(cpc: number, budget = 5000, seed = 31) {
  const { state, customerId } = workspaceWithGoogle({ seed });
  const r = addSearchCampaign(state, customerId, { budget, bidding: "MANUAL_CPC", adGroupCpc: cpc, partners: false, keywords: KEYWORDS });
  return { s: advance(state, 24 * 15), campaignId: r.campaignId, groupId: Object.values(state.google.adGroups).find((g) => g.campaignId === r.campaignId)!.id };
}
const points = (s: SimState, scope: SimulatorScope, id: string): BidPoint[] => {
  const r = simulateBids(s, scope, id);
  assert.ok(r.available, r.available ? "" : r.reason);
  return r.points;
};
const week = (s: SimState, id: string) => peekCampaignRt(s, id)!.hist.slice(-7).reduce((a, d) => ({ cost: a.cost + d[1], clicks: a.clicks + d[3] }), { cost: 0, clicks: 0 });

test("the current bid's row is what really happened; higher bids never bring less", () => {
  const { s, campaignId, groupId } = manual(1.2);
  const before = JSON.stringify(s.google.runtime);
  const p = points(s, "AD_GROUP", groupId);
  const now = p.find((x) => x.current)!;
  const real = week(s, campaignId);
  assert.ok(Math.abs(now.cost - real.cost) < Math.max(1, real.cost * 0.02), `${now.cost} vs ${real.cost}`);
  assert.ok(Math.abs(now.clicks - real.clicks) <= Math.max(1, real.clicks * 0.02));
  for (let i = 1; i < p.length; i++) for (const k of ["bid", "clicks", "cost", "impressions", "topImpressions"] as const) assert.ok(p[i]![k] >= p[i - 1]![k], `${k} at ${p[i]!.bid}`);
  assert.equal(JSON.stringify(s.google.runtime), before, "looking changes nothing");
});

test("the estimate for a doubled bid is close to what a doubled bid delivers", () => {
  const seeds = [31, 32, 33, 34];
  let guess = { cost: 0, clicks: 0 };
  let real = { cost: 0, clicks: 0 };
  for (const seed of seeds) {
    const low = manual(1, 5000, seed);
    const e = points(low.s, "AD_GROUP", low.groupId).find((x) => x.bid === 2)!;
    const high = manual(2, 5000, seed);
    const w = week(high.s, high.campaignId);
    guess = { cost: guess.cost + e.cost, clicks: guess.clicks + e.clicks };
    real = { cost: real.cost + w.cost, clicks: real.clicks + w.clicks };
  }
  for (const k of ["cost", "clicks"] as const) assert.ok(Math.abs(guess[k] / real[k] - 1) < 0.25, `${k}: estimated ${guess[k]}, delivered ${real[k]}`);
});

test("a keyword with its own bid doesn't move with the ad group's", () => {
  const { s, groupId } = manual(1.2);
  const kws = Object.values(s.google.adGroupCriteria).filter((k) => k.adGroupId === groupId && k.target.kind === "KEYWORD");
  assert.ok(points(s, "KEYWORD", kws[0]!.id).length > 4);
  for (const k of kws) k.cpcBid = 1.2;
  const p = points(s, "AD_GROUP", groupId);
  assert.equal(p[0]!.clicks, p.at(-1)!.clicks);
});

test("target CPA simulator; and the reasons for no estimate", () => {
  const { state, customerId } = workspaceWithGoogle({ seed: 41 });
  const r = addSearchCampaign(state, customerId, { budget: 5000, bidding: "TARGET_CPA", targetCpa: 40, partners: false, keywords: KEYWORDS });
  const why = (s: SimState, scope: "AD_GROUP" | "CAMPAIGN_TARGET", id: string) => {
    const x = simulateBids(s, scope, id);
    return x.available ? "available" : x.reason;
  };
  assert.match(why(advance(state, 6), "CAMPAIGN_TARGET", r.campaignId), /Not enough/);
  const s = advance(state, 24 * 20);
  const p = points(s, "CAMPAIGN_TARGET", r.campaignId);
  assert.ok(p.at(-1)!.clicks > p[0]!.clicks);
  const group = Object.values(s.google.adGroups).find((g) => g.campaignId === r.campaignId)!.id;
  assert.match(why(s, "AD_GROUP", group), /Manual CPC/);
  const tight = manual(3, 15);
  assert.match(why(tight.s, "AD_GROUP", tight.groupId), /daily budget/);
});

test("campaign bid scaling moves every bid and says when the budget must grow", () => {
  const free = manual(1.2);
  const budget = Math.ceil(Math.max(...peekCampaignRt(free.s, free.campaignId)!.hist.map((d) => d[1])) * 1.3);
  const { s, campaignId } = manual(1.2, budget);
  assert.equal(campaignSimulator(s, campaignId), "CAMPAIGN_BIDS");
  const p = points(s, "CAMPAIGN_BIDS", campaignId);
  assert.equal(p.find((x) => x.current)!.bid, 1);
  assert.ok(p.at(-1)!.cost > p[0]!.cost);
  assert.ok(p.at(-1)!.extraBudget > 0);
  for (const x of p) assert.equal(x.extraBudget > 0, x.cost / 7 > budget);
});

test("target ROAS: a lower target brings more clicks", () => {
  const { state, customerId } = workspaceWithGoogle({ seed: 43 });
  const r = addSearchCampaign(state, customerId, { budget: 5000, bidding: "TARGET_ROAS", targetRoas: 3, partners: false, keywords: KEYWORDS });
  const s = advance(state, 24 * 20);
  assert.equal(campaignSimulator(s, r.campaignId), "CAMPAIGN_TARGET");
  const p = points(s, "CAMPAIGN_TARGET", r.campaignId);
  assert.ok(p[0]!.bid < 3 && p[0]!.clicks > p.at(-1)!.clicks);
});

for (const [bidding, cpc] of [["MANUAL_CPC", 3], ["MAXIMIZE_CLICKS", 1], ["MAXIMIZE_CONVERSIONS", 1]] as const)
  test(`budget ideas for ${bidding}: the estimate for a doubled budget is close to what it delivers`, () => {
    let guess = { cost: 0, clicks: 0 };
    let real = { cost: 0, clicks: 0 };
    for (const seed of [31, 32, 33, 34]) {
      const run = (budget: number) => {
        const { state, customerId } = workspaceWithGoogle({ seed });
        const r = addSearchCampaign(state, customerId, { budget, bidding, adGroupCpc: cpc, partners: false, keywords: KEYWORDS });
        return { s: advance(state, 24 * 22), id: r.campaignId };
      };
      const low = run(15);
      assert.equal(campaignSimulator(low.s, low.id), "CAMPAIGN_BUDGET");
      const e = points(low.s, "CAMPAIGN_BUDGET", low.id).find((x) => x.bid === 30)!;
      const high = run(30);
      const w = week(high.s, high.id);
      guess = { cost: guess.cost + e.cost, clicks: guess.clicks + e.clicks };
      real = { cost: real.cost + w.cost, clicks: real.clicks + w.clicks };
    }
    for (const k of ["cost", "clicks"] as const) assert.ok(Math.abs(guess[k] / real[k] - 1) < 0.25, `${k}: estimated ${guess[k]}, delivered ${real[k]}`);
  });

test("no budget ideas when the budget isn't the limit", () => {
  const { s, campaignId } = manual(1.2);
  const r = simulateBids(s, "CAMPAIGN_BUDGET", campaignId);
  assert.match(r.available ? "" : r.reason, /isn't limiting/);
});
