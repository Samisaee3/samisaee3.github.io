import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join } from "node:path";
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { advance, apply, createWorkspace, type SimState } from "@paperbid/engine";
import { LESSONS, answerKey, lessonProgress, stepDone, type DoStep } from "./lessons.ts";

const root = join(import.meta.dirname, "../..");
const files = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? files(join(dir, f.name)) : /\.tsx?$/.test(f.name) && !/test/.test(f.name) ? [join(dir, f.name)] : []));
const steps = LESSONS.flatMap((l) => l.steps.map((s) => ({ l, s })));
const dos = steps.flatMap(({ l, s }) => (s.kind === "do" ? [{ l, s }] : []));

describe("lessons", () => {
  it("have unique ids, a source, and questions with one valid answer", () => {
    assert.equal(new Set(LESSONS.map((l) => l.id)).size, LESSONS.length);
    assert.equal(new Set(steps.map(({ l, s }) => answerKey(l, s))).size, steps.length);
    for (const l of LESSONS) assert.match(l.source, /^https:\/\/(support\.google\.com|www\.facebook\.com)\//);
    for (const { s } of steps) if (s.kind === "ask") assert.ok(s.options[s.correct]);
  });

  it("only link to screens that exist", () => {
    for (const { s } of dos) assert.equal(existsSync(join(root, "app/(sim)", s.href, "page.tsx")), true, s.href);
  });

  it("only point at labels that are in the interface or the platform specs", () => {
    const spec = ["google", "meta"].flatMap((p) => files(join(root, "../../../packages/engine/src", p, "spec")));
    const code = [...["google", "meta", "shell", "academy"].flatMap((d) => files(join(root, "components", d))), ...spec].map((f) => readFileSync(f, "utf8")).join("\n");
    for (const t of new Set(dos.flatMap(({ s }) => s.find))) assert.equal(new RegExp(`[>"\`\\s]${t.replace(/[+*?^$(){}|[\]\\]/g, "\\$&")}\\s*[<"\`{(]`).test(code), true, t);
  });
});

describe("lesson checks read the workspace", () => {
  const run = (s: SimState, type: string, payload: unknown) => {
    const r = apply(s, { type, payload });
    if (!r.ok) throw new Error(`${type}: ${r.error?.message}`);
    return { s: r.state, data: r.data as { id: string } };
  };
  const step = (key: string) => dos.find(({ l, s }) => answerKey(l, s) === key)!.s as DoStep;

  it("are all open in an empty workspace, and never throw", () => {
    const s = createWorkspace({ seed: 1 });
    for (const { l, s: x } of dos) assert.equal(x.done(s), false, answerKey(l, x));
    for (const l of LESSONS) assert.equal(lessonProgress(l, null, {}).next, 0);
  });

  it("open and close with the account's real state", () => {
    let s = createWorkspace({ seed: 1 });
    s = run(s, "brand.add", { brand: { id: "jo", name: "متجر", vertical: "ecommerce_general", aov: 20, website: "https://example.com", google: { locationCode: 2400, locationName: "Jordan", languageCode: "ar", keywords: [{ text: "عطور", monthlyVolume: 900 }] } } }).s;
    assert.equal(step("g1.jo").done(s), true);
    const acct = run(s, "account.create", { platform: "google", name: "JO", brandId: "jo", startingFunds: 500 });
    s = acct.s;
    assert.equal(step("g1.acct").done(s), true);
    assert.equal(step("m1.acct").done(s), false);
    const neg = run(s, "google.negativeKeywordList.create", { customerId: acct.data.id, name: "سلبيات", keywords: [{ text: "وظائف", matchType: "BROAD" }] });
    assert.equal(step("g4.neg").done(neg.s), true);
    const seg = (id: string) => ({ segmentType: "AFFINITY", segmentId: id });
    const one = run(s, "google.combinedSegment.create", { customerId: acct.data.id, name: "أ", include: [[seg("affinity:80101")]] });
    assert.equal(step("g9.combined").done(one.s), false);
    const two = run(s, "google.combinedSegment.create", { customerId: acct.data.id, name: "أ", include: [[seg("affinity:80101")], [seg("affinity:80102")]] });
    assert.equal(step("g9.combined").done(two.s), true);
    assert.equal(step("g9.combined").done(run(two.s, "google.combinedSegment.remove", { combinedSegmentId: two.data.id }).s), false);
    assert.equal(step("g6.week").done(advance(s, 24)), false);
  });

  it("questions are done only with the right answer", () => {
    const { l, s } = steps.find(({ s: x }) => x.kind === "ask")!;
    if (s.kind !== "ask") throw new Error("question");
    assert.equal(stepDone(l, s, null, {}), false);
    assert.equal(stepDone(l, s, null, { [answerKey(l, s)]: (s.correct + 1) % s.options.length }), false);
    assert.equal(stepDone(l, s, null, { [answerKey(l, s)]: s.correct }), true);
  });
});
