// Validation for campaign plans. Imports only zod and the location table, so core/portable.ts can check imported files.
import { z } from "zod";
import { JORDAN_PLACES } from "../market/jordan.ts";

/** Locations a plan can use: Jordan places that exist on both simulated platforms. */
export const PLAN_LOCATIONS = JORDAN_PLACES.filter((p) => p.googleId !== null && p.metaKey !== null);
const KEYS = PLAN_LOCATIONS.map((p) => p.metaKey!) as [string, ...string[]];

const name = z.string().trim().min(1).max(100);
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD").refine((d) => !Number.isNaN(Date.parse(d)) && new Date(d).toISOString().slice(0, 10) === d, "Enter a valid date");
const budget = z.number().min(1).max(1_000_000).refine((n) => Math.abs(n * 100 - Math.round(n * 100)) < 1e-6, "Use at most 2 decimals");
const text = (max: number) => z.string().trim().min(1).max(max);

export const zPlanInputs = z.strictObject({
  code: z.string().trim().min(1).max(20).describe('Your own campaign number or code.'),
  name: name.describe("Campaign name on both platforms (any language)."),
  brandName: z.string().trim().min(1).max(25).describe("Business name shown in the ads (Google's limit is 25 characters)."),
  productName: name,
  productDescription: z.string().trim().max(500),
  website: z.string().trim().max(300).regex(/^https?:\/\/[^\s/$.?#].[^\s]*$/i, "Enter a valid URL, starting with http:// or https://"),
  orderValue: z.number().positive().max(100_000).describe("Average order value in USD. Hypothesis."),
  grossMargin: z.number().min(0.01).max(1).describe("Gross margin, 0-1. Hypothesis."),
  locations: z.array(z.enum(KEYS)).min(1, "Add at least one location").max(20).refine((a) => new Set(a).size === a.length, "Each location can be added once").describe('"JO" for all of Jordan, "JO-AM" style governorates or "city:jo-amman" style cities.'),
  startDate: isoDate.nullable().describe("First day, in Amman time. null = the day after launch."),
  days: z.number().int().min(3).max(90).describe("Flight length. Google recommends at least 3 days for total budgets and allows up to 90."),
  budgets: z.strictObject({ meta: budget, google: budget }).describe("Lifetime (Meta) and campaign total (Google) budget in paper USD."),
  meta: z.strictObject({
    objective: z.enum(["OUTCOME_TRAFFIC", "OUTCOME_SALES"]),
    primaryTexts: z.array(text(2200)).min(1).max(5),
    headlines: z.array(text(255)).min(1).max(5),
    descriptions: z.array(text(255)).max(5),
    callToAction: z.enum(["SHOP_NOW", "LEARN_MORE", "ORDER_NOW", "GET_OFFER"]),
    ageMin: z.number().int().min(18).max(65),
    ageMax: z.number().int().min(18).max(65),
    advantageAudience: z.boolean(),
  }).refine((m) => m.ageMin <= m.ageMax, { message: "Maximum age must be at least the minimum age", path: ["ageMax"] }),
  google: z.strictObject({
    type: z.enum(["SEARCH", "DEMAND_GEN"]),
    headlines: z.array(text(30)).min(3).max(15),
    descriptions: z.array(text(90)).min(2).max(4),
    keywords: z.array(z.strictObject({ text: text(80), share: z.number().min(0.001).max(1).describe("Share of the scenario's monthly searches.") })).min(1).max(50),
  }),
});

const rate = z.number().min(0.0001).max(0.95);
export const zScenarioAssumptions = z.strictObject({
  meta: z.strictObject({ cpm: z.number().min(0.05).max(500), ctr: rate, cvr: rate }),
  googleSearch: z.strictObject({ monthlySearches: z.number().int().min(10).max(10_000_000), impressionShare: z.number().min(0.01).max(1), cpc: z.number().min(0.01).max(500), ctr: rate, cvr: rate }),
  googleDemandGen: z.strictObject({ cpm: z.number().min(0.05).max(500), ctr: rate, cvr: rate }),
});
export const zScenarios = z.strictObject({ conservative: zScenarioAssumptions, base: zScenarioAssumptions, optimistic: zScenarioAssumptions });

/** Same ceiling as the simulated Meta media library: 200 KB decoded. */
export const MAX_ASSET_SRC = Math.floor((200 * 1024) / 0.75);
export const MAX_ASSETS = 10;

export const zPlanAsset = z.strictObject({
  id: z.string().min(1).max(40),
  name: z.string().trim().min(1).max(200),
  role: z.enum(["product", "design", "logo"]).describe("product = product photo, design = finished ad design, logo = brand logo."),
  src: z.string().max(MAX_ASSET_SRC).regex(/^data:image\/(?:jpeg|png|webp);base64,/, "Upload a JPG or PNG image"),
  width: z.number().int().min(1).max(20_000),
  height: z.number().int().min(1).max(20_000),
  bytes: z.number().int().min(1),
  /** Only the user can say an asset is approved; uploads start unconfirmed. */
  approval: z.enum(["unconfirmed", "confirmed_by_user"]),
});

export const zActualInput = z.strictObject({
  platform: z.enum(["meta", "google"]),
  from: isoDate,
  to: isoDate,
  spend: z.number().min(0).max(10_000_000),
  impressions: z.number().int().min(0),
  clicks: z.number().int().min(0),
  purchases: z.number().min(0),
  revenue: z.number().min(0),
  source: z.string().trim().min(1).max(200).describe("Where the numbers were read, e.g. an Ads Manager export."),
});

const zLaunch = z.strictObject({
  id: z.string().min(1).max(40), scenario: z.enum(["conservative", "base", "optimistic"]), launchedAt: z.string(), startDate: isoDate, endDate: isoDate, brandId: z.string(),
  metaAccountId: z.string(), metaCampaignId: z.string(), googleAccountId: z.string(), googleCampaignId: z.string(), usedPlaceholder: z.boolean(),
});

export const zCampaignPlan = z.strictObject({
  id: z.string().min(1).max(40), createdAt: z.string(), updatedAt: z.string(), inputs: zPlanInputs, scenarios: zScenarios,
  assets: z.array(zPlanAsset).max(MAX_ASSETS), launches: z.array(zLaunch).max(20), actuals: z.array(zActualInput.extend({ id: z.string(), enteredAt: z.string() })).max(200),
});
