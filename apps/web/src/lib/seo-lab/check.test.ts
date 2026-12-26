import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { checkPage, covers, headHtml, linksIn, words, type CheckId, type SeoPage } from "./check.ts";
import { EXERCISES, exerciseDone } from "./exercises.ts";

const clean = { ...EXERCISES[0]!.page, title: "عطور رجالية في عمّان مع توصيل في اليوم نفسه" };
const level = (over: Partial<SeoPage>, id: CheckId, others: SeoPage[] = []) => checkPage({ ...clean, ...over }, others).find((f) => f.id === id)?.level;

describe("SEO checks", () => {
  it("a good Arabic page has no errors or notes", () => {
    assert.deepEqual(checkPage(clean).filter((f) => f.level !== "ok"), []);
  });

  it("matches Arabic words across hamza, ta marbuta, diacritics and the article", () => {
    assert.deepEqual(words("العطورُ الأصليّة"), words("عطور اصليه"));
    assert.equal(covers("عطور في عمان", "أفضل العطور في عمّان"), 1);
  });

  it("titles: length is only a note; vague, repeated or duplicate ones are errors", () => {
    assert.equal(level({ title: `عطور رجالية في عمّان ${"مع هدية مجانية وتغليف ".repeat(3)}` }, "title"), "note");
    assert.equal(level({ title: "الصفحة الرئيسية" }, "title"), "error");
    assert.equal(level({ title: "عطور رجالية عطور نسائية عطور" }, "stuffing"), "error");
    assert.equal(level({}, "titleUnique", [{ ...clean, id: "other" }]), "error");
    assert.equal(level({}, "titleUnique", [clean]), "ok");
  });

  it("URLs: Arabic words with hyphens pass; underscores, spaces and bare ids don't", () => {
    assert.equal(level({ slug: "عطور-رجالية" }, "url"), "ok");
    assert.equal(level({ slug: "perfume/men" }, "url"), "ok");
    for (const slug of ["عطور_رجالية", "عطور رجالية", "p?id=3", "4471", ""]) assert.equal(level({ slug }, "url"), "error", slug);
  });

  it("images and links", () => {
    assert.equal(level({ images: [{ file: "IMG_2044.jpg", alt: "زجاجة عطر" }] }, "images"), "error");
    assert.equal(level({ images: [{ file: "عطر-خشبي.jpg", alt: "" }] }, "images"), "error");
    assert.equal(level({ images: [] }, "images"), "note");
    assert.deepEqual(linksIn("انظر [عطور](/a) و[موقع](https://example.com)"), [{ text: "عطور", href: "/a" }, { text: "موقع", href: "https://example.com" }]);
    for (const l of ["[اضغط هنا](/a)", "[عطور](#)", "[عطور](javascript:void(0))"]) assert.equal(level({ body: `${clean.body}\n${l}` }, "links"), "error", l);
  });

  it("every exercise starts unsolved for its own checks and can be solved", () => {
    for (const e of EXERCISES) {
      assert.equal(exerciseDone(e, e.page), false, e.id);
      assert.equal(exerciseDone(e, clean), true, e.id);
    }
  });

  it("the exported tags are escaped and percent-encoded", () => {
    const html = headHtml({ ...clean, title: '"><script>x</script>', noindex: true }, "example.com");
    assert.ok(!html.includes("<script>"));
    assert.ok(html.includes("noindex"));
    assert.match(html, /https:\/\/example\.com\/%D8/);
  });
});
