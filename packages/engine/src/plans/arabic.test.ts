// Arabic names, ad text and keywords through the real commands, policy review and keyword matching.
import { test } from "node:test";
import assert from "node:assert/strict";
import { apply, createRng, createWorkspace, makeExport, query, readWorkspaceExport, packState, unpackState } from "../index.ts";
import { foldSearch, searchScore } from "../core/search-text.ts";
import { generateVariants, getKeywordData, keywordSimilarity } from "../market/keywords.ts";
import { completeBrand, inferIntent } from "../market/complete.ts";
import { reviewAd } from "../policy/index.ts";

const google = (headlines: string[], descriptions = ["صوت واضح طوال اليوم", "اطلب عبر الموقع"]) => reviewAd({ platform: "google", headlines, descriptions, landingPage: { finalUrl: "https://example.com" } }, createRng(1));
const policies = (r: ReturnType<typeof google>) => r.findings.map((f) => f.policyId);

test("different Arabic headlines aren't 'repeated text' (every Arabic RSA used to be disapproved)", () => {
  const r = google(["سماعات الرأس", "اطلب الآن في الأردن", "توصيل داخل عمّان"]);
  assert.equal(r.decision, "approved", JSON.stringify(policies(r)));
});

test("real repetition is still caught, in Arabic and in English", () => {
  assert.ok(policies(google(["سماعات الرأس", "سماعات الرأس", "اطلب الآن"])).includes("google.editorial.repetition"), "same headline twice");
  assert.ok(policies(google(["عرض عرض عرض", "سماعات الرأس", "اطلب الآن"])).includes("google.editorial.repetition"), "word three times");
  assert.ok(policies(google(["اطلب الآن؟؟؟", "سماعات الرأس", "توصيل سريع"])).includes("google.editorial.punctuation"), "Arabic question marks");
  assert.ok(policies(google(["Buy buy now", "Fresh Deals", "Order Online"])).includes("google.editorial.repetition"));
  assert.equal(google(["Fresh Coffee Pods", "Order Online Today", "Fast Local Delivery"]).decision, "approved");
});

test("keyword variants of Arabic keywords are Arabic: no English plural s, no English waste words", () => {
  const v = generateVariants("سماعات الرأس", 0.9, { brandName: "x", local: false, phraseSuffixes: ["في الأردن"], wasteThemes: [] });
  assert.ok(v.length >= 4);
  for (const x of v) assert.doesNotMatch(x.query, /[a-z]/i, x.query);
  assert.ok(v.some((x) => x.query === "سماعات رأس"), "close variant without the article");
  assert.ok(generateVariants("running shoe", 0.9, { brandName: "x", local: false, phraseSuffixes: [], wasteThemes: [] }).every((x) => !/[\u0600-\u06ff]/.test(x.query)), "English keywords get no Arabic waste");
});

test("Arabic matching ignores the article, hamza and diacritics", () => {
  assert.equal(keywordSimilarity("سماعات الرأس", "سماعات رأس"), 1);
  assert.equal(foldSearch("إربد"), foldSearch("اربد"));
  assert.equal(foldSearch("عمّان"), foldSearch("عمان"));
  assert.ok(searchScore("الاردن", "Jordan", ["الأردن"]) > 3);
  assert.equal(inferIntent("سعر سماعات الرأس"), "transactional");
  assert.equal(inferIntent("كيف اختار سماعات"), "informational");
  const brand = completeBrand({ id: "b", name: "سنديانة", source: "byo", vertical: "ecommerce_general", aov: 10, website: "https://example.com", description: "", google: { locationCode: 2400, languageCode: "ar", keywords: [{ text: "سماعات الرأس", monthlyVolume: 500 }] } } as never);
  assert.equal(getKeywordData(brand, "سماعات سنديانة").branded, true, "Arabic brand names are recognized in searches");
  assert.equal(getKeywordData(brand, "سماعات الرأس").branded, false);
});

test("Arabic names and text survive commands, packing, JSON export and import byte for byte", () => {
  let s = createWorkspace({ seed: 4 });
  const ok = <T,>(type: string, payload: unknown) => {
    const r = apply<T>(s, { type, payload, actor: "api" });
    assert.ok(r.ok, `${type}: ${JSON.stringify(r.error)}`);
    s = r.state;
    return r.data as T;
  };
  ok("settings.update", { chaosLevel: 0 });
  const name = "حملة اختبار – سماعات الرأس (الأردن) إصدار ١";
  const { id } = ok<{ id: string }>("plan.create", { inputs: { name, brandName: "متجري" } });
  const l = ok<{ metaCampaignId: string; googleCampaignId: string }>("plan.launch", { planId: id });
  for (const copy of [readWorkspaceExport(JSON.parse(JSON.stringify(makeExport(s, "2026-12-25T00:00:00.000Z")))), unpackState(JSON.parse(JSON.stringify(packState(s))))]) {
    assert.equal(copy.meta.campaigns[l.metaCampaignId]!.name, name);
    assert.equal(copy.google.campaigns[l.googleCampaignId]!.name, name);
    assert.deepEqual(copy.plans, s.plans);
    assert.deepEqual(Object.values(copy.meta.ads).map((a) => a.creative.primaryTexts), Object.values(s.meta.ads).map((a) => a.creative.primaryTexts));
  }
  assert.ok(query<Array<{ name: string }>>(s, "google.campaigns.list", { customerId: Object.values(s.accounts).find((a) => a.platform === "google")!.id }).length >= 1);
});
