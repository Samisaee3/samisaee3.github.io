import { test } from "node:test";
import assert from "node:assert/strict";
import { advance, apply, createWorkspace } from "../core/engine.ts";
import { createRng } from "../core/rng.ts";
import { addDays } from "../core/time.ts";
import type { SimState } from "../core/types.ts";
import { emptyMarketState, stepBrandMarket } from "./conditions.ts";
import { JORDAN_AGE_SHARE, JORDAN_SEARCH_CPC, jordanSearchCpc } from "./jordan.ts";
import { competitorsFor, estimateMetaAudience } from "./index.ts";
import { RIVAL_GAMMA, RIVAL_LEVELS, learnsInMarket, metaRivalCost, rivalOdds, stepRivals } from "./rivals.ts";
import type { Brand } from "./types.ts";

const jordanBrand = {
  id: "jo-test", name: "متجر تجريبي", vertical: "ecommerce_general", aov: 25, website: "https://example.com", description: "",
  seasonality: { monthly: Array(12).fill(1), q4Sensitivity: 0.5, calendar: "JO" },
  competitors: [["a", 0.7, 0.6], ["b", 0.3, 0.35]].map(([id, aggressiveness, overlap]) => ({ id, name: `Rival ${id}`, domain: `${id}.example`, aggressiveness, overlap, positioning: "brand", bidsOnYourBrand: false, monthlyBudget: { google: 3000, meta: 3000 } })),
  google: { locationCode: 2400, locationName: "Jordan", languageCode: "ar", keywords: [{ text: "عطور", monthlyVolume: 900 }] },
};
const run = (s: SimState, type: string, payload: unknown) => {
  const r = apply(s, { type, payload });
  assert.ok(r.ok, JSON.stringify(r.error));
  return r.state;
};
const world = () => run(run(createWorkspace({ seed: 5 }), "brand.add", { brand: jordanBrand }), "brand.addFictional", { templateId: "northloop" });

test("Exp3 odds add up to 1, never drop below the exploration floor, and favour what paid", () => {
  const p = rivalOdds([-5, -2, 0, -1, -8]);
  assert.ok(Math.abs(p.reduce((a, x) => a + x, 0) - 1) < 1e-9);
  assert.ok(Math.min(...p) >= RIVAL_GAMMA / RIVAL_LEVELS.length - 1e-9);
  assert.equal(p.indexOf(Math.max(...p)), 2);
});

test("competitors learn only in the Jordan market; other brands keep fixed competitors and prices", () => {
  const s = advance(world(), 24 * 40);
  const jo = s.brands["jo-test"]!;
  const us = s.brands.northloop!;
  assert.ok(learnsInMarket(jo) && !learnsInMarket(us));
  assert.equal(Object.keys(jo.market!.rivals!).length, 2);
  assert.equal(us.market!.rivals, undefined);
  assert.equal(metaRivalCost(us, us.market), 1);
  assert.ok(competitorsFor(us, "google").every((c) => c.bidLevel === 1));
  assert.deepEqual(advance(world(), 24 * 40).brands["jo-test"]!.market, jo.market, "same seed, same market");
});

/** Average level of the strong competitor over the last 200 of 400 days when you spend `mine` a day. */
function settled(mine: number, seed: number): { a: number; cost: number } {
  const brand = structuredClone(world().brands["jo-test"]!) as Brand;
  const market = (brand.market = emptyMarketState());
  const rng = createRng(seed);
  let a = 0;
  let cost = 0;
  for (let i = 0; i < 400; i++) {
    stepRivals(brand, market, rng.fork(i), { meta: mine, google: mine });
    if (i < 200) continue;
    a += market.rivals!.a!.meta.level / 200;
    cost += metaRivalCost(brand, market) / 200;
  }
  return { a, cost };
}

test("rivals answer heavy spending, and their effect on Meta prices stays bounded", () => {
  const seeds = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
  const avg = (mine: number) => seeds.reduce((s, x) => s + settled(mine, x).a, 0) / seeds.length;
  const quiet = avg(0);
  const heavy = avg(600);
  assert.ok(heavy > quiet + 0.02, `strong rival bids up when you push: ${quiet.toFixed(3)} -> ${heavy.toFixed(3)}`);
  for (const x of seeds) {
    const c = settled(600, x).cost;
    assert.ok(c >= 0.85 && c <= 1.2, String(c));
  }
});

test("a quiet market (scenario worlds) doesn't learn", () => {
  const brand = structuredClone(world().brands["jo-test"]!) as Brand;
  brand.market = { ...emptyMarketState(), quiet: true };
  stepBrandMarket(brand, addDays("2026-12-01", 1), createRng(1));
  assert.equal(brand.market.rivals, undefined);
});

test("Jordan audiences follow Jordan's published age and gender split; the US keeps its own", () => {
  assert.ok(Math.abs(Object.values(JORDAN_AGE_SHARE).reduce((a, x) => a + x, 0) - 1) < 1e-9);
  const b = world().brands["jo-test"]!;
  const mid = (t: object) => {
    const r = estimateMetaAudience(b, t as never);
    return (r.lower + r.upper) / 2;
  };
  const share = (country: string) => mid({ locations: { countries: [country] }, ageMin: 18, ageMax: 34 }) / mid({ locations: { countries: [country] } });
  assert.ok(Math.abs(share("JO") - 0.62) < 0.05, `JO ${share("JO")}`);
  assert.ok(Math.abs(share("US") - 0.34) < 0.05, `US ${share("US")}`);
  const women = (country: string) => mid({ locations: { countries: [country] }, genders: ["female"] }) / mid({ locations: { countries: [country] } });
  assert.ok(women("JO") < 0.5 && women("US") > 0.5);
});

test("Jordan CPCs sit inside their published range; trades without one say so", () => {
  for (const [v, r] of Object.entries(JORDAN_SEARCH_CPC)) {
    const c = jordanSearchCpc(v);
    if (r) assert.ok(c! > r[0] && c! < r[1], v);
    else assert.equal(c, null);
  }
});
