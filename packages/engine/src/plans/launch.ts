// Builds a plan's two campaigns with the engine's own commands, exactly like the wizards or the API would: a brand whose
// market profile carries the scenario's hypotheses, one ad account per platform, then one campaign each.
import { addDays, localDateOf, zonedStartOfDay } from "../core/time.ts";
import { fail, type SimState } from "../core/types.ts";
import { buildMetaProfile } from "../market/build.ts";
import { OBJECTIVE_FACTORS, VERTICALS } from "../market/benchmarks.ts";
import { ALL_LOCATIONS } from "../meta/spec/targeting.ts";
import { googleAccount, metaAccount } from "../scenarios/kit.ts";
import { worldCommand, worldQuery } from "../scenarios/runtime.ts";
import type { SetupWorld } from "../scenarios/types.ts";
import { PLAN_LOCATIONS } from "./schema.ts";
import type { CampaignPlan, PlanAsset, PlanLaunch, PlanScenarioId } from "./types.ts";

export const PLAN_TIMEZONE = "Asia/Amman";
const VERTICAL = "ecommerce_general" as const;
const r2 = (n: number) => Math.round(n * 100) / 100;
const cap = (n: number, hi = 0.95) => Math.min(hi, Math.max(0.0001, n));

const PLACEHOLDER = {
  square: { src: "/brands/_generic/not-uploaded-square.svg", width: 1200, height: 1200 },
  landscape: { src: "/brands/_generic/not-uploaded-landscape.svg", width: 1200, height: 628 },
} as const;
const PLACEHOLDER_NAME = "PLACEHOLDER - no approved asset uploaded";

/** The market profile the platforms deliver against, set so the engine's baseline equals the scenario's hypotheses. */
export function planBrand(plan: CampaignPlan, scenario: PlanScenarioId, id: string) {
  const { inputs } = plan;
  const a = plan.scenarios[scenario];
  const v = VERTICALS[VERTICAL];
  const obj = OBJECTIVE_FACTORS[inputs.meta.objective];
  const places = ALL_LOCATIONS.filter((l) => inputs.locations.includes(l.key));
  const locationCpm = places.reduce((s, l) => s + l.cpmIndex, 0) / places.length;
  const s = a.googleSearch;
  const dg = a.googleDemandGen;
  return {
    id,
    name: inputs.brandName,
    source: "byo" as const,
    vertical: VERTICAL,
    description: inputs.productDescription || inputs.productName,
    website: inputs.website,
    aov: inputs.orderValue,
    identity: { timezone: PLAN_TIMEZONE, pageName: inputs.brandName, businessName: inputs.brandName },
    economics: { grossMargin: inputs.grossMargin },
    funnel: { metaCvr: cap(a.meta.cvr / obj.cvrMult), searchCvr: cap(s.cvr) },
    // The bundled verticals follow the US retail calendar (Black Friday, December peaks). The hypotheses are typed in for
    // this flight in Jordan, so no other season is applied on top of them.
    seasonality: { monthly: Array.from({ length: 12 }, () => 1), q4Sensitivity: 0 },
    meta: buildMetaProfile({ vertical: VERTICAL, countries: ["JO"], cpmMult: a.meta.cpm / (v.meta.cpm * obj.cpmMult * locationCpm), ctrMult: a.meta.ctr / (v.meta.ctr * obj.ctrMult) }),
    catalog: [{ sku: `PLAN-${inputs.code}`.slice(0, 50), title: inputs.productName, description: inputs.productDescription, price: inputs.orderValue, margin: inputs.grossMargin }],
    google: {
      locationCode: 2400,
      locationName: "Jordan",
      languageCode: "ar",
      keywords: inputs.google.keywords.map((k) => ({ text: k.text, monthlyVolume: Math.max(1, Math.round(s.monthlySearches * k.share)), highTopBid: r2(s.cpc), lowTopBid: r2(Math.max(0.01, s.cpc * 0.3)), expectedCtr: cap(s.ctr), cvrMult: 1, lpRelevance: 0.9, branded: false })),
      demandGen: { cpm: dg.cpm, ctr: dg.ctr, cvr: dg.cvr },
    },
  };
}

function placeWorld(state: SimState, refs: Record<string, string>): SetupWorld {
  const world: SetupWorld = {
    state,
    refs,
    cmd<T>(type: string, payload?: unknown): T {
      const r = worldCommand<T>(state, type, payload ?? {}, "scenario");
      if (!r.ok) fail({ ...r.error!, message: `${type}: ${r.error!.message}` });
      return r.data as T;
    },
    tryCmd<T>(type: string, payload?: unknown) {
      const r = worldCommand<T>(state, type, payload ?? {}, "scenario");
      return { ok: r.ok, data: r.data, error: r.error };
    },
    q: <T,>(name: string, params?: unknown): T => worldQuery<T>(state, name, params ?? {}),
    advanceHours: () => fail({ code: "not_allowed", message: "A plan launch can't move the clock." }),
    advanceDays: () => fail({ code: "not_allowed", message: "A plan launch can't move the clock." }),
    ref: (n) => refs[n] ?? fail({ code: "internal", message: `Unknown ref ${n}` }),
  };
  return world;
}

const ratioIs = (a: PlanAsset, want: number, tol: number) => Math.abs(a.width / a.height - want) / want <= tol;

/** Google only takes exact shapes; uploads that don't fit are reported by `assetFit`, never cropped silently. */
export function googleFieldFor(a: PlanAsset): "MARKETING_IMAGE" | "SQUARE_MARKETING_IMAGE" | "PORTRAIT_MARKETING_IMAGE" | "LOGO" | null {
  if (a.role === "logo") return ratioIs(a, 1, 0.01) && a.width >= 128 ? "LOGO" : null;
  if (ratioIs(a, 1.91, 0.01) && a.width >= 600 && a.height >= 314) return "MARKETING_IMAGE";
  if (ratioIs(a, 1, 0.01) && a.width >= 300) return "SQUARE_MARKETING_IMAGE";
  if (ratioIs(a, 0.8, 0.01) && a.width >= 480 && a.height >= 600) return "PORTRAIT_MARKETING_IMAGE";
  return null;
}
export const fitsMeta = (a: PlanAsset): boolean => a.role !== "logo" && a.width >= 600 && a.height >= 600;

/** Create the brand, accounts and campaigns in `state` (mutated in place). */
export function launchPlan(state: SimState, plan: CampaignPlan, scenario: PlanScenarioId, launchId: string): PlanLaunch {
  const { inputs } = plan;
  const today = localDateOf(state.now, PLAN_TIMEZONE);
  const startDate = inputs.startDate ?? addDays(today, 1);
  if (startDate < today) fail({ code: "invalid_parameter", field: "inputs.startDate", message: `Start date can't be in the past. Today in the simulator is ${today} (Amman).` });
  const endDate = addDays(startDate, inputs.days - 1);
  const places = PLAN_LOCATIONS.filter((p) => inputs.locations.includes(p.metaKey!));
  const w = placeWorld(state, {});

  w.refs.brand = w.cmd<{ id: string }>("brand.add", { brand: planBrand(plan, scenario, launchId) }).id;
  // Funds sit above the budget on purpose: what stops spending must be the campaign budget, not an empty account.
  const funds = (b: number) => Math.max(200, r2(b * 2));
  const label = `${inputs.brandName} - ${inputs.code}`.slice(0, 90);

  // ---- Meta
  const metaStep = metaAccount({ name: label, funds: funds(inputs.budgets.meta), images: false });
  if ("run" in metaStep) metaStep.run(w);
  const metaAccountId = w.ref("meta");
  const uploads = plan.assets.filter(fitsMeta).slice(0, 5);
  const media = (uploads.length ? uploads : [{ ...PLACEHOLDER.square, name: PLACEHOLDER_NAME, bytes: 2000 }]).map((a) => ({
    name: a.name,
    hash: w.cmd<{ hash: string }>("meta.media.uploadImage", { accountId: metaAccountId, name: a.name, src: a.src, width: a.width, height: a.height, bytes: a.bytes }).hash,
  }));
  const metaAd = (m: { name: string; hash: string }) => ({
    name: `${inputs.productName} - ${m.name}`.slice(0, 200),
    creative: { media: [{ kind: "image", id: m.hash }], primaryTexts: inputs.meta.primaryTexts, headlines: inputs.meta.headlines, descriptions: inputs.meta.descriptions, callToAction: inputs.meta.callToAction, destination: { url: inputs.website } },
  });
  const sales = inputs.meta.objective === "OUTCOME_SALES";
  const adv = inputs.meta.advantageAudience;
  const metaIds = w.cmd<{ campaignId: string; adSetId: string }>("meta.campaign.createWithChildren", {
    accountId: metaAccountId,
    asDraft: false,
    campaign: { name: inputs.name, objective: inputs.meta.objective, advantagePlusSetup: false, advantageCampaignBudget: false },
    adSet: {
      name: `${inputs.productName} - ${places.map((p) => p.name).join(", ")}`.slice(0, 200),
      conversionLocation: "WEBSITE",
      performanceGoal: sales ? "OFFSITE_CONVERSIONS" : "LINK_CLICKS",
      ...(sales ? { conversionEvent: { datasetId: w.ref("metaDataset"), eventName: "Purchase" } } : {}),
      budget: { type: "LIFETIME", amount: inputs.budgets.meta },
      schedule: { startTime: startDate === today ? state.now : zonedStartOfDay(startDate, PLAN_TIMEZONE), endTime: zonedStartOfDay(addDays(endDate, 1), PLAN_TIMEZONE) },
      audience: {
        advantageAudience: adv,
        ageMin: inputs.meta.ageMin,
        ageMax: inputs.meta.ageMax,
        ...(adv ? { minAgeControl: Math.min(25, inputs.meta.ageMin) } : {}),
        // Meta's smallest city radius: 17 km (Marketing API "Basic targeting", updated 2026-02-19).
        locations: { include: places.map((p) => ({ key: p.metaKey!, ...(p.type === "City" ? { radius: 17, radiusUnit: "kilometer" } : {}) })) },
      },
    },
    ad: metaAd(media[0]!),
  });
  for (const m of media.slice(1)) w.cmd("meta.ad.create", { adSetId: metaIds.adSetId, asDraft: false, ...metaAd(m) });

  // ---- Google
  const googleStep = googleAccount({ name: label, funds: funds(inputs.budgets.google), conversions: [{ key: "purchase", name: "Purchase", category: "PURCHASE", value: inputs.orderValue }] });
  if ("run" in googleStep) googleStep.run(w);
  const customerId = w.ref("google");
  const toImage = (a: { src: string; width: number; height: number; name: string }) => ({ width: a.width, height: a.height, fileSizeBytes: 150_000, mimeType: a.src.startsWith("data:image/jpeg") ? "image/jpeg" : "image/png", alt: a.name, dataUrl: a.src });
  const fitted = plan.assets.flatMap((a) => {
    const fieldType = googleFieldFor(a);
    return fieldType ? [{ fieldType, image: toImage(a) }] : [];
  });
  const search = inputs.google.type === "SEARCH";
  let usedGooglePlaceholder = false;
  let body: Record<string, unknown>;
  if (search) {
    const extra = fitted.filter((f) => f.fieldType === "MARKETING_IMAGE" || f.fieldType === "SQUARE_MARKETING_IMAGE");
    body = {
      networkSettings: { targetGoogleSearch: true, targetSearchNetwork: false, targetContentNetwork: false },
      search: { aiMax: { enabled: false } },
      adGroups: [
        {
          name: inputs.productName,
          keywordText: inputs.google.keywords.map((k) => `[${k.text}]`).join("\n"),
          ads: [{ type: "RESPONSIVE_SEARCH_AD", finalUrls: [inputs.website], headlines: inputs.google.headlines.map((text) => ({ text })), descriptions: inputs.google.descriptions.map((text) => ({ text })) }],
        },
      ],
      ...(extra.length ? { assets: extra.map((f) => ({ fieldType: "AD_IMAGE", data: { type: "IMAGE", image: f.image } })) } : {}),
    };
  } else {
    const need = (fieldType: "MARKETING_IMAGE" | "SQUARE_MARKETING_IMAGE", p: { src: string; width: number; height: number }) => {
      const own = fitted.filter((f) => f.fieldType === fieldType);
      if (own.length) return own;
      usedGooglePlaceholder = true;
      return [{ fieldType, image: toImage({ ...p, name: PLACEHOLDER_NAME }) }];
    };
    const logos = fitted.filter((f) => f.fieldType === "LOGO");
    if (!logos.length) usedGooglePlaceholder = true;
    body = {
      networkSettings: { targetGoogleSearch: false, targetSearchNetwork: false, targetContentNetwork: true, targetYouTube: true },
      languages: [],
      demandGen: { merchant: null, adGroupLevelTargeting: true },
      adGroups: [
        {
          name: inputs.productName,
          type: "DEMAND_GEN",
          optimizedTargeting: true,
          ads: [
            {
              type: "DEMAND_GEN_MULTI_ASSET_AD",
              finalUrls: [inputs.website],
              businessName: inputs.brandName,
              headlines: inputs.google.headlines.slice(0, 5).map((text) => ({ text })),
              descriptions: inputs.google.descriptions.map((text) => ({ text })),
              images: [...need("MARKETING_IMAGE", PLACEHOLDER.landscape), ...need("SQUARE_MARKETING_IMAGE", PLACEHOLDER.square), ...fitted.filter((f) => f.fieldType === "PORTRAIT_MARKETING_IMAGE"), ...(logos.length ? logos : [{ fieldType: "LOGO", image: toImage({ ...PLACEHOLDER.square, name: PLACEHOLDER_NAME }) }])],
            },
          ],
        },
      ],
    };
  }
  const googleCampaignId = w.cmd<{ id: string }>("google.campaign.create", {
    customerId,
    type: inputs.google.type,
    objective: "SALES",
    name: inputs.name,
    budget: { totalAmount: inputs.budgets.google },
    startDate,
    endDate,
    bidding: { type: "MAXIMIZE_CLICKS" },
    locations: places.map((p) => ({ geoTargetConstantId: p.googleId! })),
    geoTargetTypeSetting: { positiveGeoTargetType: "PRESENCE", negativeGeoTargetType: "PRESENCE" },
    ...body,
  }).id;

  return { id: launchId, scenario, launchedAt: state.now, startDate, endDate, brandId: w.refs.brand, metaAccountId, metaCampaignId: metaIds.campaignId, googleAccountId: customerId, googleCampaignId, usedPlaceholder: !uploads.length || usedGooglePlaceholder };
}
