// Jordan targeting on both simulated platforms, checked against the official Google geo targets file.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { apply, createWorkspace, query, type SimState } from "../index.ts";
import { GEO_TARGETS, searchGeoTargets } from "../google/spec/targeting.ts";
import { languageFactor, locationCoverage, topLevelGeos } from "../google/delivery/context.ts";
import { searchLocations } from "../meta/model.ts";
import { normalizeGeo } from "../meta/commands/shared.ts";
import { validateAudience } from "../meta/commands/validate.ts";
import type { SimError } from "../core/types.ts";
import { computeConditions } from "../market/conditions.ts";
import { isJordanPoint, jordanCalendar, jordanShareInRadius, JORDAN_PLACES } from "../market/jordan.ts";
import { compatWorld } from "../compat/testkit.ts";
import { targetingFrom, targetingObject } from "../compat/meta/objects.ts";
import { asFullBrand } from "../market/index.ts";

// Every "JO" row of geotargets-2026-10-06.csv, unchanged (developers.google.com/google-ads/api/data/geotargets).
const official = new Map(
  readFileSync(new URL("./fixtures/geotargets-2026-10-06-JO.csv", import.meta.url), "utf8")
    .trim()
    .split("\n")
    .slice(1)
    .map((l) => {
      const m = /^"(\d+)","([^"]*)","([^"]*)","(\d*)","JO","([^"]+)",(\w+)$/.exec(l)!;
      assert.ok(m, l);
      return [Number(m[1]), { name: m[2], canonical: m[3], parent: m[4], type: m[5], status: m[6] }] as const;
    }),
);

function world(extra: Array<[string, unknown]> = []) {
  let s: SimState = createWorkspace({ seed: 9 });
  const ok = <T,>(type: string, payload: unknown): T => {
    const r = apply<T>(s, { type, payload, actor: "api" });
    assert.ok(r.ok, `${type}: ${JSON.stringify(r.error)}`);
    s = r.state;
    return r.data as T;
  };
  ok("settings.update", { chaosLevel: 0 });
  for (const [t, p] of extra) ok(t, p);
  return { ok, get s() { return s; } };
}

test("Google: Jordan is criterion 2400 and every Jordan target matches an Active row of the official file", () => {
  assert.equal(official.size, 138);
  assert.deepEqual(official.get(2400), { name: "Jordan", canonical: "Jordan", parent: "", type: "Country", status: "Active" });
  const jo = GEO_TARGETS.filter((g) => g.countryCode === "JO");
  assert.equal(jo.length, 25, "country, 12 governorates, 11 cities, 1 municipality");
  for (const g of jo) {
    const row = official.get(g.id);
    assert.ok(row, `${g.id} ${g.name} is in the file`);
    assert.deepEqual([g.name, g.canonicalName, g.type, "Active"], [row.name, row.canonical, row.type, row.status]);
  }
  assert.equal(new Set(GEO_TARGETS.map((g) => g.id)).size, GEO_TARGETS.length, "ids are unique");
});

test("Google: location search finds Jordan and Amman in English and Arabic, with or without hamza and diacritics", () => {
  assert.equal(searchGeoTargets("Jordan")[0]!.id, 2400);
  assert.equal(searchGeoTargets("jordan")[0]!.id, 2400);
  for (const q of ["Amman", "عمان", "عمّان"]) assert.ok(searchGeoTargets(q).some((g) => g.id === 9197682), q);
  for (const q of ["الأردن", "الاردن"]) assert.equal(searchGeoTargets(q)[0]!.id, 2400, q);
  for (const q of ["إربد", "اربد", "Irbid"]) assert.ok(searchGeoTargets(q).some((g) => g.id === 1009022), q);
  assert.equal(searchGeoTargets("2400")[0]!.name, "Jordan");
  // Existing behavior is intact.
  assert.equal(searchGeoTargets("United States")[0]!.id, 2840);
  assert.ok(searchGeoTargets("Texas").some((g) => g.name === "Houston"));
  assert.deepEqual(searchGeoTargets("  "), []);
});

test("Meta: location search returns Jordan, its governorates and Amman, by engine function and by query", () => {
  assert.equal(searchLocations("Jordan")[0]!.key, "JO");
  assert.equal(searchLocations("الأردن")[0]!.key, "JO");
  assert.ok(searchLocations("Amman").some((l) => l.key === "city:jo-amman" && l.type === "city"));
  assert.ok(searchLocations("عمان").some((l) => l.key === "JO-AM" && l.type === "region"));
  assert.equal(searchLocations("Governorate", 50).filter((l) => l.type === "region").length, 12);
  const w = world();
  assert.deepEqual(query<Array<{ key: string }>>(w.s, "meta.locations.search", { q: "Jordan" })[0], { key: "JO", name: "Jordan", type: "country", countryCode: "JO", eu: false });
  assert.equal(searchLocations("US")[0]!.key, "US");
});

test("governorate shares add up to the country, and cities fit inside their governorate", () => {
  const govs = JORDAN_PLACES.filter((p) => p.type === "Governorate");
  assert.equal(govs.length, 12);
  assert.ok(Math.abs(govs.reduce((n, g) => n + g.share, 0) - 1) < 0.005);
  for (const g of govs) assert.ok(JORDAN_PLACES.filter((p) => p.type === "City" && p.parent === g.metaKey).reduce((n, c) => n + c.share, 0) <= g.share, g.name);
});

const BYO = { brand: { id: "jo-shop", name: "متجر تجريبي", vertical: "ecommerce_general", aov: 20, website: "https://example.com", google: { locationCode: 2400, locationName: "Jordan", languageCode: "ar", keywords: [{ text: "سماعات الرأس", monthlyVolume: 900 }] } } };

test("a brand whose market is Jordan defaults to Jordan, not the US, on both platforms", () => {
  const w = world([["brand.add", BYO]]);
  const b = asFullBrand(w.s.brands["jo-shop"]!);
  assert.equal(b.identity.timezone, "Asia/Amman");
  assert.deepEqual(b.meta.countries.map((c) => c.code), ["JO"]);
  assert.equal(b.meta.homeCountryAdults, 5_450_000);
  const acct = w.ok<{ id: string }>("account.create", { platform: "meta", name: "JO", brandId: "jo-shop", startingFunds: 500 }).id;
  assert.equal(w.s.accounts[acct]!.timezone, "Asia/Amman");
  const { adSetId } = w.ok<{ adSetId: string }>("meta.campaign.createWithChildren", { accountId: acct, asDraft: true, campaign: { name: "حملة الأردن", objective: "OUTCOME_TRAFFIC" } });
  assert.deepEqual(w.s.meta.adSets[adSetId]!.audience.locations.include.map((l) => l.key), ["JO"]);
});

test("Meta audience size: Jordan is one country, Amman is part of it, and adding both doesn't count people twice", () => {
  const w = world([["brand.add", BYO]]);
  const accountId = w.ok<{ id: string }>("account.create", { platform: "meta", name: "JO", brandId: "jo-shop" }).id;
  const size = (keys: string[]) => {
    const r = query<{ lower: number; upper: number }>(w.s, "meta.estimate.audience", { accountId, targeting: { locations: { include: keys.map((key) => ({ key })) } } });
    return (r.lower + r.upper) / 2;
  };
  const jo = size(["JO"]);
  const amman = size(["JO-AM"]);
  assert.ok(jo > 3_000_000 && jo < 6_500_000, String(jo));
  assert.ok(Math.abs(amman / jo - 0.42) < 0.05, `${amman} / ${jo}`);
  assert.equal(size(["JO", "JO-AM"]), jo);
  assert.equal(size(["JO-AM", "city:jo-amman"]), amman);
  assert.ok(jo < size(["US"]) / 20);
});

test("Google delivery: Jordan covers its places once; a US brand's demand isn't in Jordan and a Jordan brand's isn't in the US", () => {
  assert.equal(locationCoverage(2400, 2400, false), 1);
  assert.ok(Math.abs(locationCoverage(9069818, 2400, false) - 0.42) < 1e-9, "Amman Governorate");
  assert.deepEqual([...topLevelGeos([2400, 9069818, 9197682])], [2400]);
  assert.deepEqual([...topLevelGeos([9197682, 9069823])].sort(), [9069823, 9197682]);
  assert.ok(locationCoverage(2400, 2840, false) < 0.01);
  assert.equal(locationCoverage(9069818, 9197682, true), 1, "a local Amman business targeting its governorate");
});

test("language: Arabic is the home language of an Arabic-market brand; English-market brands keep their factors", () => {
  const w = world([["brand.add", BYO], ["brand.addFictional", { templateId: "northloop" }]]);
  const ar = asFullBrand(w.s.brands["jo-shop"]!);
  const en = asFullBrand(w.s.brands.northloop!);
  assert.deepEqual([[], [1019], [1019, 1000], [1000]].map((l) => languageFactor(ar, l)), [1, 1, 1, 0.25]);
  assert.deepEqual([[], [1000], [1003], [1019]].map((l) => languageFactor(en, l)), [1, 1, 0.12, 0.04]);
});

test("compat API: Marketing API-style targeting accepts JO, a governorate and Amman, and round-trips them", () => {
  const w = compatWorld();
  const set = w.state.meta.adSets[w.meta.adSetId]!;
  const geo = { countries: ["JO"], regions: [{ key: "JO-AM" }], cities: [{ key: "jo-amman", radius: 17, distance_unit: "kilometer" }] };
  const t = targetingFrom({ geo_locations: geo, targeting_automation: { advantage_audience: 1 } }, { audience: set.audience, placements: set.placements });
  assert.deepEqual(t.audience.locations.include.map((l) => [l.key, l.countryCode]), [["JO", "JO"], ["JO-AM", "JO"], ["city:jo-amman", "JO"]]);
  const out = targetingObject(t.audience, t.placements) as { geo_locations: { countries: string[]; cities: Array<{ key: string; radius: number; distance_unit: string }> } };
  assert.deepEqual(out.geo_locations.countries, ["JO"]);
  assert.deepEqual([out.geo_locations.cities[0]!.key, out.geo_locations.cities[0]!.radius, out.geo_locations.cities[0]!.distance_unit], ["jo-amman", 17, "kilometer"]);
});

test("Jordan's retail year: Ramadan, both Eids and White Friday instead of Black Friday and Christmas", () => {
  const names = (d: string) => jordanCalendar(d).events.join();
  assert.match(names("2027-02-08"), /^Ramadan$/);
  assert.match(names("2027-03-05"), /Eid al-Fitr shopping/);
  assert.equal(names("2027-03-09"), "Eid al-Fitr");
  assert.equal(names("2027-05-16"), "Eid al-Adha");
  assert.equal(names("2026-11-27"), "White Friday");
  assert.equal(names("2026-12-25"), "", "an ordinary day in Jordan");
  assert.ok(jordanCalendar("2027-03-05").demand > jordanCalendar("2027-02-15").demand && jordanCalendar("2027-03-09").demand < 1);
  const brand = asFullBrand(Object.values(world([["brand.add", BYO]]).s.brands)[0]!);
  const at = (calendar: "US" | "JO", d: string) => computeConditions({ ...brand, seasonality: { ...brand.seasonality, q4Sensitivity: 1, calendar } }, d, undefined);
  assert.ok(at("JO", "2027-03-05").meta.cpmIndex > at("US", "2027-03-05").meta.cpmIndex);
  assert.ok(at("US", "2026-12-10").demandIndex > at("JO", "2026-12-10").demandIndex);
});

test("Meta radius limits depend on the location type, and a circle over the border counts Jordan only", () => {
  const w = world([["brand.add", BYO]]);
  const accountId = w.ok<{ id: string }>("account.create", { platform: "meta", name: "JO", brandId: "jo-shop" }).id;
  const { adSetId } = w.ok<{ adSetId: string }>("meta.campaign.createWithChildren", { accountId, asDraft: true, campaign: { name: "حدود", objective: "OUTCOME_TRAFFIC" }, adSet: {} });
  const problems = (loc: object, special: string[] = [], find = "Radius must be") => {
    const saved = w.s.meta.adSets[adSetId]!.audience;
    const v = { ...saved, locations: { ...saved.locations, include: [normalizeGeo(loc as never)], exclude: [] } };
    const out: SimError[] = [];
    validateAudience({ state: w.s, ctx: { actor: "ui" }, mode: "draft", now: w.s.now } as never, v, { accountId, specialAdCategories: special, specialAdCategoryCountries: [] } as never, out);
    return out.filter((e) => JSON.stringify(e).includes(find)).length;
  };
  for (const [key, radius, radiusUnit, bad] of [
    ["city:jo-amman", 16, "kilometer", 1], ["city:jo-amman", 17, "kilometer", 0], ["city:jo-amman", 80, "kilometer", 0], ["city:jo-amman", 81, "kilometer", 1], ["city:jo-amman", 9, "mile", 1], ["city:jo-amman", 10, "mile", 0],
    ["city:2357536", 3, "mile", 0], // Austin: the original US scenario keeps working
    ["pin:31.95,35.91", 0.5, "kilometer", 1], ["pin:31.95,35.91", 1, "kilometer", 0], ["pin:31.95,35.91", 80, "kilometer", 0], ["pin:31.95,35.91", 81, "kilometer", 1],
  ] as const) assert.equal(problems({ key, radius, radiusUnit }), bad, `${key} ${radius} ${radiusUnit}`);
  // Housing, employment and financial ads have their own minimum: 15 mi / 25 km in the US, 10 mi / 15 km in Europe, none known for Jordan.
  for (const [loc, unit, below, at] of [
    [{ key: "pin:40.7,-74", countryCode: "US" }, "mile", 14, 15], [{ key: "pin:40.7,-74", countryCode: "US" }, "kilometer", 24, 25],
    [{ key: "pin:52.5,13.4", countryCode: "DE" }, "mile", 9, 10], [{ key: "pin:52.5,13.4", countryCode: "DE" }, "kilometer", 14, 15],
  ] as const) {
    assert.equal(problems({ ...loc, radius: below, radiusUnit: unit }, ["HOUSING"], "must include a radius"), 1, `${loc.countryCode} ${below} ${unit}`);
    assert.equal(problems({ ...loc, radius: at, radiusUnit: unit }, ["HOUSING"], "must include a radius"), 0, `${loc.countryCode} ${at} ${unit}`);
  }
  assert.equal(problems({ key: "city:jo-amman", radius: 17, radiusUnit: "kilometer" }, ["HOUSING"], "must include a radius"), 0);
  assert.equal(problems({ key: "city:jo-amman", radius: 16, radiusUnit: "kilometer" }, ["HOUSING"]), 1, "the ordinary city range still applies");
  for (const key of ["JO", "JO-AM", "zip:10001"]) assert.equal(normalizeGeo({ key, radius: 20, radiusUnit: "kilometer" } as never).radius, null, `${key} has no radius`);
  // Irbid is about 20 km from Syria. 80 km around it reaches Damascus's suburbs on the map; the estimate stays inside Jordan.
  const irbid = normalizeGeo({ key: "pin:32.556,35.85", radius: 80, radiusUnit: "kilometer" } as never);
  assert.equal(irbid.countryCode, "JO");
  assert.ok(jordanShareInRadius(32.556, 35.85, 80) <= 1);
  assert.equal(jordanShareInRadius(33.51, 36.29, 40), 0, "Damascus holds no Jordan audience");
});

test("radius targets: a pin in Amman is in Jordan, bigger circles reach more people, and Search delivery follows", () => {
  const w = world([["brand.add", BYO]]);
  const accountId = w.ok<{ id: string }>("account.create", { platform: "meta", name: "JO", brandId: "jo-shop" }).id;
  const { adSetId } = w.ok<{ adSetId: string }>("meta.campaign.createWithChildren", { accountId, asDraft: true, campaign: { name: "نطاق", objective: "OUTCOME_TRAFFIC" }, adSet: { audience: { locations: { include: [{ key: "pin:31.95,35.91", radius: 10, radiusUnit: "kilometer" }], exclude: [{ key: "city:jo-irbid" }] } } } });
  const loc = w.s.meta.adSets[adSetId]!.audience.locations;
  assert.deepEqual([loc.include[0]!.countryCode, loc.include[0]!.type, loc.exclude[0]!.key], ["JO", "pin", "city:jo-irbid"]);
  const pin = (km: number) => jordanShareInRadius(31.95, 35.91, km);
  assert.ok(pin(2) < pin(10) && pin(10) < pin(80), `${pin(2)} ${pin(10)} ${pin(80)}`);
  assert.ok(pin(1) > 0 && pin(1) < pin(2), `${pin(1)}`);
  assert.ok(pin(2) > 0 && pin(80) <= 1);
  assert.equal(jordanShareInRadius(40.7, -74, 50), 0, "New York");
  assert.equal(isJordanPoint(31.95, 35.91), true);
  assert.equal(isJordanPoint(40.7, -74), false);
});
