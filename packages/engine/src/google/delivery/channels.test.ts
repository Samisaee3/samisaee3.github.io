import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { advance, apply } from "../../core/engine.ts";
import type { SimState } from "../../core/types.ts";
import type { GoogleCampaign } from "../types.ts";
import { addSearchCampaign, workspaceWithGoogle } from "./fixtures.ts";

const HIGH = { priority: "HIGH", dailyAllocationPercent: null } as const;
const low = (p: number | null) => ({ priority: "LOW" as const, dailyAllocationPercent: p });
type Channels = NonNullable<GoogleCampaign["channelPriorities"]>;

function run(channels: Channels | null, budget = 10) {
  const w = workspaceWithGoogle({ seed: 11 });
  const c = addSearchCampaign(w.state, w.customerId, { budget, bidding: "MAXIMIZE_CONVERSIONS", keywords: [{ text: "trail running shoes", matchType: "BROAD" }, { text: "running shoes", matchType: "BROAD" }] });
  const camp = w.state.google.campaigns[c.campaignId]!;
  camp.networkSettings.targetContentNetwork = true;
  camp.channelPriorities = channels;
  const s = advance(w.state, 24 * 14);
  const net = (n: string) => s.stats.filter((r) => r.platform === "google" && JSON.stringify(r.segment ?? {}).includes(`"${n}"`));
  const sum = (n: string) => net(n).reduce((a, r) => a + (r.metrics.spend ?? 0), 0);
  return { partners: sum("SEARCH_PARTNERS"), display: sum("DISPLAY"), all: s.accounts[w.customerId]!.amountSpent, limited: s.google.campaigns[c.campaignId]!.serving.searchLostIsBudget };
}

describe("channel prioritization and budget allocation", () => {
  const base = run(null);
  it("changes nothing until it is set, or when every channel stays High", () => {
    assert.ok(base.partners > 0 && base.display > 0, JSON.stringify(base));
    assert.deepEqual(run({ searchPartners: HIGH, display: HIGH }), base);
  });
  it("0% means no spend on that channel", () => {
    const r = run({ searchPartners: low(0), display: low(0) });
    assert.equal(r.partners, 0);
    assert.equal(r.display, 0);
    assert.ok(r.all > 0);
  });
  it("keeps a Low channel near its share of the daily budget", () => {
    const r = run({ searchPartners: HIGH, display: low(2) });
    assert.ok(r.display > 0 && r.display <= 10 * 14 * 0.02 * 1.25, `display ${r.display}`);
    assert.ok(r.display < base.display);
  });
  it("spends less on Low channels when the budget is the limit, and moves nothing outside the budget", () => {
    const r = run({ searchPartners: low(null), display: low(null) });
    assert.ok((base.limited ?? 0) > 0.05, `limited ${base.limited}`);
    assert.ok(r.partners < base.partners * 0.7, `${r.partners} vs ${base.partners}`);
    assert.ok(r.all <= base.all * 1.1);
  });
});

describe("google.campaign.update channelPriorities", () => {
  const w = workspaceWithGoogle();
  const { campaignId } = addSearchCampaign(w.state, w.customerId, {});
  const set = (s: SimState, channelPriorities: unknown) => apply(s, { type: "google.campaign.update", payload: { campaignId, channelPriorities } });
  it("saves, explains itself in change history, and goes back to the default", () => {
    const r = set(w.state, { searchPartners: low(5), display: HIGH });
    assert.ok(r.ok, r.error?.message);
    assert.match(r.state.google.changeHistory.at(-1)!.summary, /Search partners Low, up to 5% of daily budget; Display Network High/);
    const back = set(r.state, null);
    assert.equal(back.state.google.campaigns[campaignId]!.channelPriorities, null);
  });
  it("refuses an allocation on a High channel and a percentage outside 0 to 100", () => {
    assert.equal(set(w.state, { searchPartners: { priority: "HIGH", dailyAllocationPercent: 10 }, display: HIGH }).ok, false);
    assert.equal(set(w.state, { searchPartners: low(140), display: HIGH }).ok, false);
  });
});
