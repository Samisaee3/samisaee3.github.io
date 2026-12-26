"use client";
// Bid simulator: an icon next to a bid (Max. CPC, Default max. CPC) or a campaign's budget that opens the estimates for
// other bids, targets or budgets over the last 7 days, with one click to use one of them.
// Rules and maths: engine google/delivery/bid-simulator.ts (https://support.google.com/google-ads/answer/2470105).

import { useMemo, useState } from "react";
import { ChartSpline } from "lucide-react";
import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { google, query, type Command } from "@paperbid/engine";
import { cn } from "@/components/ui/cn";
import { Dialog } from "@/components/ui/dialog";
import { HangingSpinner } from "@/components/glitch";
import { spec } from "@/components/google/shell/engine";
import { CoachTip, GButton, GSelect, IconButton, Notice } from "@/components/google/shell/ui";
import { useGoogleCommand } from "@/components/google/shell/use-command";
import type { ReadyScope } from "./frame";
import { DASH, fmtMoney, fmtShortDate } from "./lib/format";

const METRICS = {
  clicks: { label: "Clicks", money: false },
  cost: { label: "Cost", money: true },
  impressions: { label: "Impressions", money: false },
  topImpressions: { label: "Top impressions", money: false },
  conversions: { label: "Conversions", money: false },
  conversionValue: { label: "Conversion value", money: true },
} as const;
type Metric = keyof typeof METRICS;
const show = (m: Metric, v: number | null) => (v == null ? DASH : METRICS[m].money ? fmtMoney(v) : v.toLocaleString("en-US", { maximumFractionDigits: 2 }));

const KIND = {
  KEYWORD: { title: "Bid simulator", bid: "Max. CPC", surface: "google.keyword.save" },
  AD_GROUP: { title: "Bid simulator", bid: "Default max. CPC", surface: "google.adGroup.save" },
  CAMPAIGN_BIDS: { title: "Campaign bid simulator", bid: "All bids", surface: "google.adGroup.save" },
  CAMPAIGN_BUDGET: { title: "Budget ideas", bid: "Daily budget", surface: "google.campaign.save" },
  TARGET_CPA: { title: "Target CPA simulator", bid: "Target CPA", surface: "google.campaign.save" },
  TARGET_ROAS: { title: "Target ROAS simulator", bid: "Target ROAS", surface: "google.campaign.save" },
} as const;
type Kind = keyof typeof KIND;
const kindOf = (s: ReadyScope, scope: google.SimulatorScope, id: string): Kind => (scope !== "CAMPAIGN_TARGET" ? scope : s.state.google.campaigns[id]?.bidding.targetRoas ? "TARGET_ROAS" : "TARGET_CPA");
const showBid = (kind: Kind, v: number) => {
  if (kind === "TARGET_ROAS") return `${Math.round(v * 100)}%`;
  if (kind !== "CAMPAIGN_BIDS") return fmtMoney(v);
  const pct = Math.round((v - 1) * 100);
  return pct ? `${pct > 0 ? "+" : ""}${pct}%` : "No change";
};

/** The simulator for a campaign's Budget column, when there is one. */
export function CampaignSimulatorButton({ s, id, name }: { s: ReadyScope; id: string; name: string }) {
  const scope = google.campaignSimulator(s.state, id);
  return scope && <BidSimulatorButton s={s} scope={scope} id={id} name={name} />;
}

export function BidSimulatorButton({ s, scope, id, name }: { s: ReadyScope; scope: google.SimulatorScope; id: string; name: string }) {
  const [open, setOpen] = useState(false);
  const kind = kindOf(s, scope, id);
  const what = KIND[kind].title;
  return (
    <>
      <IconButton label={`${what}: ${name}`} className="size-6" onClick={() => setOpen(true)}>
        <ChartSpline className="size-4" aria-hidden="true" />
      </IconButton>
      {open && <SimulatorDialog s={s} scope={scope} kind={kind} id={id} name={name} onClose={() => setOpen(false)} />}
    </>
  );
}

function SimulatorDialog({ s, scope, kind, id, name, onClose }: { s: ReadyScope; scope: google.SimulatorScope; kind: Kind; id: string; name: string; onClose: () => void }) {
  const sim = useMemo(() => query(s.state, "google.bidSimulator", { scope, id }) as google.BidSimulation, [s.state, scope, id]);
  const [metric, setMetric] = useState<Metric>("clicks");
  const [picked, setPicked] = useState<number | null>(null);
  const { run, hang } = useGoogleCommand(KIND[kind].surface);
  const bidName = KIND[kind].bid;
  const points = sim.available ? sim.points : [];
  const current = points.find((p) => p.current)?.bid ?? null;
  const chosen = picked ?? current;
  const campaign = scope.startsWith("CAMPAIGN") ? s.state.google.campaigns[id] : undefined;
  const portfolio = scope === "CAMPAIGN_TARGET" && !!campaign?.bidding.portfolioId;

  function commands(value: number): Command[] {
    const g = s.state.google;
    const keyword = (criterionId: string, cpcBid: number) => ({ type: "google.keyword.update", payload: { criterionId, cpcBid } });
    const group = (adGroupId: string, cpcBid: number) => ({ type: "google.adGroup.update", payload: { adGroupId, cpcBid } });
    if (kind === "KEYWORD") return [keyword(id, value)];
    if (kind === "AD_GROUP") return [group(id, value)];
    if (kind === "CAMPAIGN_BUDGET") return [{ type: "google.budget.update", payload: { budgetId: campaign!.budgetId, amount: value } }];
    if (kind !== "CAMPAIGN_BIDS") return [{ type: "google.campaign.setBidding", payload: { campaignId: id, bidding: { ...campaign!.bidding, [kind === "TARGET_CPA" ? "targetCpa" : "targetRoas"]: value } } }];
    const scaled = (bid: number) => Math.max(0.01, Math.round(bid * value * 100) / 100);
    const groups = Object.values(g.adGroups).filter((a) => a.campaignId === id && a.status !== "REMOVED");
    const keywords = Object.values(g.adGroupCriteria).filter((k) => k.campaignId === id && k.status !== "REMOVED" && !k.negative && k.target.kind === "KEYWORD" && k.cpcBid);
    return [...groups.filter((a) => a.cpcBid).map((a) => group(a.id, scaled(a.cpcBid!))), ...keywords.map((k) => keyword(k.id, scaled(k.cpcBid!)))];
  }

  async function apply() {
    if (chosen == null) return;
    const r = await run(commands(chosen), { success: `${bidName} updated` });
    if (r?.every((x) => x.ok)) onClose();
  }

  const metrics = (Object.keys(METRICS) as Metric[]).filter((m) => points.every((p) => p[m] != null));
  const needsBudget = points.some((p) => p.extraBudget > 0);
  return (
    <Dialog
      open
      onClose={onClose}
      size="lg"
      className="text-start whitespace-normal"
      title={KIND[kind].title}
      description={name}
      footer={
        <>
          <HangingSpinner state={hang} label="Saving" className="mr-auto text-(--g-text-2)" />
          <GButton onClick={onClose}>{sim.available ? "Cancel" : "Close"}</GButton>
          {sim.available && (
            <GButton variant="primary" disabled={chosen === current || portfolio} onClick={apply}>
              Apply
            </GButton>
          )}
        </>
      }
    >
      {!sim.available ? (
        <Notice tone="info">
          <span className="font-medium">No simulation available.</span> {sim.reason}
        </Notice>
      ) : (
        <div className="space-y-3 text-sm">
          <p className="text-(--g-text-2)">
            Estimates of what {fmtShortDate(sim.from)} to {fmtShortDate(sim.to)} could have looked like with {kind === "CAMPAIGN_BIDS" ? "every bid in the campaign raised or lowered" : `another ${kind.startsWith("TARGET") ? bidName : bidName.toLowerCase().replace("cpc", "CPC")}`}. They don&apos;t predict future results.
          </p>
          <label className="flex items-center gap-2">
            <span className="text-(--g-text-2)">Metric</span>
            <GSelect value={metric} onChange={(e) => setMetric(e.target.value as Metric)}>
              {metrics.map((m) => (
                <option key={m} value={m}>
                  {METRICS[m].label}
                </option>
              ))}
            </GSelect>
          </label>
          <div className="h-44 w-full" role="img" aria-label={`${METRICS[metric].label} by ${bidName}`}>
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={points} margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
                <CartesianGrid vertical={false} stroke="var(--g-border)" />
                <XAxis dataKey="bid" type="number" domain={["dataMin", "dataMax"]} tickFormatter={(v: number) => showBid(kind, v)} tick={{ fill: "var(--g-text-2)", fontSize: 11 }} tickLine={false} axisLine={{ stroke: "var(--g-border)" }} />
                <YAxis tick={{ fill: "var(--g-text-2)", fontSize: 11 }} tickLine={false} axisLine={false} width={56} tickFormatter={(v: number) => `${METRICS[metric].money ? "$" : ""}${v.toLocaleString("en-US")}`} />
                <Tooltip
                  contentStyle={{ background: "var(--g-surface)", border: "1px solid var(--g-border)", borderRadius: 8, fontSize: 12, color: "var(--g-text)" }}
                  labelFormatter={(v) => `${bidName} ${showBid(kind, Number(v))}`}
                  formatter={(v) => [show(metric, typeof v === "number" ? v : null), METRICS[metric].label]}
                />
                {current != null && <ReferenceLine x={current} stroke="var(--g-text-3)" strokeDasharray="4 3" />}
                {chosen != null && chosen !== current && <ReferenceLine x={chosen} stroke="var(--g-primary)" />}
                <Line type="monotone" dataKey={metric} stroke="var(--g-primary)" strokeWidth={2} dot={{ r: 3 }} isAnimationActive={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[34rem] text-[13px] tabular-nums">
              <thead>
                <tr className="border-b border-(--g-border) text-(--g-text-2)">
                  <th scope="col" className="py-2 text-start font-medium">
                    {bidName}
                  </th>
                  {metrics.map((m) => (
                    <th key={m} scope="col" className="px-2 py-2 text-end font-medium">
                      {METRICS[m].label}
                    </th>
                  ))}
                  {needsBudget && (
                    <th scope="col" className="px-2 py-2 text-end font-medium">
                      Additional budget/day
                    </th>
                  )}
                </tr>
              </thead>
              <tbody>
                {points.map((p) => (
                  <tr key={p.bid} className={cn("border-b border-(--g-border)", p.bid === chosen && "bg-(--g-primary-soft)")}>
                    <th scope="row" className="py-1.5 text-start font-normal">
                      <label className="flex cursor-pointer items-center gap-2 ps-1">
                        <input type="radio" name="simulated-bid" className="accent-(--g-primary)" checked={p.bid === chosen} onChange={() => setPicked(p.bid)} />
                        {showBid(kind, p.bid)}
                        {p.current && <span className="text-xs text-(--g-text-2)">(current)</span>}
                      </label>
                    </th>
                    {metrics.map((m) => (
                      <td key={m} className="px-2 py-1.5 text-end">
                        {show(m, p[m])}
                      </td>
                    ))}
                    {needsBudget && <td className="px-2 py-1.5 text-end">{p.extraBudget ? fmtMoney(p.extraBudget) : DASH}</td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!metrics.includes("conversions") && <p className="text-xs text-(--g-text-2)">Conversion estimates need conversion tracking and at least one conversion in these 7 days.</p>}
          {portfolio && <p className="text-xs text-(--g-text-2)">This target belongs to a portfolio bid strategy. Change it in Bid strategies.</p>}
          <CoachTip title="Read the extra clicks, not the total">Compare two rows: extra cost divided by extra clicks is what each added click really costs. It is usually more than your average CPC.</CoachTip>
          {scope === "CAMPAIGN_TARGET" && <p className="text-xs text-(--g-text-2)">A big change to the target can take a few days to settle ({spec.BID_STRATEGIES[kind === "TARGET_ROAS" ? "TARGET_ROAS" : "TARGET_CPA"].label}).</p>}
        </div>
      )}
    </Dialog>
  );
}
