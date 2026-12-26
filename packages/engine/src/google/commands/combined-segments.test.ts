import { test } from "node:test";
import assert from "node:assert/strict";
import { advance } from "../../core/engine.ts";
import { combinedSegmentPeople, isRemarketing, SEGMENT_BASE_ADULTS } from "../spec/combined-segments.ts";
import { AUDIENCE_SEGMENTS } from "../spec/targeting.ts";
import type { GoogleSegmentRef } from "../types.ts";
import { searchCampaign, world, type World } from "./test-helpers.ts";

const seg = (i: number): GoogleSegmentRef => ({ segmentType: AUDIENCE_SEGMENTS[i]!.type, segmentId: AUDIENCE_SEGMENTS[i]!.id });
const [A, B, C] = [seg(0), seg(1), seg(2)];
const people = (w: World, include: GoogleSegmentRef[][], exclude: GoogleSegmentRef[] = []) => combinedSegmentPeople(w.s.google, { include, exclude });
const create = (w: World, o: object = {}) => w.ok<{ id: string }>("google.combinedSegment.create", { customerId: w.cid, name: "Buyers", include: [[A, B], [C]], ...o }).id;

test("OR grows a combined segment, AND narrows it, NOT removes people", () => {
  const w = world();
  const a = people(w, [[A]]);
  assert.ok(Math.abs(a - AUDIENCE_SEGMENTS[0]!.sizeUs) < 2);
  assert.ok(people(w, [[A, B]]) > a && people(w, [[A, B]]) < a + AUDIENCE_SEGMENTS[1]!.sizeUs);
  assert.ok(people(w, [[A], [B]]) < Math.min(a, AUDIENCE_SEGMENTS[1]!.sizeUs));
  assert.ok(people(w, [[A]], [B]) < a);
  // The two halves of A (with and without B) add up to A.
  assert.ok(Math.abs(people(w, [[A], [B]]) + people(w, [[A]], [B]) - a) < 3);
  assert.ok(people(w, [AUDIENCE_SEGMENTS.map((_, i) => seg(i))]) < SEGMENT_BASE_ADULTS);
});

test("combined segment rules: an inclusion first, no segment on both sides, unique names, known segments only", () => {
  const w = world();
  assert.match(w.err("google.combinedSegment.create", { customerId: w.cid, name: "X", include: [], exclude: [A] }).message, /at least one audience segment/);
  w.err("google.combinedSegment.create", { customerId: w.cid, name: "X", include: [[A]], exclude: [A] });
  w.err("google.combinedSegment.create", { customerId: w.cid, name: "X", include: [[A, A]] });
  w.err("google.combinedSegment.create", { customerId: w.cid, name: "X", include: [[{ segmentType: "USER_LIST", segmentId: "nope" }]] });
  create(w);
  w.err("google.combinedSegment.create", { customerId: w.cid, name: "buyers", include: [[A]] });
});

test("a combined segment is used in an ad group, reported by name, and can't be removed while in use", () => {
  const w = world();
  const id = create(w, { exclude: [seg(3)] });
  const c = searchCampaign(w);
  const group = c.adGroupIds[0]!;
  w.ok("google.adGroup.setAudiences", { adGroupId: group, segments: [{ segmentType: "COMBINED_SEGMENT", segmentId: id }], mode: "OBSERVATION" });
  assert.match(w.err("google.combinedSegment.remove", { combinedSegmentId: id }).message, /in use/);
  const [row] = w.q<Array<{ name: string; people: number }>>("google.combinedSegments.list", { customerId: w.cid });
  assert.ok(row!.name === "Buyers" && row!.people > 0);
  w.s = advance(w.s, 72);
  assert.ok(JSON.stringify(w.q("google.report", { customerId: w.cid, level: "audience" })).includes("Buyers"));
  w.ok("google.adGroup.setAudiences", { adGroupId: group, segments: [] });
  w.ok("google.combinedSegment.update", { combinedSegmentId: id, exclude: [] });
  w.ok("google.combinedSegment.remove", { combinedSegmentId: id });
  assert.equal(w.q<unknown[]>("google.combinedSegments.list", { customerId: w.cid }).length, 0);
});

test("segments inside a combined segment can't be removed under it; one built on your data counts as remarketing", () => {
  const w = world();
  const custom = w.ok<{ id: string }>("google.customSegment.create", { customerId: w.cid, name: "Searchers", type: "SEARCH", members: [{ kind: "KEYWORD", value: "rain jacket" }] }).id;
  create(w, { include: [[{ segmentType: "CUSTOM_SEGMENT", segmentId: custom }]] });
  assert.match(w.err("google.customSegment.remove", { customSegmentId: custom }).message, /combined segment/i);
  const list: GoogleSegmentRef = { segmentType: "USER_LIST", segmentId: "x" };
  assert.ok(isRemarketing({ include: [[list], [A]] }) && !isRemarketing({ include: [[list, A]] }));
});
