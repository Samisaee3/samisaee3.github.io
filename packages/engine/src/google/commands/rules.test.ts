import { test } from "node:test";
import assert from "node:assert/strict";
import { advance } from "../../core/engine.ts";
import { searchCampaign, world, type World } from "./test-helpers.ts";

const rule = (w: World, o: Record<string, unknown>) => ({ customerId: w.cid, name: "R", level: "CAMPAIGN", action: "PAUSE", ...o });
const make = (w: World, o: Record<string, unknown>) => w.ok<{ id: string }>("google.rule.create", rule(w, o)).id;
const go = (w: World, hours: number) => {
  w.s = advance(w.s, hours);
};

test("rule: raises budgets every day up to its limit, logs it as an automated rule, and undoes the latest run", () => {
  const w = world();
  const c = searchCampaign(w); // $50/day
  const amount = () => w.s.google.budgets[c.budgetId]!.amount;
  const id = make(w, { action: "CHANGE_BUDGET", change: { direction: "INCREASE", unit: "PERCENT", amount: 20, limit: 65 }, hour: 6 });
  assert.deepEqual(w.q<Array<{ from: string; to: string }>>("google.rules.preview", rule(w, { action: "CHANGE_BUDGET", change: { direction: "INCREASE", amount: 20, limit: 65 } })).map((x) => [x.from, x.to]), [["$50.00/day", "$60.00/day"]]);
  assert.equal(amount(), 50, "a preview changes nothing");
  go(w, 24);
  assert.equal(amount(), 60);
  go(w, 24);
  assert.equal(amount(), 65, "stops at the limit");
  go(w, 24);
  assert.equal(w.s.google.automatedRules![id]!.runs.length, 3);
  assert.equal(w.s.google.automatedRules![id]!.runs[0]!.changes.length, 0, "nothing left to change");
  assert.ok(w.s.google.changeHistory.some((e) => e.clientType === "GOOGLE_ADS_AUTOMATED_RULE" && e.summary.includes("$65.00")));
  assert.ok(w.err("google.rule.undo", { ruleId: id }).message.includes("no change"), "only the most recent run can be undone");
  w.ok("google.budget.update", { budgetId: c.budgetId, amount: 40 });
  w.ok("google.rule.run", { ruleId: id });
  assert.equal(amount(), 48);
  assert.deepEqual(w.ok("google.rule.undo", { ruleId: id }), { undone: 1, skipped: [] });
  assert.equal(amount(), 40);
});

test("rule: conditions use the chosen data range; a ratio without data never matches", () => {
  const w = world();
  const c = searchCampaign(w);
  const preview = (conditions: unknown[]) => w.q<unknown[]>("google.rules.preview", rule(w, { conditions })).length;
  assert.equal(preview([{ metric: "cost_per_conversion", operator: "<", value: 1000 }]), 0, "no conversions yet");
  assert.equal(preview([{ metric: "cost", operator: "<", value: 1 }]), 1);
  go(w, 24 * 5);
  assert.equal(preview([{ metric: "cost", operator: ">", value: 20 }, { metric: "clicks", operator: ">", value: 0 }]), 1);
  assert.equal(preview([{ metric: "cost", operator: ">", value: 20 }, { metric: "clicks", operator: "<", value: 0 }]), 0, "all conditions must be true");
  make(w, { conditions: [{ metric: "cost", operator: ">", value: 20 }], frequency: "WEEKLY", dayOfWeek: 3, hour: 0 });
  for (let d = 0; d < 7 && w.s.google.campaigns[c.id]!.status === "ENABLED"; d++) go(w, 24);
  assert.equal(w.s.google.campaigns[c.id]!.status, "PAUSED");
  assert.ok(w.s.notifications.some((n) => n.title.includes("Automated rule")));
  // Enabling looks at paused campaigns even with "All enabled" selected.
  make(w, { name: "Back on", action: "ENABLE", hour: 0 });
  go(w, 25);
  assert.equal(w.s.google.campaigns[c.id]!.status, "ENABLED");
});

test("rule: email only, paused and removed rules, bids on automated strategies, and invalid settings", () => {
  const w = world();
  const c = searchCampaign(w);
  const mail = make(w, { name: "Mail", action: "SEND_EMAIL" });
  w.ok("google.rule.run", { ruleId: mail });
  assert.match(w.err("google.rule.undo", { ruleId: mail }).message, /no change/);
  const off = make(w, { name: "Off", hour: 5 });
  w.ok("google.rule.setStatus", { ruleId: off, status: "PAUSED" });
  go(w, 30);
  assert.equal(w.s.google.campaigns[c.id]!.status, "ENABLED", "a paused rule doesn't run");
  w.ok("google.rule.setStatus", { ruleId: off, status: "REMOVED" });
  assert.equal(w.q<unknown[]>("google.rules.list", { customerId: w.cid }).length, 1);
  const bids = { level: "KEYWORD", action: "CHANGE_BID", change: { direction: "SET", unit: "AMOUNT", amount: 1.5 } };
  const manual = w.s.google.campaigns[c.id]!.bidding.type === "MANUAL_CPC";
  assert.equal(w.q<unknown[]>("google.rules.preview", rule(w, bids)).length > 0, manual, "only Manual CPC bids can change");
  assert.match(w.err("google.rule.create", rule(w, { level: "AD", action: "CHANGE_BUDGET", change: { direction: "SET", amount: 1 } })).message, /isn't available for ads/);
  assert.equal(w.err("google.rule.create", rule(w, { action: "CHANGE_BUDGET" })).field, "change.amount");
  assert.equal(w.err("google.rule.create", rule(w, { frequency: "ONCE" })).field, "date");
  assert.equal(w.err("google.rule.create", rule(w, { applyTo: { scope: "SELECTED" } })).field, "applyTo.ids");
  assert.match(w.err("google.rule.create", rule(w, { name: "mail" })).message, /already exists/);
});
