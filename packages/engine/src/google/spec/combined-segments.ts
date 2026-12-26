// Combined segments (Audience manager > Combined segments): segments joined with AND, OR and NOT.
//   - "Include people who match the following conditions": OR inside a group, AND between groups.
//   - At least one segment must be included before an exclusion is allowed, and exclusions only affect this combined segment.
//     https://support.google.com/google-ads/answer/9066030
//   - Any criteria can be combined: detailed demographics, affinity, in-market, life events, your data.
//     https://support.google.com/google-ads/answer/9066029
// Read 2026-12-25.
import type { GoogleCombinedSegment, GoogleSegmentRef, GoogleState } from "../types.ts";
import { AUDIENCE_SEGMENTS } from "./targeting.ts";

/** US adults the bundled segment sizes are measured against. */
export const SEGMENT_BASE_ADULTS = 258_000_000;
/** SIM LIMITS, to keep the editor usable. Google's own limits for this form weren't found in the help pages above. */
export const COMBINED_SEGMENT_LIMITS = { groups: 10, segmentsPerGroup: 50, excluded: 50 } as const;

/** People in one segment, on the bundled US scale (your data segments: their Display size). */
export function segmentPeople(g: GoogleState, ref: GoogleSegmentRef): number {
  if (ref.segmentType === "USER_LIST") return g.userLists[ref.segmentId]?.sizeForDisplay ?? 0;
  if (ref.segmentType === "CUSTOM_SEGMENT") return 2_500_000;
  return AUDIENCE_SEGMENTS.find((s) => s.id === ref.segmentId)?.sizeUs ?? 5_000_000;
}

/**
 * People in a combined segment. SIM MODEL: segments overlap as if they were independent (Google doesn't publish overlaps),
 * so OR grows the audience, AND narrows it, and NOT removes the share that also matches an excluded segment.
 */
export function combinedSegmentPeople(g: GoogleState, c: Pick<GoogleCombinedSegment, "include" | "exclude">): number {
  const share = (r: GoogleSegmentRef) => Math.min(1, segmentPeople(g, r) / SEGMENT_BASE_ADULTS);
  const any = (rs: GoogleSegmentRef[]) => 1 - rs.reduce((none, r) => none * (1 - share(r)), 1);
  const groups = c.include.filter((x) => x.length);
  if (!groups.length) return 0;
  return Math.round(groups.reduce((a, rs) => a * any(rs), 1) * (1 - any(c.exclude)) * SEGMENT_BASE_ADULTS);
}

/** A segment's display name. */
export function segmentLabel(g: GoogleState, ref: GoogleSegmentRef): string {
  if (ref.segmentType === "USER_LIST") return g.userLists[ref.segmentId]?.name ?? ref.segmentId;
  if (ref.segmentType === "CUSTOM_SEGMENT") return g.customSegments[ref.segmentId]?.name ?? ref.segmentId;
  return AUDIENCE_SEGMENTS.find((s) => s.id === ref.segmentId)?.path.at(-1) ?? ref.segmentId;
}

/** True when everyone in the combined segment already interacted with the business (one whole AND group is your data). */
export const isRemarketing = (c: Pick<GoogleCombinedSegment, "include">): boolean => c.include.some((rs) => rs.length > 0 && rs.every((r) => r.segmentType === "USER_LIST"));
