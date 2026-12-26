// Campaign plans (added 2026-12-25): an editable brief that launches the same campaign on both simulated platforms.
// A plan keeps three things apart and never mixes them:
//   scenarios  hypotheses the user typed in (CPM, CPC, CTR, conversion rate, search volume)
//   launches   links to campaigns built in this workspace; their numbers are simulator output
//   actuals    results the user typed in from a real platform. The simulator never fills, reads or calibrates from them.
import type { z } from "zod";
import type { ISODate, ISODateTime } from "../core/time.ts";
import type { zActualInput, zPlanAsset, zPlanInputs, zScenarioAssumptions } from "./schema.ts";

export type PlanInputs = z.infer<typeof zPlanInputs>;
export type PlanAsset = z.infer<typeof zPlanAsset>;
export type ScenarioAssumptions = z.infer<typeof zScenarioAssumptions>;
export type PlanScenarioId = "conservative" | "base" | "optimistic";
export type PlanActual = z.infer<typeof zActualInput> & { id: string; enteredAt: ISODateTime };

export interface PlanLaunch {
  id: string;
  scenario: PlanScenarioId;
  launchedAt: ISODateTime;
  startDate: ISODate;
  endDate: ISODate;
  brandId: string;
  metaAccountId: string;
  metaCampaignId: string;
  googleAccountId: string;
  googleCampaignId: string;
  /** No uploaded image existed, so the ads use a clearly labelled placeholder. */
  usedPlaceholder: boolean;
}

export interface CampaignPlan {
  id: string;
  createdAt: ISODateTime;
  updatedAt: ISODateTime;
  inputs: PlanInputs;
  scenarios: Record<PlanScenarioId, ScenarioAssumptions>;
  assets: PlanAsset[];
  launches: PlanLaunch[];
  actuals: PlanActual[];
}
