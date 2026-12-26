// Campaign plans: editable briefs with hypotheses, uploads, one-click launch on both simulated platforms, dry runs and a
// separate log of real results. See docs/jordan-campaign-lab.md. OWNER: Jordan campaign lab (fork addition, 2026-12-25).
import { z } from "zod";
import { defineCommand, defineQuery, fail, type SimState, type SimSystem } from "../core/types.ts";
import { deepMerge, deepPartial } from "../market/brand-schema.ts";
import { EXAMPLE_INPUTS, EXAMPLE_SCENARIOS } from "./example.ts";
import { forecastScenario, toNumbers } from "./forecast.ts";
import { fitsMeta, googleFieldFor, launchPlan, PLAN_TIMEZONE } from "./launch.ts";
import { LAG_DAYS, launchResults, simulatePlan } from "./results.ts";
import { MAX_ASSETS, PLAN_LOCATIONS, zActualInput, zPlanAsset, zPlanInputs, zScenarios } from "./schema.ts";
import type { CampaignPlan, PlanScenarioId } from "./types.ts";

export type * from "./types.ts";
export type { PlanNumbers, PlatformForecast } from "./forecast.ts";
export type { PlatformResult } from "./results.ts";
export { EXAMPLE_INPUTS, EXAMPLE_SCENARIOS, forecastScenario, fitsMeta, googleFieldFor, LAG_DAYS, launchResults, MAX_ASSETS, PLAN_LOCATIONS, PLAN_TIMEZONE, simulatePlan };
export const PLAN_SCENARIOS = ["conservative", "base", "optimistic"] as const satisfies readonly PlanScenarioId[];

const planId = z.string().min(1).describe("Plan id from plan.create.");
const scenario = z.enum(PLAN_SCENARIOS);
const MAX_PLANS = 20;

const getPlan = (s: SimState, id: string): CampaignPlan => s.plans?.[id] ?? fail({ code: "not_found", field: "planId", message: `Campaign plan ${id} doesn't exist.` });

/** Merge a deep-partial patch onto validated data and validate the whole again, so rules across fields always hold. */
function patched<T>(schema: z.ZodType<T>, base: T, patch: unknown, field: string): T {
  const r = schema.safeParse(deepMerge(base, patch));
  if (r.success) return r.data;
  const issue = r.error.issues[0];
  const path = [field, ...(issue?.path ?? [])].join(".");
  return fail({ code: "invalid_parameter", title: "Invalid parameter", field: path, message: `Invalid parameter: ${path}: ${issue?.message ?? "unknown"}` });
}

function summary(p: CampaignPlan) {
  return { id: p.id, code: p.inputs.code, name: p.inputs.name, locations: p.inputs.locations, days: p.inputs.days, budgets: p.inputs.budgets, assets: p.assets.length, launches: p.launches, actuals: p.actuals.length, updatedAt: p.updatedAt };
}

export const plansSystem: SimSystem = {
  id: "plans",
  commands: [
    defineCommand({
      type: "plan.create",
      description: 'Create a campaign plan from a generic test example (made-up product, Jordan, 14 days, $105 lifetime per platform; every value is an editable placeholder). Pass `inputs` / `scenarios` to override any field. Returns {id}. Nothing is launched.',
      schema: z.object({ inputs: deepPartial(zPlanInputs).optional(), scenarios: deepPartial(zScenarios).optional() }),
      handler(draft, p, ctx) {
        draft.plans ??= {};
        if (Object.keys(draft.plans).length >= MAX_PLANS) fail({ code: "limit_exceeded", message: `A workspace can hold up to ${MAX_PLANS} campaign plans.` });
        const id = `plan_${ctx.nextId("plan")}`;
        draft.plans[id] = {
          id,
          createdAt: ctx.now,
          updatedAt: ctx.now,
          inputs: patched(zPlanInputs, structuredClone(EXAMPLE_INPUTS), p.inputs, "inputs"),
          scenarios: patched(zScenarios, structuredClone(EXAMPLE_SCENARIOS), p.scenarios, "scenarios"),
          assets: [],
          launches: [],
          actuals: [],
        };
        ctx.ref(id);
        return { id };
      },
    }),
    defineCommand({
      type: "plan.update",
      description: "Edit a plan's inputs or scenario hypotheses. Objects merge field by field, lists are replaced. Campaigns already launched don't change: edit those in Ads Manager / Google Ads, or launch the plan again.",
      schema: z.object({ planId, inputs: deepPartial(zPlanInputs).optional(), scenarios: deepPartial(zScenarios).optional() }),
      handler(draft, p, ctx) {
        const plan = getPlan(draft, p.planId);
        if (p.inputs) plan.inputs = patched(zPlanInputs, plan.inputs, p.inputs, "inputs");
        if (p.scenarios) plan.scenarios = patched(zScenarios, plan.scenarios, p.scenarios, "scenarios");
        plan.updatedAt = ctx.now;
        ctx.ref(plan.id);
        return { id: plan.id, inputs: plan.inputs };
      },
    }),
    defineCommand({
      type: "plan.addAsset",
      description: "Add one of your own images (JPG, PNG or WebP data URL under 200 KB) to a plan as a product photo, finished design or logo. Uploads start as 'unconfirmed'; only you can mark one approved. Returns {id, usableOn}.",
      schema: z.object({ planId, asset: zPlanAsset.omit({ id: true, approval: true }) }),
      handler(draft, p, ctx) {
        const plan = getPlan(draft, p.planId);
        if (plan.assets.length >= MAX_ASSETS) fail({ code: "limit_exceeded", field: "asset", message: `A plan can hold up to ${MAX_ASSETS} images.` });
        const asset = { ...p.asset, id: `asset_${ctx.nextId("planAsset")}`, approval: "unconfirmed" as const };
        plan.assets.push(asset);
        plan.updatedAt = ctx.now;
        return { id: asset.id, usableOn: { meta: fitsMeta(asset), google: googleFieldFor(asset) } };
      },
    }),
    defineCommand({
      type: "plan.updateAsset",
      description: "Rename a plan image, change its role, or record that you confirmed it is approved.",
      schema: z.object({ planId, assetId: z.string(), name: zPlanAsset.shape.name.optional(), role: zPlanAsset.shape.role.optional(), approval: zPlanAsset.shape.approval.optional() }),
      handler(draft, p, ctx) {
        const plan = getPlan(draft, p.planId);
        const a = plan.assets.find((x) => x.id === p.assetId) ?? fail({ code: "not_found", field: "assetId", message: "That image isn't in this plan." });
        if (p.name !== undefined) a.name = p.name;
        if (p.role !== undefined) a.role = p.role;
        if (p.approval !== undefined) a.approval = p.approval;
        plan.updatedAt = ctx.now;
      },
    }),
    defineCommand({
      type: "plan.removeAsset",
      description: "Remove an image from a plan. Ads already launched keep their copy.",
      schema: z.object({ planId, assetId: z.string() }),
      handler(draft, p, ctx) {
        const plan = getPlan(draft, p.planId);
        if (!plan.assets.some((x) => x.id === p.assetId)) fail({ code: "not_found", field: "assetId", message: "That image isn't in this plan." });
        plan.assets = plan.assets.filter((x) => x.id !== p.assetId);
        plan.updatedAt = ctx.now;
      },
    }),
    defineCommand({
      type: "plan.launch",
      description: "Build the plan in this workspace with paper money: a brand carrying the scenario's hypotheses, one simulated ad account per platform, a Meta campaign with a lifetime budget and a Google campaign with a campaign total budget. Nothing leaves the simulator. Returns the launch with campaign ids.",
      schema: z.object({ planId, scenario: scenario.default("base") }),
      handler(draft, p, ctx) {
        const plan = getPlan(draft, p.planId);
        if (draft.scenario?.status === "active" && !draft.scenario.sandbox) fail({ code: "not_allowed", message: "Finish or leave the guided scenario before launching a campaign plan." });
        if (plan.launches.length >= 20) fail({ code: "limit_exceeded", message: "This plan was launched 20 times. Create a new plan." });
        const launchId = `${plan.id.replace(/_/g, "-")}-${ctx.nextId("planLaunch")}`;
        const seq = draft.log.length;
        // worldCommand replaces the slices of the state it runs on, so write through `draft` and re-read the plan after.
        const launch = launchPlan(draft, structuredClone(plan), p.scenario, launchId);
        // One plan.launch entry stands for the setup commands: the log's sequence numbers must stay unique.
        draft.log.length = seq;
        const after = getPlan(draft, p.planId);
        after.launches.push(launch);
        after.updatedAt = ctx.now;
        for (const id of [launch.metaCampaignId, launch.googleCampaignId]) ctx.ref(id);
        return launch;
      },
    }),
    defineCommand({
      type: "plan.recordActual",
      description: "Type in results you read from a real platform (never fetched, never filled in by the simulator). They are stored apart from hypotheses and simulated results and don't influence either.",
      schema: z.object({ planId, actual: zActualInput }),
      handler(draft, p, ctx) {
        const plan = getPlan(draft, p.planId);
        if (p.actual.to < p.actual.from) fail({ code: "invalid_parameter", field: "actual.to", message: "End date must be on or after the start date." });
        if (p.actual.clicks > p.actual.impressions) fail({ code: "invalid_parameter", field: "actual.clicks", message: "Clicks can't be higher than impressions." });
        const id = `actual_${ctx.nextId("planActual")}`;
        plan.actuals.push({ ...p.actual, id, enteredAt: ctx.now });
        plan.updatedAt = ctx.now;
        return { id };
      },
    }),
    defineCommand({
      type: "plan.removeActual",
      description: "Delete a real-result entry you typed in.",
      schema: z.object({ planId, actualId: z.string() }),
      handler(draft, p) {
        const plan = getPlan(draft, p.planId);
        plan.actuals = plan.actuals.filter((x) => x.id !== p.actualId);
      },
    }),
    defineCommand({
      type: "plan.delete",
      description: "Delete a plan. Campaigns it launched stay in the simulated accounts.",
      schema: z.object({ planId }),
      handler(draft, p) {
        getPlan(draft, p.planId);
        delete draft.plans![p.planId];
      },
    }),
  ],
  queries: [
    defineQuery({
      name: "plan.list",
      description: "Campaign plans in this workspace.",
      schema: z.object({}),
      handler: (state) => Object.values(state.plans ?? {}).map(summary),
    }),
    defineQuery({
      name: "plan.get",
      description: "A plan's inputs, scenario hypotheses, assets (without image data), launches and typed-in real results.",
      schema: z.object({ planId }),
      handler(state, p) {
        const plan = getPlan(state, p.planId);
        return { ...plan, assets: plan.assets.map(({ src: _src, ...a }) => (void _src, { ...a, usableOn: { meta: fitsMeta({ ...a, src: "" }), google: googleFieldFor({ ...a, src: "" }) } })) };
      },
    }),
    defineQuery({
      name: "plan.forecast",
      description: "Arithmetic on the plan's hypotheses for each scenario (budget / CPM, clicks x conversion rate...). Not a platform forecast and not simulator output.",
      schema: z.object({ planId }),
      handler(state, p) {
        const plan = getPlan(state, p.planId);
        return { kind: "hypothesis" as const, scenarios: Object.fromEntries(PLAN_SCENARIOS.map((id) => [id, forecastScenario(plan, id)])) };
      },
    }),
    defineQuery({
      name: "plan.simulate",
      description: "Dry run: play the plan's whole flight through the real engine in a throwaway world and return both campaigns' results. The workspace isn't changed. Same plan, scenario and seed always give the same answer; other seeds show the spread.",
      schema: z.object({ planId, scenario: scenario.default("base"), seed: z.number().int().min(0).max(2 ** 31 - 1).default(73) }),
      handler: (state, p) => ({ kind: "simulated" as const, scenario: p.scenario, seed: p.seed, ...simulatePlan(state, getPlan(state, p.planId), p.scenario, p.seed) }),
    }),
    defineQuery({
      name: "plan.results",
      description: "Two separate lists: `simulated` results of the campaigns this plan launched here (as the simulated platforms report them now) and `actual` results you typed in, with totals per platform.",
      schema: z.object({ planId }),
      handler(state, p) {
        const plan = getPlan(state, p.planId);
        const total = (platform: "meta" | "google") => {
          const rows = plan.actuals.filter((a) => a.platform === platform);
          if (!rows.length) return null;
          const sum = (k: "spend" | "impressions" | "clicks" | "purchases" | "revenue") => rows.reduce((n, a) => n + a[k], 0);
          return toNumbers({ spend: sum("spend"), impressions: sum("impressions"), clicks: sum("clicks"), purchases: sum("purchases"), revenue: sum("revenue") }, plan.inputs.grossMargin);
        };
        return {
          simulated: plan.launches.map((l) => ({ kind: "simulated" as const, launch: l, ...launchResults(state, plan, l) })),
          actual: { kind: "actual" as const, enteredByUser: true, entries: plan.actuals, meta: total("meta"), google: total("google") },
        };
      },
    }),
  ],
};
