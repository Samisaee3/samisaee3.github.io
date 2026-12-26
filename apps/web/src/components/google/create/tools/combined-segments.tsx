"use client";
// Tools > Shared library > Audience manager > Combined segments: segments joined with AND, OR and NOT.
// Rules and model: packages/engine/src/google/spec/combined-segments.ts (support.google.com/google-ads/answer/9066030).
import { useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { AudiencePicker } from "@/components/google/editors/targeting";
import { GButton, GCard, GDialog, GEmpty, GIconButton, GTable, GTextField } from "../ui";
import { useGRun, type GoogleContext } from "../hooks";
import { SEGMENT_BASE_ADULTS, combinedSegmentPeople, segmentLabel, type GoogleCombinedSegment, type GoogleSegmentRef } from "../lib/engine";
import { gDate } from "../lib/format";
import type { AudienceSelection } from "../lib/wizard";

const refs = (v: AudienceSelection[]): GoogleSegmentRef[] => v.map((s) => ({ segmentType: s.segmentType as GoogleSegmentRef["segmentType"], segmentId: s.segmentId }));
const adults = (n: number) => {
  const pct = (n / SEGMENT_BASE_ADULTS) * 100;
  return pct === 0 ? "—" : pct < 0.1 ? "<0.1%" : `${pct.toFixed(1)}%`;
};

export function CombinedSegments({ ctx }: { ctx: GoogleContext }) {
  const run = useGRun();
  const [edit, setEdit] = useState<GoogleCombinedSegment | "new" | null>(null);
  const rows = Object.values(ctx.g.combinedSegments ?? {}).filter((c) => c.customerId === ctx.accountId && c.status !== "REMOVED");
  const say = (rs: GoogleSegmentRef[], join: string) => rs.map((r) => segmentLabel(ctx.g, r)).join(join);
  return (
    <GCard
      padded={false}
      title="Combined segments"
      description="Reach people who match several segments at once, and leave out people who match others"
      actions={
        <GButton size="sm" variant="primary" onClick={() => setEdit("new")}>
          <Plus className="size-4" /> Combined segment
        </GButton>
      }
    >
      <GTable
        rows={rows}
        rowKey={(c) => c.id}
        empty={<GEmpty title="No combined segments">Example: people in the market for perfume AND interested in luxury shopping, NOT your past buyers.</GEmpty>}
        columns={[
          { id: "n", header: "Name", cell: (c) => c.name },
          { id: "r", header: "Rule", cell: (c) => `${c.include.map((g) => (g.length > 1 ? `(${say(g, " OR ")})` : say(g, ""))).join(" AND ")}${c.exclude.length ? ` NOT ${say(c.exclude, ", ")}` : ""}` },
          { id: "s", header: "Share of adults", align: "right", cell: (c) => adults(combinedSegmentPeople(ctx.g, c)) },
          { id: "c", header: "Created", cell: (c) => gDate(c.createdAt) },
          {
            id: "a",
            header: "",
            align: "right",
            cell: (c) => (
              <span className="inline-flex">
                <GIconButton label={`Edit ${c.name}`} onClick={() => setEdit(c)}>
                  <Pencil className="size-4" />
                </GIconButton>
                <GIconButton label={`Remove ${c.name}`} onClick={() => void run("google.combinedSegment.remove", { combinedSegmentId: c.id }, { success: "Combined segment removed" })}>
                  <Trash2 className="size-4" />
                </GIconButton>
              </span>
            ),
          },
        ]}
      />
      {edit && <CombinedDialog ctx={ctx} segment={edit === "new" ? null : edit} onClose={() => setEdit(null)} />}
    </GCard>
  );
}

function CombinedDialog({ ctx, segment, onClose }: { ctx: GoogleContext; segment: GoogleCombinedSegment | null; onClose(): void }) {
  const run = useGRun();
  const pick = (rs: GoogleSegmentRef[]): AudienceSelection[] => rs.map((r) => ({ ...r, label: segmentLabel(ctx.g, r) }));
  const [name, setName] = useState(segment?.name ?? "");
  const [groups, setGroups] = useState<AudienceSelection[][]>(segment ? segment.include.map(pick) : [[]]);
  const [exclude, setExclude] = useState<AudienceSelection[]>(segment ? pick(segment.exclude) : []);
  const [open, setOpen] = useState<number | "not" | null>(segment ? null : 0);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const rule = { include: groups.filter((g) => g.length).map(refs), exclude: refs(exclude) };
  const included = rule.include.length > 0;
  const save = async () => {
    setErr(null);
    if (!name.trim()) return setErr("Enter a name");
    if (!included) return setErr("Include at least one audience segment");
    setBusy(true);
    const r = segment
      ? await run("google.combinedSegment.update", { combinedSegmentId: segment.id, name: name.trim(), ...rule }, { success: "Combined segment saved", surface: "save", quietErrors: true })
      : await run("google.combinedSegment.create", { customerId: ctx.accountId, name: name.trim(), ...rule }, { success: "Combined segment saved", surface: "save", quietErrors: true });
    setBusy(false);
    if (!r.ok) return setErr(r.error?.message ?? "Couldn't save");
    onClose();
  };
  const box = (key: number | "not", title: string, value: AudienceSelection[], onChange: (v: AudienceSelection[]) => void, remove?: () => void) => (
    <section className="rounded-lg border border-(--g-border)" aria-label={title}>
      <div className="flex items-center gap-2 px-3 py-2">
        <button type="button" className="min-w-0 flex-1 text-start" aria-expanded={open === key} onClick={() => setOpen(open === key ? null : key)}>
          <span className="block text-sm font-medium">{title}</span>
          <span className="block truncate text-xs text-(--g-text-2)">{value.length ? value.map((v) => v.label).join(key === "not" ? ", " : " OR ") : "Choose segments"}</span>
        </button>
        {remove && (
          <GIconButton label="Remove this group" onClick={remove}>
            <Trash2 className="size-4" />
          </GIconButton>
        )}
      </div>
      {open === key && (
        <div className="border-t border-(--g-border) p-3">
          <AudiencePicker value={value} onChange={onChange} g={ctx.g} customerId={ctx.accountId} showMode={false} allowCombined={false} />
        </div>
      )}
    </section>
  );
  return (
    <GDialog
      open
      onClose={onClose}
      size="lg"
      title={segment ? "Edit combined segment" : "New combined segment"}
      footer={
        <>
          <GButton variant="text" onClick={onClose}>
            Cancel
          </GButton>
          <GButton variant="primary" loading={busy} onClick={() => void save()}>
            Save
          </GButton>
        </>
      }
    >
      <div className="space-y-3">
        <GTextField label="Segment name" value={name} onChange={setName} double={false} />
        <p className="text-sm font-medium">Include people who match the following conditions</p>
        {groups.map((g, i) => (
          <div key={i} className="space-y-3">
            {i > 0 && <p className="text-xs font-medium text-(--g-primary)">AND</p>}
            {box(i, i === 0 ? "Any of these segments (OR)" : "And also any of these (OR)", g, (v) => setGroups(groups.map((x, j) => (j === i ? v : x))), groups.length > 1 ? () => (setGroups(groups.filter((_, j) => j !== i)), setOpen(null)) : undefined)}
          </div>
        ))}
        <GButton size="sm" variant="text" onClick={() => (setGroups([...groups, []]), setOpen(groups.length))}>
          <Plus className="size-4" /> Narrow segments (AND)
        </GButton>
        {included ? box("not", "Exclude segments (NOT)", exclude, setExclude) : <p className="text-xs text-(--g-text-2)">Include at least one segment before you exclude any.</p>}
        <p className="text-sm" aria-live="polite">
          Share of adults: <strong>{adults(combinedSegmentPeople(ctx.g, rule))}</strong> <span className="text-xs text-(--g-text-2)">Simulated. Google doesn&apos;t publish how much segments overlap, so they&apos;re treated as independent.</span>
        </p>
        {err && <p className="text-sm text-(--g-red)">{err}</p>}
      </div>
    </GDialog>
  );
}
