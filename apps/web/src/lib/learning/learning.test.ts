import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { apply, createWorkspace } from "@paperbid/engine";
import { LESSONS as MISSIONS, missionsFor } from "../academy/lessons.ts";
import { canCheck, check, retry, toNumber, type Answer } from "./answers.ts";
import type { Course, LessonDoc, QuestionStep } from "./content.ts";
import { EMPTY, addMistake, dueLessons, finishLesson, mistakeReviewed, nextStep, parseProgress, reviewed, saveTest, unitDone, unitState, type Progress } from "./progress.ts";
import { SC } from "../../components/learning/scenes.js";

const read = (f: string) => JSON.parse(readFileSync(join(import.meta.dirname, "../../content/learn", f), "utf8"));
const courses = read("courses.json") as Course[];
const lessons = Object.assign({}, ...courses.map((c) => read(`lessons/${c.id}.json`))) as Record<string, LessonDoc>;
const steps = Object.values(lessons).flatMap((l) => l.steps.flatMap((s) => (s.type === "fin" ? [] : [{ l, s: s as QuestionStep }])));

const right = (s: QuestionStep): Answer => {
  if (s.type === "choice") return { sel: s.opts.findIndex((o) => o[1]) };
  if (s.type === "tap") return { sel: Object.keys(s.targets).find((k) => s.targets[k]![0]) };
  if (s.type === "input") return { val: String(s.ans) };
  if (s.type === "order") return { order: s.items.map((_, i) => i) };
  return { picked: s.items.filter((i) => i[2]).map((i) => i[0]) };
};
const wrong = (s: QuestionStep): Answer => {
  if (s.type === "choice") return { sel: s.opts.findIndex((o) => !o[1]) };
  if (s.type === "tap") return { sel: Object.keys(s.targets).find((k) => !s.targets[k]![0]) };
  if (s.type === "input") return { val: String(s.ans * 7 + 13) };
  if (s.type === "order") return { order: s.items.map((_, i) => i).reverse() };
  return { picked: s.items.filter((i) => !i[2]).slice(0, 1).map((i) => i[0]) };
};

describe("lesson content", () => {
  it("has every lesson the paths list, and a next lesson that exists", () => {
    for (const c of courses) for (const u of c.units) for (const l of u.lessons) assert.ok(lessons[l.id], l.id);
    for (const l of Object.values(lessons)) assert.equal(l.steps.at(-1)!.type, "fin", l.id);
  });
  it("can be finished: the right answer passes and a wrong one explains itself, on every step", () => {
    assert.ok(steps.length > 1300);
    for (const { l, s } of steps) {
      const at = `${l.id}/${s.id}`;
      assert.ok(canCheck(s, right(s)), at);
      const ok = check(s, right(s));
      assert.equal(ok.done, true, at);
      assert.equal(ok.first, true, at);
      const bad = check(s, wrong(s));
      assert.equal(bad.wrong, true, at);
      assert.ok(bad.feedback, `${at}: no reason for a wrong answer`);
      assert.equal(check(s, { ...retry(s, bad), ...right(s) }).first, false, at);
    }
  });
  it("draws every picture without losing a part or leaking a value", () => {
    for (const { l, s } of steps) {
      if (!s.scene) continue;
      const step = s.type === "order" ? { ...s, shuf: s.items.map((_, i) => i) } : s;
      const html = SC[s.scene.k]!(s.scene, { sel: s.type === "pick" ? [] : null, seen: 1 }, false, step) + SC[s.scene.k]!(s.scene, { sel: s.type === "pick" ? [] : null, seen: 1 }, true, step);
      assert.doesNotMatch(html, /undefined|NaN|\[object/, `${l.id}/${s.id}`);
      // Everything that can be tapped has a button, and every button has an answer.
      if (s.type === "tap") assert.deepEqual([...new Set([...html.matchAll(/data-t="([^"]+)"/g)].map((m) => m[1]))].sort(), Object.keys(s.targets).sort(), `${l.id}/${s.id}`);
    }
  });
  it("reads numbers typed in Arabic", () => {
    assert.equal(toNumber("٣٫٥"), 3.5);
    assert.equal(toNumber("1,200 ريال"), 1200);
    assert.ok(Number.isNaN(toNumber("كثير")));
  });
});

describe("progress", () => {
  const now = new Date(2026, 11, 26, 23, 30);
  const later = (d: number) => new Date(2026, 11, 26 + d, 9);
  it("brings a lesson back after 1, 3, 7 and 21 days, and tomorrow after a miss", () => {
    let p = finishLesson(EMPTY, "g1-1", 1, now);
    assert.deepEqual(dueLessons(p, now), []);
    assert.deepEqual(dueLessons(p, later(1)), ["g1-1"]);
    p = reviewed(p, "g1-1", true, later(1));
    assert.equal(p.due["g1-1"]!.on, "2026-12-30");
    p = reviewed(p, "g1-1", true, later(4));
    assert.equal(p.due["g1-1"]!.on, "2027-01-06");
    p = reviewed(p, "g1-1", false, later(11));
    assert.deepEqual(p.due["g1-1"], { on: "2027-01-07", n: 0 });
  });
  it("clears a mistake after two right answers", () => {
    let p = addMistake(EMPTY, { lesson: "g1-1", step: "a", q: "", said: "", why: "" }, now);
    p = addMistake(p, { lesson: "g1-1", step: "a", q: "", said: "", why: "" }, now);
    assert.equal(p.mistakes.length, 1);
    p = mistakeReviewed(p, "g1-1", "a", true);
    assert.equal(p.mistakes.length, 1);
    assert.equal(mistakeReviewed(p, "g1-1", "a", true).mistakes.length, 0);
    assert.equal(mistakeReviewed(p, "g1-1", "a", false).mistakes[0]!.fixed, 0);
  });
  it("leads through lessons, then missions, then the test, to the end of every path", () => {
    for (const c of courses) {
      let p: Progress = EMPTY;
      const of = (u: { n: number }) => missionsFor(c.id, u.n).map((m) => m.id);
      const kinds = new Set<string>();
      for (let i = 0; i < 400; i++) {
        const n = nextStep(p, c, of);
        kinds.add(n.kind);
        if (n.kind === "finished") break;
        if (n.kind === "lesson") p = finishLesson(p, n.id, 1, now);
        if (n.kind === "mission") p = { ...p, missions: { ...p.missions, [n.id]: now.toISOString() } };
        if (n.kind === "test") p = saveTest(p, `${c.id}-${n.unit.n}`, 90, now);
      }
      assert.ok(kinds.has("finished"), c.id);
      for (const u of c.units) assert.equal(unitDone(unitState(p, c, u, of(u)), u), true);
    }
  });
  it("survives damaged or foreign saved data", () => {
    for (const raw of [null, "", "{", "[]", "{\"v\":2}", "{\"v\":1,\"lessons\":[1],\"mistakes\":{},\"due\":null}"]) assert.deepEqual({ ...parseProgress(raw), course: undefined }, { ...EMPTY, course: undefined });
    assert.equal(parseProgress('{"v":1,"lessons":{"g1-1":{"i":"x"}}}').lessons["g1-1"]!.i, 0);
  });
});

describe("missions", () => {
  it("cover units that exist, and nearly every unit of the Google and Meta paths from the third on", () => {
    for (const m of MISSIONS) assert.ok(courses.find((c) => c.id === m.track)!.units.some((u) => u.n === m.unit), m.id);
    const missing = courses.filter((c) => c.id === "google" || c.id === "meta").flatMap((c) => c.units.filter((u) => u.n > 2 && !missionsFor(c.id, u.n).length).map((u) => `${c.id}-${u.n}`));
    assert.deepEqual(missing, ["meta-11", "meta-12"]);
  });
  it("aren't already ticked in a new practice business", () => {
    let s = createWorkspace({ seed: 3 });
    const run = (type: string, payload: unknown) => {
      const r = apply(s, { type, payload });
      assert.ok(r.ok, `${type}: ${r.error?.message}`);
      s = r.state;
      return r.data as { id: string };
    };
    const brandId = run("brand.add", { brand: { id: "jo", name: "متجر", vertical: "other", aov: 35, website: "https://example.com", google: { locationCode: 2400, locationName: "Jordan", languageCode: "ar", keywords: [{ text: "سماعات", monthlyVolume: 900 }] } } }).id ?? "jo";
    for (const platform of ["meta", "google"]) run("account.create", { platform, name: "متجر", brandId, startingFunds: 5000 });
    const done = MISSIONS.flatMap((m) => m.steps.filter((x) => x.kind === "do" && x.done(s)).map((x) => `${m.id}.${x.id}`));
    assert.deepEqual(done.sort(), ["g1.acct", "g1.jo", "m1.acct"]);
  });
});
