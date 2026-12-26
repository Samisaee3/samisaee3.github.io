// OWNER: google-delivery. Target CPA behaves like Google's: a target far below what the market supports starves
// delivery, and raising it back to a realistic level brings delivery back within days (the strategy calibrates to
// recent CPA vs target, https://support.google.com/google-ads/answer/6268632).
import { test } from "node:test";
import assert from "node:assert/strict";
import { advance } from "../../core/engine.ts";
import type { SimState } from "../../core/types.ts";
import { addSearchCampaign, workspaceWithGoogle } from "./fixtures.ts";
import { campaignRt } from "./util.ts";

const days = (s: SimState, id: string, n: number) => campaignRt(s, id).hist.slice(-n);
const spendOf = (h: ReturnType<typeof days>) => h.reduce((a, d) => a + d[1], 0);
const convOf = (h: ReturnType<typeof days>) => h.reduce((a, d) => a + d[4], 0);

for (const seed of [71, 72, 73]) {
  test(`Smart Bidding recovers after a too-low target CPA is raised back (seed ${seed})`, () => {
    const { state, customerId } = workspaceWithGoogle({ seed, brand: "northloop" });
    const budget = 120;
    const r = addSearchCampaign(state, customerId, { budget, bidding: "MAXIMIZE_CONVERSIONS", partners: false, keywords: [{ text: "rain jacket", matchType: "EXACT" }, { text: "puffer jacket", matchType: "EXACT" }] });
    let s = advance(state, 24 * 21);
    const base = days(s, r.campaignId, 14);
    const cpa = spendOf(base) / Math.max(1, convOf(base));
    assert.ok(spendOf(base) / 14 > budget * 0.8, "Maximize conversions spends the budget");
    // Too-low target: a quarter of the actual CPA.
    s.google.campaigns[r.campaignId]!.bidding = { ...s.google.campaigns[r.campaignId]!.bidding, type: "TARGET_CPA", targetCpa: Math.round(cpa * 0.25 * 100) / 100 };
    s = advance(s, 24 * 10);
    const starved = spendOf(days(s, r.campaignId, 5)) / 5;
    assert.ok(starved < budget * 0.5, `a too-low target starves delivery ($${starved.toFixed(0)}/day)`);
    // Raised back slightly above the historical CPA.
    s = JSON.parse(JSON.stringify(s)) as SimState;
    s.google.campaigns[r.campaignId]!.bidding.targetCpa = Math.round(cpa * 1.2 * 100) / 100;
    s = advance(s, 24 * 10);
    const recovered = spendOf(days(s, r.campaignId, 4)) / 4;
    assert.ok(recovered > budget * 0.75, `delivery recovers ($${recovered.toFixed(0)}/day of $${budget}, starved at $${starved.toFixed(0)})`);
    const rc = days(s, r.campaignId, 7);
    const newCpa = spendOf(rc) / Math.max(0.5, convOf(rc));
    assert.ok(newCpa < cpa * 2, `CPA stays near the target ($${newCpa.toFixed(0)} vs history $${cpa.toFixed(0)})`);
  });
}

test("a material target change starts a new calibration that ignores results bought under the old target", () => {
  const { state, customerId } = workspaceWithGoogle({ seed: 71, brand: "northloop" });
  const r = addSearchCampaign(state, customerId, { budget: 120, bidding: "TARGET_CPA", targetCpa: 6, partners: false, keywords: [{ text: "rain jacket", matchType: "EXACT" }, { text: "puffer jacket", matchType: "EXACT" }] });
  let s = advance(state, 24 * 10);
  const starvedDays = days(s, r.campaignId, 10);
  assert.ok(spendOf(starvedDays) > 0 && convOf(starvedDays) < spendOf(starvedDays) / 6, "the $6 target misses and starves");
  const lastOldDay = campaignRt(s, r.campaignId).hist.at(-1)![0];
  s = JSON.parse(JSON.stringify(s)) as SimState;
  s.google.campaigns[r.campaignId]!.bidding.targetCpa = 40;
  s = advance(s, 24);
  const rt = campaignRt(s, r.campaignId);
  const raisedOn = rt.tkSince;
  assert.equal(rt.tkTarget, 40);
  assert.ok(raisedOn && raisedOn > lastOldDay, `the calibration starts after the last day under the old target (${raisedOn} > ${lastOldDay})`);
  assert.equal(rt.tk, 1, "and starts from the naive target-implied bid");
  // A small change (within resetChange) keeps calibrating over the same days.
  s.google.campaigns[r.campaignId]!.bidding.targetCpa = 42;
  s = advance(s, 48);
  assert.equal(campaignRt(s, r.campaignId).tkSince, raisedOn);
});

test("limited by budget: since 17 August 2026 a target CPA campaign that beats its target drifts up to it", () => {
  // https://support.google.com/google-ads/answer/17061251
  const cpaIn = (start: string) => {
    let spend = 0;
    let conv = 0;
    for (const seed of [71, 72, 73]) {
      const { state, customerId } = workspaceWithGoogle({ seed, brand: "northloop", start });
      const r = addSearchCampaign(state, customerId, { budget: 40, bidding: "TARGET_CPA", targetCpa: 150, partners: false, keywords: [{ text: "rain jacket", matchType: "EXACT" }, { text: "puffer jacket", matchType: "EXACT" }] });
      const h = days(advance(state, 24 * 40), r.campaignId, 20);
      spend += spendOf(h);
      conv += convOf(h);
    }
    return spend / Math.max(1, conv);
  };
  const before = cpaIn("2026-05-01T07:00:00.000Z");
  const after = cpaIn("2026-09-01T07:00:00.000Z");
  assert.ok(after > before * 1.1, `CPA moves toward the $150 target: $${before.toFixed(0)} before, $${after.toFixed(0)} after`);
});
