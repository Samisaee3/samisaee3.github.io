// Automated rules (Tools > Rules). Added in this fork, 2026-12-25. Sources, read 2026-12-25:
// https://support.google.com/google-ads/answer/2472779 (setup: type of rule, Apply to, Conditions, Action, Frequency,
//   "using data from", Email results; Tools > Rules),
// https://support.google.com/google-ads/answer/2472728 (enable, pause, remove; undo only the most recent run, not
//   email-only rules),
// https://support.google.com/adwords/answer/2497710 (scheduling examples), and /16719424 (limits for bids and budgets).
// ASSUMPTION: a rule runs exactly at its hour; Google says it can start up to about two hours later.

export const RULE_LEVELS = [
  { id: "CAMPAIGN", label: "Campaign", plural: "campaigns" },
  { id: "AD_GROUP", label: "Ad group", plural: "ad groups" },
  { id: "KEYWORD", label: "Keyword", plural: "keywords" },
  { id: "AD", label: "Ad", plural: "ads" },
] as const;
export type RuleLevel = (typeof RULE_LEVELS)[number]["id"];

export const RULE_ACTIONS = [
  { id: "ENABLE", label: "Enable", levels: ["CAMPAIGN", "AD_GROUP", "KEYWORD", "AD"] },
  { id: "PAUSE", label: "Pause", levels: ["CAMPAIGN", "AD_GROUP", "KEYWORD", "AD"] },
  { id: "CHANGE_BUDGET", label: "Change budgets", levels: ["CAMPAIGN"] },
  { id: "CHANGE_BID", label: "Change max. CPC bids", levels: ["AD_GROUP", "KEYWORD"] },
  { id: "SEND_EMAIL", label: "Send email", levels: ["CAMPAIGN", "AD_GROUP", "KEYWORD", "AD"] },
] as const;
export type RuleAction = (typeof RULE_ACTIONS)[number]["id"];

/** Condition metrics: ids of report columns. */
export const RULE_METRICS = [
  { id: "cost", label: "Cost" },
  { id: "impressions", label: "Impr." },
  { id: "clicks", label: "Clicks" },
  { id: "ctr", label: "CTR (%)" },
  { id: "avg_cpc", label: "Avg. CPC" },
  { id: "conversions", label: "Conversions" },
  { id: "cost_per_conversion", label: "Cost / conv." },
  { id: "conversion_value", label: "Conv. value" },
] as const;
export type RuleMetric = (typeof RULE_METRICS)[number]["id"];

export const RULE_DATA_RANGES = [
  { id: "TODAY", label: "Same day" },
  { id: "YESTERDAY", label: "Yesterday" },
  { id: "LAST_7_DAYS", label: "Last 7 days" },
  { id: "LAST_14_DAYS", label: "Last 14 days" },
  { id: "LAST_30_DAYS", label: "Last 30 days" },
] as const;

export const RULE_FREQUENCIES = [
  { id: "ONCE", label: "Once" },
  { id: "DAILY", label: "Daily" },
  { id: "WEEKLY", label: "Weekly" },
  { id: "MONTHLY", label: "Monthly" },
] as const;

/** Simulator limits, not Google's. */
export const AUTOMATED_RULE_LIMITS = { perAccount: 100, conditions: 10, runsKept: 20 } as const;
