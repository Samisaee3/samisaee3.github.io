// Generic test plan: a made-up product, Jordan, 14 days, $105 lifetime per platform. EVERY VALUE IS A PLACEHOLDER to edit:
// the copy, order value, margin, keywords, search volume and every rate are hypotheses for trying the simulator, not market
// data, benchmarks or forecasts from Google or Meta. The website is example.com and no brand asset is bundled.
import type { PlanInputs, PlanScenarioId, ScenarioAssumptions } from "./types.ts";

export const EXAMPLE_INPUTS: PlanInputs = {
  code: "TEST-1",
  name: "حملة اختبار - الأردن",
  brandName: "متجر تجريبي",
  productName: "منتج تجريبي",
  productDescription: "وصف عام لأغراض الاختبار. استبدله بوصف منتجك.",
  website: "https://example.com/product",
  orderValue: 14,
  grossMargin: 0.45,
  locations: ["JO"],
  startDate: null,
  days: 14,
  budgets: { meta: 105, google: 105 },
  meta: {
    // $7.50 a day can't buy the ~50 weekly purchases Meta's learning phase looks for, so the example optimizes for clicks.
    objective: "OUTCOME_TRAFFIC",
    primaryTexts: ["نص تجريبي أول للإعلان. استبدله بنصك.", "نص تجريبي ثانٍ للمقارنة."],
    headlines: ["عنوان تجريبي", "عنوان بديل للاختبار"],
    descriptions: ["وصف قصير تجريبي"],
    callToAction: "SHOP_NOW",
    ageMin: 18,
    ageMax: 65,
    advantageAudience: true,
  },
  google: {
    type: "SEARCH",
    headlines: ["متجر تجريبي في الأردن", "تسوّق المنتج من الموقع", "توصيل داخل المحافظات", "اطلب بخطوات بسيطة"],
    descriptions: ["وصف تجريبي أول لإعلان البحث. استبدله بوصفك.", "وصف تجريبي ثانٍ يظهر مع العناوين السابقة."],
    keywords: [
      { text: "سماعات لاسلكية", share: 0.35 },
      { text: "سعر سماعات لاسلكية", share: 0.2 },
      { text: "شراء سماعات لاسلكية", share: 0.2 },
      { text: "سماعات لاسلكية في الأردن", share: 0.15 },
      { text: "wireless headphones", share: 0.1 },
    ],
  },
};

export const EXAMPLE_SCENARIOS: Record<PlanScenarioId, ScenarioAssumptions> = {
  conservative: {
    meta: { cpm: 3, ctr: 0.008, cvr: 0.006 },
    googleSearch: { monthlySearches: 1500, impressionShare: 0.5, cpc: 0.35, ctr: 0.04, cvr: 0.01 },
    googleDemandGen: { cpm: 3, ctr: 0.006, cvr: 0.004 },
  },
  base: {
    meta: { cpm: 2, ctr: 0.012, cvr: 0.012 },
    googleSearch: { monthlySearches: 4000, impressionShare: 0.6, cpc: 0.22, ctr: 0.06, cvr: 0.02 },
    googleDemandGen: { cpm: 2, ctr: 0.009, cvr: 0.008 },
  },
  optimistic: {
    meta: { cpm: 1.4, ctr: 0.018, cvr: 0.02 },
    googleSearch: { monthlySearches: 9000, impressionShare: 0.7, cpc: 0.14, ctr: 0.09, cvr: 0.035 },
    googleDemandGen: { cpm: 1.4, ctr: 0.013, cvr: 0.014 },
  },
};
