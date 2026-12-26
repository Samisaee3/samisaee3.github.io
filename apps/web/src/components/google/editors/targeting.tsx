"use client";
// Targeting editors: locations (+ location options), languages, audience segments (Search / Browse with
// Google's "What their interests and habits are" categories, Your data, Custom), ad schedule, devices and
// demographics. Data: spec/targeting.ts (real geo/language constant ids). Sources:
// https://support.google.com/google-ads/answer/1722038 , https://support.google.com/google-ads/answer/2454012 ,
// https://support.google.com/google-ads/answer/2404244 . Verified 2026-11. OWNER: google ui-create.

import { useMemo, useState } from "react";
import { Plus, Search, Trash2 } from "lucide-react";
import { cn } from "@/components/ui/cn";
import { GButton, GCheckbox, GChip, GIconButton, GInput, GRadio, GSelect } from "@/components/google/create/ui";
import { AGE_RANGES, AUDIENCE_SEGMENTS, AUDIENCE_SETTING, DEVICES, DEVICE_BRANDS, GENDERS, JORDAN_CARRIERS, MOBILE_OPERATING_SYSTEMS, WIFI_NETWORK, LANGUAGES, LOCATION_OPTIONS, searchGeoTargets, type DayOfWeek, type Device, type GoogleAgeRange, type GoogleDeviceTargeting, type GoogleGender, type GoogleState } from "@/components/google/create/lib/engine";
import type { AudienceSelection, LocationPreset, LocationSelection, SchedulePeriod } from "@/components/google/create/lib/wizard";
import { radiusError, radiusSelection, scheduleIssues } from "@/components/google/create/lib/wizard";
import { sizeLabel } from "@/components/google/create/lib/format";

export function LocationEditor({ preset, onPreset, locations, onLocations, targetType, onTargetType, error, radiusTargets = true }: {
  preset: LocationPreset;
  onPreset(p: LocationPreset): void;
  locations: LocationSelection[];
  onLocations(l: LocationSelection[]): void;
  targetType: "PRESENCE_OR_INTEREST" | "PRESENCE";
  onTargetType(t: "PRESENCE_OR_INTEREST" | "PRESENCE"): void;
  error?: string | null;
  /** Offer "Radius" (Local Services campaigns take named areas only). */
  radiusTargets?: boolean;
}) {
  const [q, setQ] = useState("");
  const [showOptions, setShowOptions] = useState(false);
  const matches = searchGeoTargets(q, 8);
  const [point, setPoint] = useState("");
  const [radius, setRadius] = useState("10");
  const [unit, setUnit] = useState<"MILES" | "KILOMETERS">("KILOMETERS");
  const radiusProblem = radiusError(radius, unit);
  const near = radiusSelection(point, radius, unit, locations);
  const add = (id: number, name: string, negative: boolean) => {
    if (locations.some((l) => l.id === id)) return;
    onLocations([...locations, { id, name, negative }]);
    setQ("");
  };
  return (
    <div className="space-y-3">
      <p className="text-sm text-(--g-text-2)">Select locations for this campaign</p>
      <div className="space-y-0.5">
        <GRadio name="loc" value="ALL" checked={preset === "ALL"} onChange={() => onPreset("ALL")} label="All countries and territories" />
        <GRadio name="loc" value="US_CA" checked={preset === "US_CA"} onChange={() => onPreset("US_CA")} label="United States and Canada" />
        <GRadio name="loc" value="US" checked={preset === "US"} onChange={() => onPreset("US")} label="United States" />
        <GRadio name="loc" value="JO" checked={preset === "JO"} onChange={() => onPreset("JO")} label="Jordan" />
        <GRadio name="loc" value="CUSTOM" checked={preset === "CUSTOM"} onChange={() => onPreset("CUSTOM")} label="Enter another location" />
      </div>
      {(preset === "CUSTOM" || locations.some((l) => l.negative)) && (
        <div className="space-y-2 rounded-lg border border-(--g-border) p-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 size-5 text-(--g-text-3)" aria-hidden="true" />
            <GInput className="pl-10" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Enter a location to target or exclude" aria-label="Search locations" />
          </div>
          {matches.length > 0 && (
            <ul className="divide-y divide-(--g-surface-3) rounded border border-(--g-border)">
              {matches.map((m) => (
                <li key={m.id} className="flex items-center justify-between gap-2 px-3 py-2 text-sm">
                  <span>
                    {m.canonicalName.split(",").join(", ")} <span className="text-xs text-(--g-text-2)">· {m.type}</span>
                  </span>
                  <span className="flex gap-1">
                    <GButton size="sm" variant="text" onClick={() => add(m.id, m.canonicalName, false)}>
                      Target
                    </GButton>
                    <GButton size="sm" variant="text" onClick={() => add(m.id, m.canonicalName, true)}>
                      Exclude
                    </GButton>
                  </span>
                </li>
              ))}
            </ul>
          )}
          {q.trim() && matches.length === 0 && <p className="text-xs text-(--g-text-2)">No matching locations in the simulator&apos;s location list.</p>}
          {radiusTargets && <fieldset className="border-t border-(--g-surface-3) pt-3">
            <legend className="sr-only">Target a radius</legend>
            <p className="mb-1.5 text-sm font-medium">Radius</p>
            <div className="flex flex-wrap items-center gap-2">
              <GInput className="w-52" value={point} onChange={(e) => setPoint(e.target.value)} placeholder="Coordinates: 31.95, 35.91" aria-label="Radius center coordinates" />
              <GInput className="w-20" inputMode="decimal" value={radius} onChange={(e) => setRadius(e.target.value)} aria-label="Radius" />
              <GSelect className="w-24" value={unit} onChange={(e) => setUnit(e.target.value as typeof unit)} options={[{ value: "KILOMETERS", label: "km" }, { value: "MILES", label: "mi" }]} aria-label="Radius unit" />
              <GButton size="sm" variant="text" disabled={!near} onClick={() => near && (onLocations([...locations, near]), setPoint(""))}>
                Target
              </GButton>
            </div>
            {radiusProblem && <p role="alert" className="mt-1.5 text-xs text-(--g-red)">{radiusProblem}</p>}
            <p className="mt-1.5 text-xs text-(--g-text-2)">Google also refuses areas below its privacy thresholds and may show ads rarely in very small ones. It publishes no figures, so the simulator doesn&apos;t apply them.</p>
          </fieldset>}
          {locations.length > 0 && (
            <ul className="space-y-1">
              {locations.map((l) => (
                <li key={l.id} className="flex items-center justify-between rounded bg-(--g-surface-2) px-3 py-1.5 text-sm">
                  <span>
                    {l.proximity ? l.name : l.name.split(",").join(", ")}
                    <span className={cn("ml-2 text-xs", l.negative ? "text-(--g-red)" : "text-(--g-green)")}>{l.negative ? "Excluded" : "Targeted"}</span>
                  </span>
                  <GIconButton label="Remove location" onClick={() => onLocations(locations.filter((x) => x.id !== l.id))}>
                    <Trash2 className="size-4" />
                  </GIconButton>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      {preset !== "CUSTOM" && (
        <GButton size="sm" variant="text" onClick={() => onPreset("CUSTOM")}>
          <Plus className="size-4" /> Exclude locations
        </GButton>
      )}
      {error && <p className="text-xs text-(--g-red)">{error}</p>}
      <p className="text-xs text-(--g-text-2)">Google estimates where people are from several signals, so location targeting isn&apos;t 100% accurate.</p>
      <button type="button" className="text-sm font-medium text-(--g-primary)" onClick={() => setShowOptions((s) => !s)} aria-expanded={showOptions}>
        {showOptions ? "▾" : "▸"} Location options
      </button>
      {showOptions && (
        <div className="space-y-3 pl-4">
          <div>
            <p className="text-sm font-medium">Include</p>
            {LOCATION_OPTIONS.positive.map((o) => (
              <GRadio key={o.id} name="geo-inc" value={o.id} checked={targetType === o.id} onChange={() => onTargetType(o.id)} label={o.label} />
            ))}
          </div>
          <div>
            <p className="text-sm font-medium">Exclude</p>
            {LOCATION_OPTIONS.negative.map((o) => (
              <GRadio key={o.id} name="geo-exc" value={o.id} checked onChange={() => {}} label={o.label} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export function LanguageEditor({ value, onChange }: { value: number[]; onChange(v: number[]): void }) {
  const [q, setQ] = useState("");
  const all = value.length === 0;
  const options = LANGUAGES.filter((l) => !value.includes(l.id) && l.name.toLowerCase().includes(q.toLowerCase()));
  return (
    <div className="space-y-2">
      <p className="text-sm text-(--g-text-2)">Select the languages your customers speak.</p>
      <div className="flex flex-wrap gap-1.5">
        {all ? (
          <GChip>All languages</GChip>
        ) : (
          value.map((id) => (
            <GChip key={id} onRemove={() => onChange(value.filter((x) => x !== id))}>
              {LANGUAGES.find((l) => l.id === id)?.name ?? id}
            </GChip>
          ))
        )}
      </div>
      <GInput value={q} onChange={(e) => setQ(e.target.value)} placeholder="Start typing or select a language" aria-label="Search languages" />
      {q && (
        <div className="flex flex-wrap gap-1.5">
          {options.map((l) => (
            <GChip key={l.id} tone="blue" onClick={() => (onChange([...value, l.id]), setQ(""))}>
              + {l.name}
            </GChip>
          ))}
        </div>
      )}
      <GCheckbox checked={all} onChange={(v) => onChange(v ? [] : [1000])} label="All languages" />
    </div>
  );
}

const BROWSE_GROUPS = [
  { id: "YOUR_DATA", label: "How they have interacted with your business", sub: "Your data segments" },
  { id: "AFFINITY", label: "What their interests and habits are", sub: "Affinity segments" },
  { id: "IN_MARKET", label: "What they are actively researching or planning", sub: "In-market segments" },
  { id: "LIFE_EVENT", label: "Life events", sub: "Life events" },
  { id: "DETAILED_DEMOGRAPHIC", label: "Who they are", sub: "Detailed demographics" },
  { id: "CUSTOM", label: "Custom segments", sub: "Custom segments" },
  { id: "COMBINED", label: "Your combined audience segments", sub: "Combined segments" },
] as const;

/** Audience segments picker (Search + Browse), with Targeting vs Observation. */
export function AudiencePicker({ value, onChange, g, customerId, mode, onMode, showMode = true, allowCombined = true }: {
  value: AudienceSelection[];
  onChange(v: AudienceSelection[]): void;
  g: GoogleState;
  customerId: string | null;
  mode?: "OBSERVATION" | "TARGETING";
  onMode?: (m: "OBSERVATION" | "TARGETING") => void;
  showMode?: boolean;
  /** Combined segments work in ad groups and campaigns, not inside saved audiences or other combined segments. */
  allowCombined?: boolean;
}) {
  const [tab, setTab] = useState<"search" | "browse">("browse");
  const [q, setQ] = useState("");
  const [group, setGroup] = useState<(typeof BROWSE_GROUPS)[number]["id"]>("AFFINITY");
  const all = useMemo(() => {
    const out: Array<AudienceSelection & { size: number; group: string; path: string }> = [];
    for (const s of AUDIENCE_SEGMENTS) out.push({ segmentType: s.type, segmentId: s.id, label: s.path.at(-1)!, path: s.path.join(" > "), size: s.sizeUs, group: s.type });
    for (const u of Object.values(g.userLists)) if (u.customerId === customerId) out.push({ segmentType: "USER_LIST", segmentId: u.id, label: u.name, path: `Your data > ${u.type === "CRM_BASED" ? "Customer lists" : "Website visitors"}`, size: u.sizeForDisplay, group: "YOUR_DATA" });
    for (const c of Object.values(g.customSegments)) if (c.customerId === customerId && c.status !== "REMOVED") out.push({ segmentType: "CUSTOM_SEGMENT", segmentId: c.id, label: c.name, path: "Custom segments", size: 0, group: "CUSTOM" });
    if (allowCombined) for (const c of Object.values(g.combinedSegments ?? {})) if (c.customerId === customerId && c.status !== "REMOVED") out.push({ segmentType: "COMBINED_SEGMENT", segmentId: c.id, label: c.name, path: "Combined segments", size: 0, group: "COMBINED" });
    return out;
  }, [g, customerId, allowCombined]);
  const list = tab === "search" ? all.filter((a) => q && (a.label + a.path).toLowerCase().includes(q.toLowerCase())) : all.filter((a) => a.group === group);
  const has = (id: string) => value.some((v) => v.segmentId === id);
  const toggle = (a: AudienceSelection) => onChange(has(a.segmentId) ? value.filter((v) => v.segmentId !== a.segmentId) : [...value, { segmentType: a.segmentType, segmentId: a.segmentId, label: a.label }]);
  return (
    <div className="space-y-3">
      {showMode && onMode && (
        <div className="space-y-0.5">
          {(["OBSERVATION", "TARGETING"] as const).map((m) => (
            <GRadio key={m} name="aud-mode" value={m} checked={mode === m} onChange={() => onMode(m)} label={AUDIENCE_SETTING[m].label} description={AUDIENCE_SETTING[m].description} />
          ))}
        </div>
      )}
      <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_260px]">
        <div className="rounded-lg border border-(--g-border)">
          <div className="flex border-b border-(--g-border) text-sm">
            {(["search", "browse"] as const).map((t) => (
              <button key={t} type="button" onClick={() => setTab(t)} className={cn("flex-1 px-3 py-2 font-medium", tab === t ? "border-b-2 border-(--g-primary) text-(--g-primary)" : "text-(--g-text-2)")}>
                {t === "search" ? "Search" : "Browse"}
              </button>
            ))}
          </div>
          {tab === "search" ? (
            <div className="p-3">
              <GInput value={q} onChange={(e) => setQ(e.target.value)} placeholder='Try "cooking", "moving" or "investors"' aria-label="Search audience segments" />
            </div>
          ) : (
            <div className="flex flex-wrap gap-1.5 p-3">
              {BROWSE_GROUPS.filter((b) => allowCombined || b.id !== "COMBINED").map((b) => (
                <GChip key={b.id} selected={group === b.id} onClick={() => setGroup(b.id)}>
                  {b.label}
                </GChip>
              ))}
            </div>
          )}
          <ul className="max-h-64 divide-y divide-(--g-surface-3) overflow-y-auto border-t border-(--g-border)">
            {list.map((a) => (
              <li key={a.segmentId}>
                <label className="flex cursor-pointer items-center gap-3 px-3 py-2 text-sm hover:bg-(--g-hover)">
                  <input type="checkbox" className="accent-(--g-primary)" checked={has(a.segmentId)} onChange={() => toggle(a)} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate">{a.label}</span>
                    <span className="block truncate text-[11px] text-(--g-text-2)">{a.path}</span>
                  </span>
                  {a.size > 0 && <span className="text-xs text-(--g-text-2)">{sizeLabel(a.size)}</span>}
                </label>
              </li>
            ))}
            {list.length === 0 && <li className="px-3 py-6 text-center text-xs text-(--g-text-2)">{tab === "search" ? "Search for a segment" : "No segments here yet. Create them in Audience manager."}</li>}
          </ul>
        </div>
        <div className="rounded-lg border border-(--g-border) p-3">
          <p className="mb-2 text-xs font-medium text-(--g-text-2)">Selected ({value.length})</p>
          {value.length === 0 && <p className="text-xs text-(--g-text-3)">None selected</p>}
          <div className="flex flex-col gap-1.5">
            {value.map((v) => (
              <GChip key={v.segmentId} onRemove={() => onChange(value.filter((x) => x.segmentId !== v.segmentId))}>
                {v.label}
              </GChip>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

const DAY_OPTS: Array<{ value: SchedulePeriod["day"]; label: string }> = [
  { value: "ALL", label: "All days" },
  { value: "WEEKDAYS", label: "Mondays - Fridays" },
  { value: "WEEKENDS", label: "Saturdays - Sundays" },
  ...(["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY", "SUNDAY"] as DayOfWeek[]).map((d) => ({ value: d, label: d.charAt(0) + d.slice(1).toLowerCase() })),
];

const TIMES = Array.from({ length: 97 }, (_, i) => {
  const h = Math.floor(i / 4);
  const m = (i % 4) * 15;
  const v = `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
  const label = h === 24 ? "12:00 AM (midnight)" : `${h % 12 === 0 ? 12 : h % 12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
  return { value: v, label };
});

/** Ad schedule: up to 6 periods per day, 15-minute increments, account time zone. */
export function ScheduleEditor({ value, onChange, timeZone, disabled }: { value: SchedulePeriod[]; onChange(v: SchedulePeriod[]): void; timeZone: string; disabled?: string }) {
  if (disabled) return <p className="text-sm text-(--g-text-2)">{disabled}</p>;
  const issues = scheduleIssues(value);
  return (
    <div className="space-y-2">
      {value.length === 0 && <p className="text-sm text-(--g-text-2)">All day (no schedule). Ads can show at any time.</p>}
      {value.map((p, i) => (
        <div key={i} className="flex flex-wrap items-center gap-2">
          <GSelect className="w-48" value={p.day} options={DAY_OPTS.map((d) => ({ value: d.value, label: d.label }))} onChange={(e) => onChange(value.map((x, j) => (j === i ? { ...x, day: e.target.value as SchedulePeriod["day"] } : x)))} aria-label="Day" />
          <GSelect className="w-40" value={p.start} options={TIMES.slice(0, 96)} onChange={(e) => onChange(value.map((x, j) => (j === i ? { ...x, start: e.target.value } : x)))} aria-label="Start time" />
          <span className="text-sm text-(--g-text-2)">to</span>
          <GSelect className="w-44" value={p.end} options={TIMES.slice(1)} onChange={(e) => onChange(value.map((x, j) => (j === i ? { ...x, end: e.target.value } : x)))} aria-label="End time" />
          <GIconButton label="Remove" onClick={() => onChange(value.filter((_, j) => j !== i))}>
            <Trash2 className="size-4" />
          </GIconButton>
        </div>
      ))}
      <GButton size="sm" variant="text" onClick={() => onChange([...value, { day: "WEEKDAYS", start: "09:00", end: "17:00" }])}>
        <Plus className="size-4" /> Add
      </GButton>
      {issues.map((m) => (
        <p key={m} className="text-xs text-(--g-red)">
          {m}
        </p>
      ))}
      <p className="text-xs text-(--g-text-2)">Based on account time zone: {timeZone}</p>
    </div>
  );
}

export function DeviceEditor({ value, onChange, note }: { value: Device[]; onChange(v: Device[]): void; note?: string }) {
  const all = value.length === 0;
  return (
    <div className="space-y-1">
      <GRadio name="dev" value="all" checked={all} onChange={() => onChange([])} label="Show on all eligible devices (computers, mobile, tablet, and TV screens)" />
      <GRadio name="dev" value="some" checked={!all} onChange={() => onChange(["MOBILE", "DESKTOP"])} label="Set specific targeting for devices" />
      {!all && (
        <div className="pl-7">
          {DEVICES.map((d) => (
            <GCheckbox key={d.id} checked={value.includes(d.id)} onChange={(v) => onChange(v ? [...value, d.id] : value.filter((x) => x !== d.id))} label={d.label} />
          ))}
        </div>
      )}
      {note && <p className="text-xs text-(--g-text-2)">{note}</p>}
    </div>
  );
}

const DEVICE_LISTS = [
  { key: "operatingSystems", title: "Operating systems", options: MOBILE_OPERATING_SYSTEMS },
  { key: "brands", title: "Device brands", options: DEVICE_BRANDS },
] as const;

export function deviceTargetingSummary(t: GoogleDeviceTargeting): string {
  const label = (id: string) => [...DEVICES, ...MOBILE_OPERATING_SYSTEMS, ...DEVICE_BRANDS, ...JORDAN_CARRIERS].find((x) => x.id === id)?.label ?? "Wi-Fi";
  return [...t.devices, ...t.operatingSystems, ...t.brands, ...t.networks].map(label).join(", ") || "Show on all devices";
}

/** Device types plus the mobile and tablet options of Display, Video and Demand Gen campaigns. */
export function DeviceTargetingEditor({ value, onChange, tv, jordan }: { value: GoogleDeviceTargeting; onChange(v: GoogleDeviceTargeting): void; tv: boolean; jordan: boolean }) {
  const all = !value.devices.length;
  const toggle = <T extends string>(list: T[], id: T, on: boolean) => (on ? [...list, id] : list.filter((x) => x !== id));
  const mobile = value.devices.includes("MOBILE") || value.devices.includes("TABLET");
  const none = { operatingSystems: [], brands: [], networks: [] };
  // The mobile lists are hidden without phones or tablets, so they must not keep limiting the campaign.
  const setDevices = (devices: Device[]) => onChange({ ...value, devices, ...(devices.includes("MOBILE") || devices.includes("TABLET") ? {} : none) });
  const networks = [...(jordan ? JORDAN_CARRIERS : []), { id: WIFI_NETWORK, label: "Wi-Fi traffic" }];
  return (
    <div className="space-y-3">
      <div className="space-y-1">
        <GRadio name="devt" value="all" checked={all} onChange={() => onChange({ devices: [], ...none })} label="Show on all devices" />
        <GRadio name="devt" value="some" checked={!all} onChange={() => onChange({ ...value, devices: ["MOBILE", "TABLET"] })} label="Set specific targeting for devices" />
      </div>
      {!all && (
        <div className="space-y-4 pl-7">
          <div>
            {DEVICES.filter((d) => tv || d.id !== "CONNECTED_TV").map((d) => (
              <GCheckbox key={d.id} checked={value.devices.includes(d.id)} onChange={(on) => setDevices(toggle(value.devices, d.id, on))} label={d.label} />
            ))}
          </div>
          {mobile && (
            <div className="grid gap-4 sm:grid-cols-3">
              {DEVICE_LISTS.map((l) => (
                <div key={l.key} role="group" aria-label={l.title}>
                  <p className="mb-1 text-sm font-medium">{l.title}</p>
                  {l.options.map((o) => (
                    <GCheckbox key={o.id} checked={(value[l.key] as string[]).includes(o.id)} onChange={(on) => onChange({ ...value, [l.key]: toggle(value[l.key] as string[], o.id, on) })} label={o.label} />
                  ))}
                </div>
              ))}
              <div role="group" aria-label="Networks">
                <p className="mb-1 text-sm font-medium">Networks</p>
                {networks.map((o) => (
                  <GCheckbox key={o.id} checked={value.networks.includes(o.id)} onChange={(on) => onChange({ ...value, networks: toggle(value.networks, o.id, on) })} label={o.label} />
                ))}
              </div>
            </div>
          )}
          <p className="text-xs text-(--g-text-2)">Nothing selected in a list means no limit. A carrier covers its customers on any connection; Wi-Fi traffic covers everyone on Wi-Fi.</p>
        </div>
      )}
    </div>
  );
}

export function DemographicsEditor({ ages, genders, onAges, onGenders, genderBeta }: { ages: GoogleAgeRange[]; genders: GoogleGender[]; onAges(v: GoogleAgeRange[]): void; onGenders(v: GoogleGender[]): void; genderBeta?: boolean }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div>
        <p className="mb-1 text-sm font-medium">Age</p>
        <GCheckbox checked={ages.length === 0} onChange={(v) => onAges(v ? [] : AGE_RANGES.map((a) => a.id).filter((a) => a !== "AGE_RANGE_UNDETERMINED"))} label="All ages" />
        {AGE_RANGES.map((a) => (
          <GCheckbox key={a.id} checked={ages.length === 0 || ages.includes(a.id)} onChange={(v) => onAges(v ? [...ages, a.id] : (ages.length ? ages : AGE_RANGES.map((x) => x.id)).filter((x) => x !== a.id))} label={a.label} className="pl-5" />
        ))}
      </div>
      <div>
        <p className="mb-1 text-sm font-medium">Gender{genderBeta && <span className="ml-1 rounded bg-(--g-primary-soft) px-1 text-[10px] text-(--g-primary)">Beta</span>}</p>
        <GCheckbox checked={genders.length === 0} onChange={(v) => onGenders(v ? [] : ["FEMALE", "MALE"])} label="All genders" />
        {GENDERS.map((a) => (
          <GCheckbox key={a.id} checked={genders.length === 0 || genders.includes(a.id)} onChange={(v) => onGenders(v ? [...genders, a.id] : (genders.length ? genders : GENDERS.map((x) => x.id)).filter((x) => x !== a.id))} label={a.label} className="pl-5" />
        ))}
      </div>
    </div>
  );
}

export function locationSummary(preset: string, locations: LocationSelection[]): string {
  const inc = preset === "ALL" ? "All countries and territories" : preset === "US" ? "United States" : preset === "US_CA" ? "United States; Canada" : preset === "JO" ? "Jordan" : locations.filter((l) => !l.negative).map((l) => (l.proximity ? l.name : l.name.split(",")[0])).join("; ") || "No locations";
  const exc = locations.filter((l) => l.negative).length;
  return exc ? `${inc} (${exc} excluded)` : inc;
}

export function languageSummary(ids: number[]): string {
  return ids.length ? ids.map((id) => LANGUAGES.find((l) => l.id === id)?.name ?? id).join(", ") : "All languages";
}
