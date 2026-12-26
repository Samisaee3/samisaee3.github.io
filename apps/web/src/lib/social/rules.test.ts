import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { checkPost, monthGrid, readPosts, shiftMonth, toCsv, type Post } from "./rules.ts";

const post = (o: Partial<Post> = {}): Post => ({ id: "post-1", date: "2027-02-10", time: "19:00", networks: ["instagram"], title: "", text: "رمضان كريم", images: 1, videos: 0, status: "draft", ...o });
const errors = (o: Partial<Post>) => checkPost(post(o)).filter((i) => i.level === "error").map((i) => i.network);

describe("content planner rules", () => {
  it("checks each network's limits", () => {
    assert.deepEqual(errors({}), []);
    assert.deepEqual(errors({ networks: ["x", "threads", "facebook"], text: "أ".repeat(300) }), ["x"]);
    assert.deepEqual(errors({ networks: ["instagram", "tiktok"], images: 0 }), ["instagram", "tiktok"]);
    assert.deepEqual(errors({ images: 21 }), ["instagram"]);
    assert.deepEqual(errors({ networks: ["youtube"], images: 0, videos: 1 }), ["youtube"]);
    assert.deepEqual(errors({ networks: ["youtube"], images: 0, videos: 1, title: "عنوان" }), []);
    assert.deepEqual(errors({ networks: ["tiktok", "linkedin"], images: 1, videos: 1 }), ["tiktok", "linkedin"]);
    assert.deepEqual(errors({ networks: [] }), [null]);
    assert.deepEqual(errors({ networks: ["x"], images: 0, text: "🌙".repeat(280) }), []);
  });

  it("lays a month out from Saturday and moves across years", () => {
    const g = monthGrid("2027-02");
    assert.equal(g.length, 35);
    assert.equal(monthGrid("2026-08").length, 35);
    assert.equal(monthGrid("2027-10").length, 42);
    assert.equal(new Date(g[0]! + "T00:00:00Z").getUTCDay(), 6);
    assert.ok(g.includes("2027-02-28"));
    assert.equal(shiftMonth("2026-12", 1), "2027-01");
    assert.equal(shiftMonth("2027-01", -1), "2026-12");
  });

  it("exports CSV that Excel opens in Arabic and that can't run formulas", () => {
    const csv = toCsv([post({ text: '=HYPERLINK("x")\nسطر' })]);
    assert.equal(csv.startsWith("\uFEFF"), true);
    assert.ok(csv.includes(`"'=HYPERLINK(""x"")`));
  });

  it("drops damaged saved posts", () => {
    assert.deepEqual(readPosts("{"), []);
    assert.equal(readPosts(JSON.stringify([post(), { id: 1 }, post({ networks: ["nope" as never] }), post({ status: "x" as never }), post({ date: "soon" })])).length, 1);
  });
});
