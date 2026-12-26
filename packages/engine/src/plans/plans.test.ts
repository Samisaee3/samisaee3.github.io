// Campaign plans end to end with generic test data: budgets, dry runs, launches, assets, saved data and the actuals log.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { advance, apply, createWorkspace, makeExport, query, readWorkspaceExport, type SimState } from "../index.ts";
import { forecastScenario, type PlanLaunch, type PlatformResult } from "./index.ts";
import { localDateOf, zonedStartOfDay } from "../core/time.ts";

type Sim = { launch: PlanLaunch; meta: PlatformResult; google: PlatformResult };
const PNG = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
const img = (name: string, width: number, height: number, role = "design") => ({ name, role, src: PNG, width, height, bytes: 5000 });

function world(seed = 73) {
  let s: SimState = createWorkspace({ seed });
  const run = <T,>(type: string, payload: unknown = {}) => {
    const r = apply<T>(s, { type, payload, actor: "api" });
    s = r.state;
    return r;
  };
  const ok = <T,>(type: string, payload: unknown = {}): T => {
    const r = run<T>(type, payload);
    assert.ok(r.ok, `${type}: ${JSON.stringify(r.error)}`);
    return r.data as T;
  };
  ok("settings.update", { chaosLevel: 0 });
  const planId = ok<{ id: string }>("plan.create").id;
  return {
    run, ok, planId,
    get s() { return s; },
    get plan() { return s.plans![planId]!; },
    go(h: number) { s = advance(s, h); },
    q: <T,>(name: string, p: object = {}) => query<T>(s, name, { planId, ...p }),
  };
}

test("the example plan is generic test data for Jordan, and every field is editable", () => {
  const w = world();
  const i = w.plan.inputs;
  assert.deepEqual([i.code, i.locations, i.days, i.budgets], ["TEST-1", ["JO"], 14, { meta: 105, google: 105 }]);
  assert.match(i.website, /example\.com/);
  assert.equal(w.plan.assets.length, 0, "no bundled asset pretends to be approved");
  w.ok("plan.update", { planId: w.planId, inputs: { budgets: { meta: 60 }, google: { headlines: ["عنوان أول", "عنوان ثان", "عنوان ثالث"] } }, scenarios: { base: { meta: { cpm: 4 } } } });
  assert.deepEqual(w.plan.inputs.budgets, { meta: 60, google: 105 });
  assert.equal(w.plan.inputs.google.headlines.length, 3);
  assert.deepEqual([w.plan.scenarios.base.meta.cpm, w.plan.scenarios.base.meta.ctr, w.plan.scenarios.optimistic.meta.cpm], [4, 0.012, 1.4]);
});

test("invalid edits are refused with the field, and leave the plan alone", () => {
  const w = world();
  const before = structuredClone(w.plan);
  const bad = (inputs: object) => w.run("plan.update", { planId: w.planId, inputs }).error!;
  assert.match(bad({ days: 2 }).message, /days/);
  assert.match(bad({ days: 91 }).message, /days/);
  assert.match(bad({ budgets: { meta: 0 } }).message, /budgets/);
  assert.match(bad({ locations: [] }).message, /location/i);
  assert.match(bad({ locations: ["US"] }).message, /locations/);
  assert.match(bad({ website: "javascript:alert(1)" }).message, /URL/);
  assert.equal(bad({ meta: { ageMin: 50, ageMax: 30 } }).field, "inputs.meta.ageMax");
  assert.match(bad({ google: { headlines: ["x".repeat(31), "b", "c"] } }).message, /headlines/);
  assert.deepEqual(w.plan, before);
});

test("forecast is plain arithmetic on the hypotheses", () => {
  const w = world();
  const f = forecastScenario(w.plan, "base");
  assert.equal(f.meta.impressions, Math.round((105 / 2) * 1000));
  assert.equal(f.meta.clicks, 630);
  assert.equal(f.meta.purchases, 7.56);
  assert.equal(f.meta.revenue, 105.84);
  assert.equal(f.meta.profit, Math.round((105.84 * 0.45 - 105) * 100) / 100);
  assert.equal(f.google.limitedBy, "search_demand", "4,000 searches a month can't use $105 in 14 days");
  assert.ok(f.google.spend < 105);
  w.ok("plan.update", { planId: w.planId, scenarios: { base: { googleSearch: { monthlySearches: 1_000_000 } } } });
  const g = forecastScenario(w.plan, "base").google;
  assert.deepEqual([g.limitedBy, g.spend], ["budget", 105]);
});

test("launch builds real Jordan campaigns: 14 Amman days, $105 lifetime / total budgets, both live settings checked", () => {
  const w = world();
  const seqBefore = w.s.log.at(-1)!.seq;
  const l = w.ok<PlanLaunch>("plan.launch", { planId: w.planId });
  assert.deepEqual(w.s.log.map((x) => x.seq), Array.from({ length: seqBefore + 1 }, (_, i) => i + 1), "log sequence stays unique");
  const set = Object.values(w.s.meta.adSets).find((a) => a.campaignId === l.metaCampaignId)!;
  assert.deepEqual(set.budget, { type: "LIFETIME", amount: 105 });
  assert.deepEqual(set.audience.locations.include.map((x) => x.key), ["JO"]);
  assert.equal(set.schedule.startTime, zonedStartOfDay(l.startDate, "Asia/Amman"));
  assert.equal((Date.parse(set.schedule.endTime!) - Date.parse(set.schedule.startTime)) / 86_400_000, 14);
  const c = w.s.google.campaigns[l.googleCampaignId]!;
  const b = w.s.google.budgets[c.budgetId]!;
  assert.deepEqual([b.period, b.totalAmount, b.amount], ["CUSTOM_PERIOD", 105, null]);
  assert.deepEqual([c.startDate, c.endDate], [l.startDate, l.endDate]);
  const crit = Object.values(w.s.google.campaignCriteria).filter((x) => x.campaignId === c.id && x.target.kind === "LOCATION");
  assert.deepEqual(crit.map((x) => x.target), [{ kind: "LOCATION", geoTargetConstantId: 2400 }]);
  assert.ok([l.metaAccountId, l.googleAccountId].every((id) => w.s.accounts[id]!.timezone === "Asia/Amman"));
});

test("running the clock spends the budget and never more; delivery stops at the end date", () => {
  const w = world();
  w.ok("plan.update", { planId: w.planId, inputs: { google: { type: "DEMAND_GEN" } } });
  const l = w.ok<PlanLaunch>("plan.launch", { planId: w.planId });
  for (let d = 0; d < 17; d++) {
    w.go(24);
    for (const id of [l.metaAccountId, l.googleAccountId]) assert.ok(w.s.accounts[id]!.amountSpent <= 105.001, `day ${d}: ${w.s.accounts[id]!.amountSpent}`);
  }
  assert.ok(localDateOf(w.s.now, "Asia/Amman") > l.endDate);
  for (const id of [l.metaAccountId, l.googleAccountId]) assert.ok(w.s.accounts[id]!.amountSpent > 100, `${id}: ${w.s.accounts[id]!.amountSpent}`);
  assert.ok(w.s.stats.every((r) => r.date >= l.startDate && r.date <= l.endDate), "no delivery outside the flight");
  const r = w.q<{ simulated: Array<{ meta: PlatformResult; google: PlatformResult }>; actual: { entries: unknown[]; meta: unknown } }>("plan.results");
  assert.ok(Math.abs(r.simulated[0]!.meta.spend - w.s.accounts[l.metaAccountId]!.amountSpent) < 0.02);
  assert.ok(Math.abs(r.simulated[0]!.google.spend - w.s.accounts[l.googleAccountId]!.amountSpent) < 0.02);
  assert.deepEqual([r.actual.entries, r.actual.meta], [[], null], "simulated results never leak into real results");
});

test("a campaign total budget uses the whole total (it used to leave about 1/(days + 1) unspent)", () => {
  const w = world(5);
  for (const days of [3, 7, 14]) {
    w.ok("plan.update", { planId: w.planId, inputs: { days, google: { type: "DEMAND_GEN" } } });
    const g = w.q<Sim>("plan.simulate").google;
    assert.ok(g.spend > 103 && g.spend <= 105, `${days} days: ${g.spend}`);
  }
});

test("dry runs: deterministic, order-independent, react to the hypotheses, and don't touch the workspace", () => {
  const w = world();
  const before = structuredClone(w.s);
  const sim = (scenario: string, seed = 73) => w.q<Sim>("plan.simulate", { scenario, seed });
  const base = sim("base");
  const low = sim("conservative");
  const high = sim("optimistic");
  assert.deepEqual(sim("base"), base, "same inputs, same answer, whatever ran in between");
  assert.notDeepEqual(sim("base", 74), base);
  assert.deepEqual(w.s, before);
  for (const p of ["meta", "google"] as const) assert.ok(low[p].clicks < base[p].clicks && base[p].clicks < high[p].clicks, `${p}: ${low[p].clicks} ${base[p].clicks} ${high[p].clicks}`);
  // The engine starts from the hypotheses: rates land near what was typed in, not on US benchmarks.
  const cpm = (base.meta.spend / base.meta.impressions) * 1000;
  assert.ok(cpm > 1.4 && cpm < 2.8, `Meta CPM ${cpm}`);
  const cpc = base.google.spend / base.google.clicks;
  assert.ok(cpc > 0.13 && cpc < 0.35, `Google CPC ${cpc}`);
  assert.equal(base.meta.daily.length, 14);
});

test("location choice changes delivery: Amman only gives Search less demand than all of Jordan", () => {
  const w = world();
  const all = w.q<Sim>("plan.simulate").google;
  w.ok("plan.update", { planId: w.planId, inputs: { locations: ["city:jo-amman"] } });
  const amman = w.q<Sim>("plan.simulate").google;
  assert.ok(amman.impressions < all.impressions * 0.6 && amman.impressions > all.impressions * 0.15, `${amman.impressions} vs ${all.impressions}`);
  const l = w.ok<PlanLaunch>("plan.launch", { planId: w.planId });
  const set = Object.values(w.s.meta.adSets).find((a) => a.campaignId === l.metaCampaignId)!;
  assert.deepEqual(set.audience.locations.include.map((x) => [x.key, x.radius, x.radiusUnit]), [["city:jo-amman", 17, "kilometer"]]);
});

test("uploads: unconfirmed until the user says so, used in the ads that can take them, placeholders labelled", () => {
  const w = world();
  w.ok("plan.update", { planId: w.planId, inputs: { google: { type: "DEMAND_GEN" } } });
  const none = w.ok<PlanLaunch>("plan.launch", { planId: w.planId });
  assert.equal(none.usedPlaceholder, true);
  assert.match(Object.values(w.s.meta.images)[0]!.name, /PLACEHOLDER/);
  for (const f of ["square", "landscape"]) assert.ok(existsSync(new URL(`../../../../apps/web/public/brands/_generic/not-uploaded-${f}.svg`, import.meta.url)));
  const add = (a: object) => w.ok<{ id: string; usableOn: { meta: boolean; google: string | null } }>("plan.addAsset", { planId: w.planId, asset: a });
  const sq = add(img("تصميم مربع.png", 1080, 1080));
  assert.deepEqual(sq.usableOn, { meta: true, google: "SQUARE_MARKETING_IMAGE" });
  assert.deepEqual(add(img("عرضي.png", 1200, 628)).usableOn, { meta: true, google: "MARKETING_IMAGE" });
  assert.deepEqual(add(img("ستوري.png", 1080, 1920)).usableOn, { meta: true, google: null });
  assert.deepEqual(add(img("شعار.png", 512, 512, "logo")).usableOn, { meta: false, google: "LOGO" });
  assert.ok(w.plan.assets.every((a) => a.approval === "unconfirmed"));
  assert.equal(w.run("plan.addAsset", { planId: w.planId, asset: { ...img("x", 600, 600), src: "https://evil.example/x.png" } }).ok, false, "no remote images");
  w.ok("plan.updateAsset", { planId: w.planId, assetId: sq.id, approval: "confirmed_by_user" });
  const l = w.ok<PlanLaunch>("plan.launch", { planId: w.planId });
  assert.equal(l.usedPlaceholder, false);
  const names = Object.values(w.s.meta.ads).filter((a) => a.campaignId === l.metaCampaignId).map((a) => w.s.meta.images[a.creative.media[0]!.id]!.name);
  assert.deepEqual(names.sort(), ["تصميم مربع.png", "ستوري.png", "عرضي.png"].sort());
});

test("real results are typed in, kept apart, and never change a forecast or a simulation", () => {
  const w = world();
  const f = w.q("plan.forecast");
  const s = w.q("plan.simulate");
  const actual = { platform: "meta", from: "2026-12-01", to: "2026-12-14", spend: 104.2, impressions: 40000, clicks: 500, purchases: 4, revenue: 56, source: "Ads Manager export" };
  const { id } = w.ok<{ id: string }>("plan.recordActual", { planId: w.planId, actual });
  assert.deepEqual(w.q("plan.forecast"), f);
  assert.deepEqual(w.q("plan.simulate"), s);
  const r = w.q<{ simulated: unknown[]; actual: { meta: { spend: number; cpa: number }; google: null } }>("plan.results");
  assert.deepEqual([r.simulated.length, r.actual.meta.spend, r.actual.meta.cpa, r.actual.google], [0, 104.2, 26.05, null]);
  assert.equal(w.run("plan.recordActual", { planId: w.planId, actual: { ...actual, clicks: 50000 } }).error?.field, "actual.clicks");
  w.ok("plan.removeActual", { planId: w.planId, actualId: id });
  assert.equal(w.plan.actuals.length, 0);
});

test("saved data: plans survive export and import; damaged plans are refused; old workspaces without plans load", () => {
  const w = world();
  w.ok("plan.addAsset", { planId: w.planId, asset: img("أصل.png", 1080, 1080) });
  const file = JSON.parse(JSON.stringify(makeExport(w.s, "2026-12-25T00:00:00.000Z")));
  assert.deepEqual(readWorkspaceExport(file).plans, w.s.plans);
  const broken = structuredClone(file);
  broken.state.plans[w.planId].inputs.days = "many";
  assert.throws(() => readWorkspaceExport(broken), /campaign plan .* damaged/);
  const remote = structuredClone(file);
  remote.state.plans[w.planId].assets[0].src = "https://evil.example/pixel.png";
  assert.throws(() => readWorkspaceExport(remote), /damaged/);
  const old = JSON.parse(JSON.stringify(createWorkspace({ seed: 1 })));
  assert.equal("plans" in old, false);
  assert.equal(readWorkspaceExport(old).plans, undefined);
});

test("a start date in the past is refused; a later start date is honored", () => {
  const w = world();
  w.ok("plan.update", { planId: w.planId, inputs: { startDate: "2026-11-01" } });
  assert.equal(w.run("plan.launch", { planId: w.planId }).error?.field, "inputs.startDate");
  assert.equal(Object.keys(w.s.accounts).length, 0, "a refused launch leaves nothing behind");
  w.ok("plan.update", { planId: w.planId, inputs: { startDate: "2027-01-10", days: 5 } });
  const l = w.ok<PlanLaunch>("plan.launch", { planId: w.planId });
  assert.deepEqual([l.startDate, l.endDate], ["2027-01-10", "2027-01-14"]);
  assert.equal(w.q<Sim>("plan.simulate").meta.daily.length, 5);
});
