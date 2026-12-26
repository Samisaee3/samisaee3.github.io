// Jordan in the Google campaign wizard: presets, defaults, radius targets and the retired Search language setting.
import { test } from "node:test";
import assert from "node:assert/strict";
import { apply, createWorkspace, type SimState } from "@paperbid/engine";
import { applyType, buildCampaignPayload, initialDraft, locationsPayload, radiusError, radiusSelection } from "./wizard.ts";
import { campaignSettingsCommands, campaignToDraft } from "./convert.ts";

const today = "2026-11-30";
const JO = { locationCode: 2400, languageCode: "ar" };

test("a Jordan business starts on Jordan and Arabic; everyone else still starts on the United States", () => {
  assert.deepEqual(locationsPayload(initialDraft({ today, market: JO })).locations, [{ geoTargetConstantId: 2400 }]);
  assert.deepEqual(initialDraft({ today, market: JO }).languages, [1019, 1000]);
  assert.deepEqual(locationsPayload(initialDraft({ today, market: { locationCode: 9197682 } })).locations, [{ geoTargetConstantId: 9197682 }]);
  for (const market of [undefined, null, { locationCode: 2840 }, { locationCode: 1026481 }]) assert.deepEqual(locationsPayload(initialDraft({ today, market })).locations, [{ geoTargetConstantId: 2840 }]);
});

test("Search sends no language criteria; Demand Gen still does", () => {
  const p = (type: "SEARCH" | "DEMAND_GEN") => buildCampaignPayload(applyType({ ...initialDraft({ today, market: JO }), objective: "SALES", name: "x" }, type), { customerId: "1" });
  assert.deepEqual([p("SEARCH").languages, p("DEMAND_GEN").languages], [[], [1019, 1000]]);
});

test("radius targets accept Arabic commas and refuse unusable input", () => {
  assert.deepEqual(radiusSelection("31.95, 35.91", "10", "KILOMETERS", [])!.proximity, { lat: 31.95, lng: 35.91, radius: 10, radiusUnits: "KILOMETERS" });
  assert.ok(radiusSelection("31.95، 35.91", "10", "MILES", []));
  for (const [p, r] of [["Amman", "10"], ["95, 10", "10"], ["31, 35", "0"], ["31, 35", "9000"]]) assert.equal(radiusSelection(p!, r!, "MILES", []), null, `${p} ${r}`);
  assert.equal(radiusSelection("31.95, 35.91", "0.5", "KILOMETERS", []), null);
  assert.match(radiusError("0.5", "KILOMETERS")!, /between 1 and 800 km/);
  assert.equal(radiusSelection("31.95, 35.91", "1", "KILOMETERS", [])!.proximity!.radius, 1);
  assert.equal(radiusError("1", "KILOMETERS"), null);
});

test("Jordan and a radius target publish, load back into the settings editor, and survive an edit", () => {
  let s: SimState = createWorkspace({ seed: 3 });
  const ok = <T,>(type: string, payload: unknown): T => {
    const r = apply<T>(s, { type, payload, actor: "api" });
    assert.ok(r.ok, `${type}: ${JSON.stringify(r.error)}`);
    s = r.state;
    return r.data as T;
  };
  ok("settings.update", { chaosLevel: 0 });
  ok("brand.addFictional", { templateId: "northloop" });
  const customerId = ok<{ id: string }>("account.create", { platform: "google", name: "حساب اختبار", brandId: "northloop" }).id;
  const radius = radiusSelection("31.95, 35.91", "10", "KILOMETERS", [])!;
  const create = (name: string, locations: object) =>
    ok<{ id: string }>("google.campaign.create", {
      customerId, type: "SEARCH", objective: "SALES", name, budget: { amount: 20 }, bidding: { type: "MAXIMIZE_CLICKS" }, ...locations,
      adGroups: [{ name: "مجموعة", keywordText: "سماعات", ads: [{ type: "RESPONSIVE_SEARCH_AD", finalUrls: ["https://example.com"], headlines: ["عنوان أول", "عنوان ثانٍ", "عنوان ثالث"], descriptions: ["وصف أول", "وصف ثانٍ"] }] }],
    }).id;
  const a = create("حملة الأردن", locationsPayload({ ...initialDraft({ today }), locationPreset: "JO" }));
  assert.equal(campaignToDraft(s.google.campaigns[a]!, s.google, today).locationPreset, "JO");
  const b = create("حملة نطاق", locationsPayload({ ...initialDraft({ today }), locationPreset: "CUSTOM", locations: [radius] }));
  const before = campaignToDraft(s.google.campaigns[b]!, s.google, today);
  assert.deepEqual(before.locations.map((l) => l.proximity), [radius.proximity]);
  assert.equal(before.name, "حملة نطاق");
  const after = { ...before, locations: [...before.locations, { id: 9069823, name: "Irbid Governorate,Jordan", negative: false }] };
  for (const c of campaignSettingsCommands(s.google.campaigns[b]!, before, after)) ok(c.type, c.payload);
  const kinds = Object.values(s.google.campaignCriteria).filter((x) => x.campaignId === b && (x.target.kind === "LOCATION" || x.target.kind === "PROXIMITY")).map((x) => x.target.kind);
  assert.deepEqual(kinds.sort(), ["LOCATION", "PROXIMITY"], "adding a place used to drop the radius target");
});
