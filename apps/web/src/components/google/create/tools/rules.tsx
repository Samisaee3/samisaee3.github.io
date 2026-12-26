"use client";
// Tools > Rules: automated rules list, setup form with preview, run now, past runs and undo. Added in this fork,
// 2026-12-25. Sources and simulator assumptions: packages/engine/src/google/spec/automated-rules.ts.

import { useState } from "react";
import { Plus, X } from "lucide-react";
import { GBanner, GButton, GCard, GCheckbox, GDialog, GEmpty, GField, GIconButton, GInput, GPage, GSelect, GSpinner, GTable, GTextField, StatusDot } from "../ui";
import { safeQuery, useGRun, useGoogle, type GoogleContext } from "../hooks";
import { RULE_ACTIONS, RULE_DATA_RANGES, RULE_FREQUENCIES, RULE_LEVELS, RULE_METRICS, type GoogleAutomatedRule } from "../lib/engine";
import { gDateTime, num } from "../lib/format";
import { NoAccount } from "../wizard/campaign-wizard";

type Level = GoogleAutomatedRule["level"];
type Action = GoogleAutomatedRule["action"];
type Condition = GoogleAutomatedRule["conditions"][number];
type Settings = Pick<GoogleAutomatedRule, "name" | "level" | "action" | "applyTo" | "dataRange" | "frequency" | "dayOfWeek" | "dayOfMonth" | "hour" | "email">;
interface Form extends Settings {
  direction: "INCREASE" | "DECREASE" | "SET";
  unit: "PERCENT" | "AMOUNT";
  amount: string;
  limit: string;
  date: string;
  conditions: Array<{ metric: Condition["metric"]; operator: Condition["operator"]; value: string }>;
}
interface Planned {
  id: string;
  name: string;
  from: string;
  to: string;
}

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const opts = (list: ReadonlyArray<{ id: string; label: string }>) => list.map((x) => ({ value: x.id, label: x.label }));
const labelOf = (list: ReadonlyArray<{ id: string; label: string }>, id: string) => list.find((x) => x.id === id)?.label ?? id;
const hourLabel = (h: number) => `${h % 12 || 12}:00 ${h < 12 ? "AM" : "PM"}`;
const ordinal = (n: number) => `${n}${n % 10 === 1 && n !== 11 ? "st" : n % 10 === 2 && n !== 12 ? "nd" : n % 10 === 3 && n !== 13 ? "rd" : "th"}`;

const blank = (today: string): Form => ({
  name: "", level: "CAMPAIGN", action: "PAUSE", applyTo: { scope: "ENABLED", ids: [] }, direction: "INCREASE", unit: "PERCENT", amount: "", limit: "",
  conditions: [], dataRange: "LAST_7_DAYS", frequency: "DAILY", date: today, dayOfWeek: 1, dayOfMonth: 1, hour: 0, email: "CHANGES_OR_ERRORS",
});
const fromRule = (r: GoogleAutomatedRule, today: string): Form => ({
  name: r.name, level: r.level, action: r.action, applyTo: r.applyTo, dataRange: r.dataRange, frequency: r.frequency, dayOfWeek: r.dayOfWeek, dayOfMonth: r.dayOfMonth, hour: r.hour, email: r.email,
  direction: r.change?.direction ?? "INCREASE", unit: r.change?.unit ?? "PERCENT", amount: r.change ? String(r.change.amount) : "", limit: r.change?.limit != null ? String(r.change.limit) : "",
  conditions: r.conditions.map((c) => ({ ...c, value: String(c.value) })), date: r.date ?? today,
});
const changes = (a: Action) => a === "CHANGE_BUDGET" || a === "CHANGE_BID";

/** Command payload, or the fields that still need a number. */
function toPayload(f: Form): { payload: Record<string, unknown>; errors: Record<string, string> } {
  const errors: Record<string, string> = {};
  const { direction, unit, amount, limit, conditions, date, ...rest } = f;
  if (changes(f.action) && !(Number(amount) > 0)) errors["change.amount"] = "Enter a number above 0";
  if (changes(f.action) && limit.trim() && !(Number(limit) > 0)) errors["change.limit"] = "Enter a number above 0";
  conditions.forEach((c, i) => {
    if (!c.value.trim() || !Number.isFinite(Number(c.value))) errors[`conditions.${i}`] = "Enter a number";
  });
  return {
    errors,
    payload: {
      ...rest,
      change: changes(f.action) ? { direction, unit: direction === "SET" ? "AMOUNT" : unit, amount: Number(amount), limit: direction !== "SET" && limit.trim() ? Number(limit) : null } : null,
      conditions: conditions.map((c) => ({ ...c, value: Number(c.value) })),
      date: f.frequency === "ONCE" ? date : null,
    },
  };
}

function actionText(r: GoogleAutomatedRule): string {
  const level = RULE_LEVELS.find((l) => l.id === r.level)!.plural;
  if (!r.change) return `${labelOf(RULE_ACTIONS, r.action)}${r.action === "SEND_EMAIL" ? " about" : ""} ${level}`;
  const what = r.action === "CHANGE_BUDGET" ? "budgets" : "max. CPC bids";
  const by = r.change.unit === "PERCENT" ? `${r.change.amount}%` : `$${r.change.amount}`;
  return r.change.direction === "SET" ? `Set ${what} to ${by}` : `${r.change.direction === "INCREASE" ? "Increase" : "Decrease"} ${what} by ${by}${r.change.limit !== null ? ` (${r.change.direction === "INCREASE" ? "upper" : "lower"} limit $${r.change.limit})` : ""}`;
}

function frequencyText(r: GoogleAutomatedRule): string {
  const at = `at ${hourLabel(r.hour)}`;
  return r.frequency === "ONCE" ? `Once, ${r.date} ${at}` : r.frequency === "DAILY" ? `Daily ${at}` : r.frequency === "WEEKLY" ? `Weekly on ${DAYS[r.dayOfWeek]} ${at}` : `Monthly on the ${ordinal(r.dayOfMonth)} ${at}`;
}

export function RulesPage() {
  const ctx = useGoogle();
  if (!ctx.ready) return <GSpinner />;
  if (!ctx.account) return <NoAccount />;
  return <Rules ctx={ctx} />;
}

function Rules({ ctx }: { ctx: GoogleContext }) {
  const run = useGRun();
  const [editing, setEditing] = useState<"new" | string | null>(null);
  const [runsOf, setRunsOf] = useState<string | null>(null);
  const all = ctx.g.automatedRules ?? {};
  const rules = Object.values(all).filter((r) => r.customerId === ctx.accountId && r.status !== "REMOVED");
  const history = runsOf ? all[runsOf] : undefined;
  const runNow = async (r: GoogleAutomatedRule) => {
    const res = await run<{ changes: unknown[]; errors: string[] }>("google.rule.run", { ruleId: r.id });
    if (res.ok) setRunsOf(r.id);
  };
  return (
    <GPage
      title="Rules"
      subtitle="Make changes automatically, on a schedule, when the conditions you choose are true"
      actions={
        <GButton variant="primary" onClick={() => setEditing("new")}>
          <Plus className="size-4" /> Create rule
        </GButton>
      }
    >
      <GCard padded={false}>
        <GTable
          rows={rules}
          rowKey={(r) => r.id}
          empty={<GEmpty title="No rules yet">For example: pause keywords that spent more than $20 in the last 30 days without a conversion.</GEmpty>}
          columns={[
            { id: "n", header: "Rule", cell: (r) => <button type="button" className="text-left text-(--g-primary) hover:underline" onClick={() => setEditing(r.id)}>{r.name}</button> },
            { id: "s", header: "Status", cell: (r) => <StatusDot tone={r.status === "ENABLED" ? "green" : "grey"} label={r.status === "ENABLED" ? "Enabled" : "Paused"} /> },
            { id: "a", header: "Action", cell: (r) => actionText(r) },
            { id: "f", header: "Frequency", cell: (r) => frequencyText(r) },
            { id: "l", header: "Last run", cell: (r) => (r.runs[0] ? <button type="button" className="text-left text-(--g-primary) hover:underline" onClick={() => setRunsOf(r.id)}>{gDateTime(r.runs[0].at)}: {num(r.runs[0].changes.length)} {r.action === "SEND_EMAIL" ? "matched" : "changed"}</button> : "Not run yet") },
            {
              id: "x",
              header: "",
              cell: (r) => (
                <div className="flex justify-end gap-1">
                  <GButton size="sm" variant="text" onClick={() => void runNow(r)}>Run now</GButton>
                  <GButton size="sm" variant="text" onClick={() => void run("google.rule.setStatus", { ruleId: r.id, status: r.status === "ENABLED" ? "PAUSED" : "ENABLED" }, { success: r.status === "ENABLED" ? "Rule paused" : "Rule enabled" })}>{r.status === "ENABLED" ? "Pause" : "Enable"}</GButton>
                  <GButton size="sm" variant="text" onClick={() => void run("google.rule.setStatus", { ruleId: r.id, status: "REMOVED" }, { success: "Rule removed" })}>Remove</GButton>
                </div>
              ),
            },
          ]}
        />
      </GCard>
      {editing && <RuleDialog key={editing} ctx={ctx} rule={editing === "new" ? null : all[editing]!} onClose={() => setEditing(null)} />}
      {history && <RunsDialog rule={history} onClose={() => setRunsOf(null)} />}
    </GPage>
  );
}

function ChangeList({ rows, empty }: { rows: Planned[]; empty: string }) {
  if (!rows.length) return <p className="text-sm text-(--g-text-2)">{empty}</p>;
  return (
    <ul className="divide-y divide-(--g-surface-3) text-sm">
      {rows.slice(0, 20).map((c) => (
        <li key={c.id} className="flex justify-between gap-4 py-1.5">
          <span className="min-w-0 truncate" dir="auto">{c.name}</span>
          <span className="shrink-0 text-(--g-text-2)">{c.from ? `${c.from} → ${c.to}` : c.to}</span>
        </li>
      ))}
      {rows.length > 20 && <li className="py-1.5 text-(--g-text-2)">and {num(rows.length - 20)} more</li>}
    </ul>
  );
}

function RunsDialog({ rule, onClose }: { rule: GoogleAutomatedRule; onClose(): void }) {
  const run = useGRun();
  const latest = rule.runs[0];
  const canUndo = !!latest && !latest.undone && latest.changes.some((c) => c.changeEventIds.length);
  return (
    <GDialog
      open
      onClose={onClose}
      title={`Runs of "${rule.name}"`}
      footer={
        <>
          <GButton disabled={!canUndo} onClick={() => void run("google.rule.undo", { ruleId: rule.id }, { success: "Latest run undone" })}>Undo latest run</GButton>
          <GButton variant="primary" onClick={onClose}>Close</GButton>
        </>
      }
    >
      <ol className="space-y-4">
        {rule.runs.map((r, i) => (
          <li key={`${r.at}-${rule.runs.length - i}`}>
            <p className="text-sm font-medium">{gDateTime(r.at)}{r.undone && " (undone)"}</p>
            <ChangeList rows={r.changes} empty="No changes" />
            {r.errors.map((e) => <p key={e} className="text-sm text-(--g-red)">{e}</p>)}
          </li>
        ))}
      </ol>
    </GDialog>
  );
}

function RuleDialog({ ctx, rule, onClose }: { ctx: GoogleContext; rule: GoogleAutomatedRule | null; onClose(): void }) {
  const run = useGRun();
  const [f, setF] = useState<Form>(() => (rule ? fromRule(rule, ctx.today) : blank(ctx.today)));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [preview, setPreview] = useState<Planned[] | null>(null);
  const set = (p: Partial<Form>) => {
    setF({ ...f, ...p });
    setPreview(null);
  };
  const plural = RULE_LEVELS.find((l) => l.id === f.level)!.plural;
  const actions = RULE_ACTIONS.filter((a) => (a.levels as readonly string[]).includes(f.level));
  const pickable = f.applyTo.scope !== "SELECTED" ? [] : pickList(ctx, f.level);
  const setCondition = (i: number, p: Partial<Form["conditions"][number]>) => set({ conditions: f.conditions.map((c, j) => (j === i ? { ...c, ...p } : c)) });
  const check = () => {
    const r = toPayload(f);
    setErrors(r.errors);
    return Object.keys(r.errors).length ? null : r.payload;
  };
  const save = async () => {
    const payload = check();
    if (!payload) return;
    const r = await run(rule ? "google.rule.update" : "google.rule.create", rule ? { ...payload, ruleId: rule.id } : { ...payload, customerId: ctx.accountId }, { success: rule ? "Rule saved" : "Rule created", quietErrors: true });
    if (r.ok) onClose();
    else setErrors({ [r.error?.field ?? "form"]: r.error?.message ?? "Couldn't save" });
  };
  const shown = ["name", "applyTo.ids", "change.amount", "change.limit"];
  const other = Object.entries(errors).filter(([k]) => !shown.includes(k) && !k.startsWith("conditions."));
  return (
    <GDialog
      open
      onClose={onClose}
      size="lg"
      title={rule ? "Edit rule" : "Create rule"}
      footer={
        <>
          <GButton onClick={onClose}>Cancel</GButton>
          <GButton
            onClick={() => {
              const payload = check();
              if (payload) setPreview(safeQuery<Planned[]>(ctx.state, "google.rules.preview", { ...payload, name: f.name || "Preview", customerId: ctx.accountId }) ?? []);
            }}
          >
            Preview
          </GButton>
          <GButton variant="primary" onClick={() => void save()}>Save rule</GButton>
        </>
      }
    >
      <div className="space-y-5">
        {other.map(([k, m]) => <GBanner key={k} tone="error">{m}</GBanner>)}
        <GTextField label="Rule name" value={f.name} onChange={(name) => set({ name })} max={255} double={false} error={errors.name ?? null} />
        <div className="grid gap-4 sm:grid-cols-2">
          <GField label="Rule for">
            <GSelect aria-label="Rule for" value={f.level} onChange={(e) => set({ level: e.target.value as Level, applyTo: { scope: "ENABLED", ids: [] }, action: (RULE_ACTIONS.find((a) => a.id === f.action)!.levels as readonly string[]).includes(e.target.value) ? f.action : "PAUSE" })} options={RULE_LEVELS.map((l) => ({ value: l.id, label: l.plural[0]!.toUpperCase() + l.plural.slice(1) }))} />
          </GField>
          <GField label="Type of rule">
            <GSelect aria-label="Type of rule" value={f.action} onChange={(e) => set({ action: e.target.value as Action })} options={opts(actions)} />
          </GField>
        </div>
        {changes(f.action) && (
          <div className="grid items-start gap-4 sm:grid-cols-4">
            <GField label="Change">
              <GSelect aria-label="Change" value={f.direction} onChange={(e) => set({ direction: e.target.value as Form["direction"] })} options={[{ value: "INCREASE", label: "Increase by" }, { value: "DECREASE", label: "Decrease by" }, { value: "SET", label: "Set to" }]} />
            </GField>
            <GField label="Amount" error={errors["change.amount"] ?? null}>
              <GInput aria-label="Amount" inputMode="decimal" value={f.amount} onChange={(e) => set({ amount: e.target.value })} />
            </GField>
            {f.direction !== "SET" && (
              <>
                <GField label="Unit">
                  <GSelect aria-label="Unit" value={f.unit} onChange={(e) => set({ unit: e.target.value as Form["unit"] })} options={[{ value: "PERCENT", label: "%" }, { value: "AMOUNT", label: "$" }]} />
                </GField>
                <GField label={f.direction === "INCREASE" ? "Upper limit ($)" : "Lower limit ($)"} error={errors["change.limit"] ?? null}>
                  <GInput aria-label={f.direction === "INCREASE" ? "Upper limit" : "Lower limit"} placeholder="No limit" inputMode="decimal" value={f.limit} onChange={(e) => set({ limit: e.target.value })} />
                </GField>
              </>
            )}
          </div>
        )}
        {f.action === "CHANGE_BID" && <p className="text-xs text-(--g-text-2)">Only changes bids in Manual CPC campaigns. Automated bid strategies set the bids themselves.</p>}
        <GField label="Apply to" error={errors["applyTo.ids"] ?? null}>
          <GSelect aria-label="Apply to" value={f.applyTo.scope} onChange={(e) => set({ applyTo: { scope: e.target.value as Form["applyTo"]["scope"], ids: [] } })} options={[{ value: "ENABLED", label: f.action === "ENABLE" ? `All paused ${plural}` : `All enabled ${plural}` }, ...(f.action === "ENABLE" ? [] : [{ value: "ENABLED_AND_PAUSED", label: `All enabled and paused ${plural}` }]), { value: "SELECTED", label: `Selected ${plural}` }]} />
        </GField>
        {f.applyTo.scope === "SELECTED" && (
          <div className="max-h-48 overflow-y-auto rounded border border-(--g-border) px-3 py-1">
            {pickable.length ? pickable.map((o) => (
              <GCheckbox key={o.id} checked={f.applyTo.ids.includes(o.id)} onChange={(on) => set({ applyTo: { scope: "SELECTED", ids: on ? [...f.applyTo.ids, o.id] : f.applyTo.ids.filter((x) => x !== o.id) } })} label={<span dir="auto">{o.name}</span>} />
            )) : <p className="py-2 text-sm text-(--g-text-2)">This account has no {plural} yet.</p>}
          </div>
        )}
        <div role="group" aria-label="Conditions" className="space-y-2">
          <p className="text-sm font-medium">Conditions</p>
          {f.conditions.length > 1 && <p className="text-xs text-(--g-text-2)">All conditions must be true.</p>}
          {f.conditions.map((c, i) => (
            <div key={i}>
              <div className="flex items-center gap-2">
                <GSelect aria-label={`Condition ${i + 1} metric`} value={c.metric} onChange={(e) => setCondition(i, { metric: e.target.value as Condition["metric"] })} options={opts(RULE_METRICS)} />
                <GSelect aria-label={`Condition ${i + 1} operator`} className="w-24" value={c.operator} onChange={(e) => setCondition(i, { operator: e.target.value as Condition["operator"] })} options={[">", ">=", "<", "<=", "="].map((o) => ({ value: o, label: o }))} />
                <GInput aria-label={`Condition ${i + 1} value`} inputMode="decimal" className="w-32" value={c.value} onChange={(e) => setCondition(i, { value: e.target.value })} />
                <GIconButton label={`Remove condition ${i + 1}`} onClick={() => set({ conditions: f.conditions.filter((_, j) => j !== i) })}><X className="size-4" /></GIconButton>
              </div>
              {errors[`conditions.${i}`] && <p className="text-xs text-(--g-red)">{errors[`conditions.${i}`]}</p>}
            </div>
          ))}
          <GButton size="sm" variant="text" onClick={() => set({ conditions: [...f.conditions, { metric: "cost", operator: ">", value: "" }] })}><Plus className="size-4" /> Add condition</GButton>
          {!f.conditions.length && <p className="text-xs text-(--g-text-2)">Without conditions, the rule acts on everything in &quot;Apply to&quot; each time it runs.</p>}
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <GField label="Frequency">
            <GSelect aria-label="Frequency" value={f.frequency} onChange={(e) => set({ frequency: e.target.value as Form["frequency"] })} options={opts(RULE_FREQUENCIES)} />
          </GField>
          {f.frequency === "ONCE" && <GField label="Date"><GInput aria-label="Date" type="date" min={ctx.today} value={f.date} onChange={(e) => set({ date: e.target.value })} /></GField>}
          {f.frequency === "WEEKLY" && <GField label="Day"><GSelect aria-label="Day" value={String(f.dayOfWeek)} onChange={(e) => set({ dayOfWeek: Number(e.target.value) })} options={DAYS.map((d, i) => ({ value: String(i), label: d }))} /></GField>}
          {f.frequency === "MONTHLY" && <GField label="Day of the month"><GSelect aria-label="Day of the month" value={String(f.dayOfMonth)} onChange={(e) => set({ dayOfMonth: Number(e.target.value) })} options={Array.from({ length: 31 }, (_, i) => ({ value: String(i + 1), label: String(i + 1) }))} /></GField>}
          <GField label="Time"><GSelect aria-label="Time" value={String(f.hour)} onChange={(e) => set({ hour: Number(e.target.value) })} options={Array.from({ length: 24 }, (_, h) => ({ value: String(h), label: hourLabel(h) }))} /></GField>
          <GField label="Using data from"><GSelect aria-label="Using data from" value={f.dataRange} onChange={(e) => set({ dataRange: e.target.value as Form["dataRange"] })} options={opts(RULE_DATA_RANGES)} /></GField>
          <GField label="Email results"><GSelect aria-label="Email results" value={f.email} onChange={(e) => set({ email: e.target.value as Form["email"] })} options={[{ value: "CHANGES_OR_ERRORS", label: "Changes or errors only" }, { value: "ALWAYS", label: "Every run" }, { value: "NEVER", label: "Never" }]} /></GField>
        </div>
        <p className="text-xs text-(--g-text-2)">The simulator doesn&apos;t send email. Results arrive in Notifications.</p>
        {preview && (
          <div className="rounded border border-(--g-border) p-3" role="region" aria-label="Preview">
            <p className="mb-1 text-sm font-medium">If this rule ran now</p>
            <ChangeList rows={preview} empty="No changes. Nothing matches right now." />
          </div>
        )}
      </div>
    </GDialog>
  );
}

function pickList(ctx: GoogleContext, level: Level): Array<{ id: string; name: string }> {
  const g = ctx.g;
  const own = <T extends { customerId: string; status: string }>(rec: Record<string, T>) => Object.values(rec).filter((x) => x.customerId === ctx.accountId && x.status !== "REMOVED");
  if (level === "CAMPAIGN") return own(g.campaigns).filter((c) => !c.isDraft).map((c) => ({ id: c.id, name: c.name }));
  if (level === "AD_GROUP") return own(g.adGroups).map((a) => ({ id: a.id, name: `${a.name} · ${g.campaigns[a.campaignId]?.name ?? ""}` }));
  if (level === "KEYWORD") return own(g.adGroupCriteria).flatMap((k) => (k.target.kind === "KEYWORD" && !k.negative ? [{ id: k.id, name: `${k.target.text} · ${g.campaigns[k.campaignId]?.name ?? ""}` }] : []));
  return own(g.ads).map((a) => ({ id: a.id, name: `Ad ${a.id} · ${g.adGroups[a.adGroupId]?.name ?? ""}` }));
}
