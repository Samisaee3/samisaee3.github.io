// Automated rules (Tools > Rules): create, edit, enable, pause, remove, preview, run now, undo the latest run, and the
// scheduled runs. A rule applies the same commands a person would (campaign.setStatus, budget.update, keyword.update...),
// so limits, learning periods and Change history behave as usual. Sources and assumptions: spec/automated-rules.ts.
// Added in this fork, 2026-12-25.
import { z } from "zod";
import { accountDate, accountHour } from "../../core/clock.ts";
import { dayOfWeek } from "../../core/time.ts";
import { defineCommand, defineQuery, type CommandDef, type Ctx, type QueryDef, type SimState } from "../../core/types.ts";
import { formatKeyword, formatMoney, googleFail, googleId } from "../model.ts";
import { runReport, reportSchema } from "../reporting/report.ts";
import { AUTOMATED_RULE_LIMITS, RULE_ACTIONS, RULE_DATA_RANGES, RULE_FREQUENCIES, RULE_LEVELS, RULE_METRICS, type RuleLevel, type RuleMetric } from "../spec/automated-rules.ts";
import type { GoogleAutomatedRule } from "../types.ts";
import { adGroupCommands } from "./ad-groups.ts";
import { adCommands } from "./ads.ts";
import { budgetCommands } from "./budgets.ts";
import { campaignCommands } from "./campaigns.ts";
import { keywordCommands } from "./keywords.ts";
import { changeHistoryCommands } from "./change-history.ts";
import { checkName, customerFor, zDate, zId, withClientType } from "./shared.ts";

/** The commands a rule may run. */
const EDITS: CommandDef[] = [...campaignCommands, ...budgetCommands, ...adGroupCommands, ...keywordCommands, ...adCommands];

const ids = <T extends string>(list: ReadonlyArray<{ id: T }>) => list.map((x) => x.id) as [T, ...T[]];

const zRule = z.object({
  name: z.string(),
  level: z.enum(ids(RULE_LEVELS)),
  action: z.enum(ids(RULE_ACTIONS)),
  change: z
    .object({
      direction: z.enum(["INCREASE", "DECREASE", "SET"]),
      unit: z.enum(["PERCENT", "AMOUNT"]).default("PERCENT"),
      amount: z.number(),
      limit: z.number().nullable().default(null).describe("Upper limit when increasing, lower limit when decreasing"),
    })
    .nullable()
    .default(null)
    .describe("Required for CHANGE_BUDGET and CHANGE_BID"),
  applyTo: z.object({ scope: z.enum(["ENABLED", "ENABLED_AND_PAUSED", "SELECTED"]).default("ENABLED"), ids: z.array(z.string()).default([]) }).default({ scope: "ENABLED", ids: [] }),
  conditions: z.array(z.object({ metric: z.enum(ids(RULE_METRICS)), operator: z.enum([">", ">=", "<", "<=", "="]), value: z.number() })).default([]).describe("All must be true"),
  dataRange: z.enum(ids(RULE_DATA_RANGES)).default("LAST_7_DAYS").describe("'Using data from'"),
  frequency: z.enum(ids(RULE_FREQUENCIES)).default("DAILY"),
  date: zDate.nullable().default(null).describe("For ONCE"),
  dayOfWeek: z.number().int().min(0).max(6).default(1).describe("For WEEKLY: 0 Sunday to 6 Saturday"),
  dayOfMonth: z.number().int().min(1).max(31).default(1).describe("For MONTHLY; the last day in shorter months"),
  hour: z.number().int().min(0).max(23).default(0).describe("Hour in the account's time zone"),
  email: z.enum(["ALWAYS", "CHANGES_OR_ERRORS", "NEVER"]).default("CHANGES_OR_ERRORS"),
});
type RuleInput = z.infer<typeof zRule>;

function validate(p: RuleInput): RuleInput {
  const action = RULE_ACTIONS.find((a) => a.id === p.action)!;
  if (!(action.levels as readonly string[]).includes(p.level)) googleFail("INVALID_VALUE", { field: "action", message: `"${action.label}" isn't available for ${RULE_LEVELS.find((l) => l.id === p.level)!.plural}` });
  const needsChange = p.action === "CHANGE_BUDGET" || p.action === "CHANGE_BID";
  if (needsChange) {
    if (!p.change || !(p.change.amount > 0)) googleFail("REQUIRED", { field: "change.amount", message: "Enter how much to change it by" });
    if (p.change!.direction === "DECREASE" && p.change!.unit === "PERCENT" && p.change!.amount >= 100) googleFail("INVALID_VALUE", { field: "change.amount", message: "Decrease by less than 100%" });
    if (p.change!.limit !== null && !(p.change!.limit > 0)) googleFail("INVALID_VALUE", { field: "change.limit", message: "Enter a limit above 0" });
  }
  if (p.applyTo.scope === "SELECTED" && !p.applyTo.ids.length) googleFail("REQUIRED", { field: "applyTo.ids", message: "Select at least one item" });
  if (p.conditions.length > AUTOMATED_RULE_LIMITS.conditions) googleFail("TOO_MANY", { field: "conditions", params: { max: AUTOMATED_RULE_LIMITS.conditions, thing: "conditions" } });
  if (p.frequency === "ONCE" && !p.date) googleFail("REQUIRED", { field: "date", message: "Choose the day the rule runs" });
  return { ...p, name: checkName(p.name, 255), change: needsChange ? p.change : null };
}

const rulesOf = (state: SimState) => state.google.automatedRules ?? {};
const ruleOf = (draft: SimState, id: string): GoogleAutomatedRule => {
  const r = rulesOf(draft)[id];
  return r && r.status !== "REMOVED" ? r : googleFail("RESOURCE_NOT_FOUND", { params: { entity: "rule" }, field: "ruleId" });
};

interface Item {
  id: string;
  name: string;
  status: string;
  campaignId: string;
}

function itemsOf(state: SimState, customerId: string, level: RuleLevel): Item[] {
  const g = state.google;
  const own = <T extends { customerId: string; status: string }>(rec: Record<string, T>) => Object.values(rec).filter((x) => x.customerId === customerId && x.status !== "REMOVED");
  const live = (campaignId: string) => {
    const c = g.campaigns[campaignId];
    return !!c && c.status !== "REMOVED" && !c.isDraft;
  };
  if (level === "CAMPAIGN") return own(g.campaigns).filter((c) => !c.isDraft).map((c) => ({ id: c.id, name: c.name, status: c.status, campaignId: c.id }));
  if (level === "AD_GROUP") return own(g.adGroups).filter((a) => live(a.campaignId)).map((a) => ({ id: a.id, name: a.name, status: a.status, campaignId: a.campaignId }));
  if (level === "KEYWORD")
    return own(g.adGroupCriteria).flatMap((k) => (k.target.kind === "KEYWORD" && !k.negative && live(k.campaignId) ? [{ id: k.id, name: formatKeyword(k.target.text, k.target.matchType), status: k.status, campaignId: k.campaignId }] : []));
  return own(g.ads).flatMap((a) => {
    const ag = g.adGroups[a.adGroupId];
    return ag && ag.status !== "REMOVED" && live(ag.campaignId) ? [{ id: a.id, name: `Ad ${a.id} in "${ag.name}"`, status: a.status, campaignId: ag.campaignId }] : [];
  });
}

const REPORT_LEVEL = { CAMPAIGN: "campaign", AD_GROUP: "adGroup", KEYWORD: "keyword", AD: "ad" } as const;

/** Condition values of one item. A ratio with nothing to divide by has no value, and then no condition on it is true. */
function values(m: Record<string, number>): Record<RuleMetric, number | null> {
  const n = (k: string) => m[k] ?? 0;
  const div = (a: number, b: number) => (b > 0 ? a / b : null);
  return { cost: n("spend"), impressions: n("impressions"), clicks: n("clicks"), ctr: div(100 * n("clicks"), n("impressions")), avg_cpc: div(n("spend"), n("clicks")), conversions: n("conversions"), cost_per_conversion: div(n("spend"), n("conversions")), conversion_value: n("conversion_value") };
}

const holds = (v: number | null, op: string, x: number) => v !== null && (op === ">" ? v > x : op === ">=" ? v >= x : op === "<" ? v < x : op === "<=" ? v <= x : Math.abs(v - x) < 0.005);

export interface PlannedChange {
  id: string;
  name: string;
  from: string;
  to: string;
  command: { type: string; payload: Record<string, unknown> } | null;
}

/** The changes a rule would make right now. */
export function planRule(state: SimState, customerId: string, r: RuleInput): PlannedChange[] {
  const g = state.google;
  let items = itemsOf(state, customerId, r.level);
  if (r.applyTo.scope === "SELECTED") items = items.filter((i) => r.applyTo.ids.includes(i.id));
  // "Enable" is about paused items, so "all enabled" would never match anything.
  else if (r.applyTo.scope === "ENABLED" && r.action !== "ENABLE") items = items.filter((i) => i.status === "ENABLED");
  if (r.conditions.length && items.length) {
    const rows = runReport(state, reportSchema.parse({ customerId, level: REPORT_LEVEL[r.level], dateRange: { preset: r.dataRange } })).rows;
    const byId = new Map(rows.map((x) => [String(x.entity.id), x.metrics as Record<string, number>]));
    items = items.filter((i) => {
      const v = values(byId.get(i.id) ?? {});
      return r.conditions.every((c) => holds(v[c.metric], c.operator, c.value));
    });
  }
  const next = (now: number) => {
    const c = r.change!;
    const by = c.unit === "PERCENT" ? (now * c.amount) / 100 : c.amount;
    let v = c.direction === "SET" ? c.amount : c.direction === "INCREASE" ? now + by : now - by;
    // A limit stops the change; it never moves a value that is already past it the other way.
    if (c.limit !== null && c.direction === "INCREASE") v = Math.max(now, Math.min(v, c.limit));
    if (c.limit !== null && c.direction === "DECREASE") v = Math.min(now, Math.max(v, c.limit));
    return Math.max(0.01, Math.round(v * 100) / 100);
  };
  const seenBudgets = new Set<string>();
  return items.flatMap((i): PlannedChange[] => {
    const base = { id: i.id, name: i.name };
    if (r.action === "SEND_EMAIL") return [{ ...base, from: "", to: "Email", command: null }];
    if (r.action === "ENABLE" || r.action === "PAUSE") {
      const status = r.action === "ENABLE" ? "ENABLED" : "PAUSED";
      if (i.status === status) return [];
      const type = { CAMPAIGN: "google.campaign.setStatus", AD_GROUP: "google.adGroup.setStatus", KEYWORD: "google.keyword.setStatus", AD: "google.ad.setStatus" }[r.level];
      return [{ ...base, from: i.status === "ENABLED" ? "Enabled" : "Paused", to: status === "ENABLED" ? "Enabled" : "Paused", command: { type, payload: { ids: [i.id], status } } }];
    }
    if (r.action === "CHANGE_BUDGET") {
      const b = g.budgets[g.campaigns[i.id]!.budgetId];
      // A shared budget changes once, however many of its campaigns match. Campaign total budgets have no daily amount.
      if (!b || b.amount === null || seenBudgets.has(b.id)) return [];
      seenBudgets.add(b.id);
      const amount = next(b.amount);
      return amount === b.amount ? [] : [{ ...base, from: `${formatMoney(b.amount)}/day`, to: `${formatMoney(amount)}/day`, command: { type: "google.budget.update", payload: { budgetId: b.id, amount } } }];
    }
    const group = r.level === "AD_GROUP" ? g.adGroups[i.id] : g.adGroups[g.adGroupCriteria[i.id]!.adGroupId];
    const bid = r.level === "AD_GROUP" ? group?.cpcBid : (g.adGroupCriteria[i.id]!.cpcBid ?? group?.cpcBid);
    // Automated bid strategies set the bids themselves.
    if (bid === null || bid === undefined || g.campaigns[i.campaignId]!.bidding.type !== "MANUAL_CPC") return [];
    const cpcBid = next(bid);
    return cpcBid === bid ? [] : [{ ...base, from: formatMoney(bid), to: formatMoney(cpcBid), command: r.level === "AD_GROUP" ? { type: "google.adGroup.update", payload: { adGroupId: i.id, cpcBid } } : { type: "google.keyword.update", payload: { criterionId: i.id, cpcBid } } }];
  });
}

function runRule(draft: SimState, ctx: Ctx, r: GoogleAutomatedRule): GoogleAutomatedRule["runs"][number] {
  const run: GoogleAutomatedRule["runs"][number] = { at: ctx.now, changes: [], errors: [], undone: false };
  for (const p of planRule(draft, r.customerId, r)) {
    if (!p.command) {
      run.changes.push({ id: p.id, name: p.name, from: p.from, to: p.to, changeEventIds: [] });
      continue;
    }
    const def = EDITS.find((c) => c.type === p.command!.type)!;
    const last = draft.google.changeHistory.at(-1)?.id;
    try {
      withClientType(ctx, "GOOGLE_ADS_AUTOMATED_RULE", () => def.handler(draft, def.schema.parse(p.command!.payload), ctx));
      const h = draft.google.changeHistory;
      run.changes.push({ id: p.id, name: p.name, from: p.from, to: p.to, changeEventIds: h.slice(h.findIndex((e) => e.id === last) + 1).map((e) => e.id) });
    } catch (e) {
      run.errors.push(`${p.name}: ${(e as Error).message}`);
    }
  }
  r.runs.unshift(run);
  r.runs.length = Math.min(r.runs.length, AUTOMATED_RULE_LIMITS.runsKept);
  if (r.email === "ALWAYS" || (r.email === "CHANGES_OR_ERRORS" && run.changes.length + run.errors.length > 0)) {
    const n = run.changes.length;
    ctx.notify({
      platform: "google",
      accountId: r.customerId,
      severity: run.errors.length ? "warning" : "info",
      title: `Automated rule "${r.name}" finished${run.errors.length ? " with errors" : ""}`,
      body: n ? `${r.action === "SEND_EMAIL" ? `${n} matched` : `${n} changed`}: ${run.changes.slice(0, 3).map((c) => (c.from ? `${c.name} (${c.from} to ${c.to})` : c.name)).join(", ")}${n > 3 ? ` and ${n - 3} more` : ""}` : "No changes",
      ref: { kind: "account", id: r.customerId },
    });
  }
  return run;
}

function dueNow(state: SimState, r: GoogleAutomatedRule, at: string): boolean {
  if (accountHour(state, r.customerId, at) !== r.hour) return false;
  const date = accountDate(state, r.customerId, at);
  if (r.frequency === "DAILY") return true;
  if (r.frequency === "ONCE") return r.date === date;
  if (r.frequency === "WEEKLY") return dayOfWeek(date) === r.dayOfWeek;
  const [y, m, d] = date.split("-").map(Number) as [number, number, number];
  return d === Math.min(r.dayOfMonth, new Date(Date.UTC(y, m, 0)).getUTCDate());
}

/** Scheduled runs for the hour that starts at `at`. */
export function rulesTick(draft: SimState, ctx: Ctx, at: string): void {
  for (const r of Object.values(rulesOf(draft))) if (r.status === "ENABLED" && draft.accounts[r.customerId] && dueNow(draft, r, at)) runRule(draft, ctx, r);
}

const zRuleId = z.object({ ruleId: zId });

export const ruleCommands: CommandDef[] = [
  defineCommand({
    type: "google.rule.create",
    description: "Create an automated rule (Tools > Rules): on a schedule, enable or pause campaigns, ad groups, keywords or ads, change daily budgets or Manual CPC bids, or send an email, when every condition is true for the chosen data range.",
    schema: zRule.extend({ customerId: zId }),
    handler(draft, p, ctx) {
      customerFor(draft, ctx, p.customerId);
      const v = validate(p);
      const rules = (draft.google.automatedRules ??= {});
      const own = Object.values(rules).filter((r) => r.customerId === p.customerId && r.status !== "REMOVED");
      if (own.length >= AUTOMATED_RULE_LIMITS.perAccount) googleFail("ACCOUNT_LIMIT", { params: { max: AUTOMATED_RULE_LIMITS.perAccount, thing: "automated rules" } });
      if (own.some((r) => r.name.toLowerCase() === v.name.toLowerCase())) googleFail("DUPLICATE_ELEMENT", { field: "name", params: { thing: "names" }, message: "A rule with this name already exists" });
      const id = googleId(ctx, "automatedRule");
      rules[id] = { ...v, id, customerId: p.customerId, status: "ENABLED", createdAt: ctx.now, updatedAt: ctx.now, runs: [] };
      ctx.ref(id);
      return { id };
    },
  }),
  defineCommand({
    type: "google.rule.update",
    description: "Replace the settings of an automated rule. Its past runs stay.",
    schema: zRule.extend({ ruleId: zId }),
    handler(draft, p, ctx) {
      const r = ruleOf(draft, p.ruleId);
      const { ruleId: _id, ...rest } = p;
      void _id;
      Object.assign(r, validate(rest), { updatedAt: ctx.now });
      return { id: r.id };
    },
  }),
  defineCommand({
    type: "google.rule.setStatus",
    description: "Enable, pause or remove an automated rule.",
    schema: zRuleId.extend({ status: z.enum(["ENABLED", "PAUSED", "REMOVED"]) }),
    handler(draft, p, ctx) {
      Object.assign(ruleOf(draft, p.ruleId), { status: p.status, updatedAt: ctx.now });
      return { id: p.ruleId };
    },
  }),
  defineCommand({
    type: "google.rule.run",
    description: "Run an automated rule now, whatever its schedule.",
    schema: zRuleId,
    handler: (draft, p, ctx) => runRule(draft, ctx, ruleOf(draft, p.ruleId)),
  }),
  defineCommand({
    type: "google.rule.undo",
    description: "Undo the most recent run of an automated rule. Email-only rules can't be undone, and items changed since are left alone.",
    schema: zRuleId,
    handler(draft, p, ctx) {
      const r = ruleOf(draft, p.ruleId);
      const run = r.runs[0];
      if (!run || run.undone || !run.changes.some((c) => c.changeEventIds.length)) return googleFail("OPERATION_NOT_PERMITTED_FOR_CONTEXT", { field: "ruleId", params: { entity: "rule" }, message: "There's no change from the latest run to undo" });
      const undo = changeHistoryCommands.find((c) => c.type === "google.changeHistory.undo")!;
      let undone = 0;
      const skipped: string[] = [];
      for (const c of run.changes)
        for (const changeEventId of c.changeEventIds) {
          try {
            undo.handler(draft, { changeEventId }, ctx);
            undone++;
          } catch (e) {
            skipped.push(`${c.name}: ${(e as Error).message}`);
          }
        }
      run.undone = true;
      return { undone, skipped };
    },
  }),
];

export const ruleQueries: QueryDef[] = [
  defineQuery({
    name: "google.rules.list",
    description: "Automated rules of an account with their settings and latest runs.",
    schema: z.object({ customerId: zId }),
    handler: (state, p) => Object.values(rulesOf(state)).filter((r) => r.customerId === p.customerId && r.status !== "REMOVED"),
  }),
  defineQuery({
    name: "google.rules.preview",
    description: "What a rule with these settings would change if it ran now. Changes nothing.",
    schema: zRule.extend({ customerId: zId }),
    handler: (state, p) => planRule(state, p.customerId, p).map(({ command: _c, ...x }) => (void _c, x)),
  }),
];
