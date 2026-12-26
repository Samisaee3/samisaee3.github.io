import { test } from "node:test";
import assert from "node:assert/strict";
import { MAX_CATCH_UP_HOURS, liveStep, parseLive } from "./live-clock.ts";

const H = 3_600_000;
const a = { real: 1000 * H, sim: 5000 * H };

test("live clock: runs only whole hours that passed, and never the same hour twice", () => {
  assert.deepEqual(liveStep(a, a.real + 0.9 * H, a.sim), { hours: 0, reanchor: false });
  assert.deepEqual(liveStep(a, a.real + 1 * H, a.sim), { hours: 1, reanchor: false });
  assert.deepEqual(liveStep(a, a.real + 1.5 * H, a.sim + H), { hours: 0, reanchor: false });
});

test("live clock: catches up after the page was closed, with a cap", () => {
  assert.equal(liveStep(a, a.real + 50.2 * H, a.sim + 2 * H).hours, 48);
  assert.deepEqual(liveStep(a, a.real + 5000 * H, a.sim), { hours: MAX_CATCH_UP_HOURS, reanchor: true });
});

test("live clock: fast-forwarding by hand starts a new anchor instead of freezing the clock for days", () => {
  assert.deepEqual(liveStep(a, a.real + H, a.sim + 168 * H), { hours: 0, reanchor: true });
  assert.equal(liveStep(a, a.real - H, a.sim).reanchor, true, "the computer's clock went back");
});

test("live clock: bad stored values turn it off", () => {
  for (const raw of [null, "", "x", "{}", '{"real":1}']) assert.equal(parseLive(raw), null);
  assert.deepEqual(parseLive('{"real":1,"sim":2}'), { real: 1, sim: 2 });
});
