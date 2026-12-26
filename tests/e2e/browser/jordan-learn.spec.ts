// Arabic learning tools: click-through lessons that tick themselves, combined segments, the SEO lab and the content planner.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test, expect } from "./fixtures.ts";
import { readState, shot, watchErrors } from "./helpers.ts";
import { ownBusiness } from "./jordan-helpers.ts";

test("a lesson follows the learner, points at the control and ticks a step when the account changes", async ({ page }) => {
  test.setTimeout(180_000);
  const errs = watchErrors(page);
  await ownBusiness(page);
  await page.goto("/simulators");
  await shot(page, "simulators");
  await page.getByRole("button", { name: /بنية الحساب/ }).click();
  // The business and the ad account already exist, so the lesson opens on the campaign step.
  await expect(page).toHaveURL(/\/google\/aw\/campaigns\/new/);
  const coach = page.getByRole("region", { name: "المهمة" });
  await expect(coach.getByText("2 من 5")).toBeVisible();
  await page.getByRole("button", { name: /^Website traffic/ }).click();
  await coach.getByRole("button", { name: "دلّني على الزر" }).click();
  await expect(page.getByRole("button", { name: /^Search [A-Z]/ })).toHaveCSS("outline-style", "solid");
  // The panel would cover the Search card, so it steps aside; one click brings it back.
  await page.getByRole("button", { name: /المهمة:/ }).click();
  await shot(page, "coach");
  await coach.getByRole("button", { name: /كل الخطوات/ }).click();
  await coach.getByRole("button", { name: /أين تضبط الميزانية/ }).click();
  await coach.getByRole("button", { name: "في الإعلان" }).click();
  await expect(coach.getByText("ليس هذا.")).toBeVisible();
  await coach.getByRole("button", { name: "في الحملة" }).click();
  await expect(coach.getByText("3 من 5")).toBeVisible();

  // Combined segments: the step is open, the learner builds one, the step ticks by itself.
  await page.goto("/simulators");
  await page.getByRole("button", { name: /أدوات متقدمة/ }).click();
  await expect(page).toHaveURL(/audiencemanager/);
  await expect(coach.getByText("0 من 3")).toBeVisible();
  await coach.getByRole("button", { name: "تصغير المهمة" }).click();
  await page.getByRole("tab", { name: /Combined segments/ }).click();
  await page.getByRole("button", { name: "Combined segment", exact: true }).click();
  const dialog = page.locator("dialog[open]");
  await dialog.getByLabel("Segment name").fill("مهتمون بالجمال وليسوا هواة طبخ");
  await dialog.getByRole("checkbox", { name: /Beauty Mavens/ }).check();
  await dialog.getByRole("button", { name: /Narrow segments/ }).click();
  await dialog.getByRole("checkbox", { name: /Value Shoppers/ }).check();
  await dialog.getByRole("button", { name: /Exclude segments/ }).click();
  await dialog.getByRole("checkbox", { name: /Cooking Enthusiasts/ }).check();
  await shot(page, "combined-segment");
  await dialog.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("row", { name: /مهتمون بالجمال/ })).toContainText("Beauty Mavens AND Value Shoppers NOT Cooking Enthusiasts");
  await page.getByRole("button", { name: /المهمة:/ }).click();
  await expect(coach.getByText("1 من 3")).toBeVisible();
  // The Google task stays out of the Meta simulator.
  await page.goto("/meta/adsmanager/manage/campaigns");
  await expect(page.getByRole("link", { name: "المحاكيات" })).toBeVisible();
  await expect(coach).toHaveCount(0);
  // It can be picked in a campaign.
  await page.goto("/google/aw/auctioninsights");
  await expect(page.getByRole("heading", { name: /منافسوك في السوق الأردني/ })).toBeVisible();
  errs.assertNone();
});

test("SEO lab: an exercise is solved by fixing the page, and stays solved after a reload", async ({ page }) => {
  const errs = watchErrors(page);
  await page.goto("/seo");
  await expect(page.getByText("«الرئيسية» عام ولا يقول ما في الصفحة.")).toBeVisible();
  await page.getByLabel("عنوان الصفحة (title)").fill("عطور رجالية في عمّان مع توصيل في اليوم نفسه");
  await expect(page.getByText("أصلحتها.")).toBeVisible();
  await expect(page.getByText("1 من 7 تمارين")).toBeVisible();
  await shot(page, "seo-lab");
  await page.reload();
  await expect(page.getByText("أصلحتها.")).toBeVisible();
  await page.getByRole("button", { name: "صفحتي" }).click();
  await page.getByLabel("عنوان الصفحة (title)").fill("متجري");
  await page.reload();
  await expect(page.getByRole("button", { name: "متجري" })).toBeVisible();
  errs.assertNone();
});

test("content planner: checks a post per network, keeps it on the calendar and exports it", async ({ page }) => {
  const errs = watchErrors(page);
  await page.goto("/planner");
  await page.getByRole("button", { name: "منشور", exact: true }).click();
  const dialog = page.locator("dialog[open]");
  await dialog.getByRole("checkbox", { name: "X", exact: true }).check();
  await dialog.getByLabel("النص").fill("أ".repeat(300));
  await dialog.getByLabel("الحالة").selectOption("ready");
  await expect(dialog.getByText("النص أطول من الحد بـ 20 حرفاً.")).toBeVisible();
  await expect(dialog.getByRole("button", { name: "حفظ" })).toBeDisabled();
  await dialog.getByLabel("النص").fill("عرض نهاية الأسبوع");
  await shot(page, "planner-post");
  await dialog.getByRole("button", { name: "حفظ" }).click();
  await page.reload();
  await expect(page.getByRole("button", { name: /عرض نهاية الأسبوع/ }).first()).toBeVisible();
  await shot(page, "planner");
  const [file] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "CSV" }).click()]);
  expect(file.suggestedFilename()).toBe("content-plan.csv");
  errs.assertNone();
});

test("Arabic start: one press gives a Jordan business with both accounts and opens the first lesson; earlier work stays", async ({ page }) => {
  const errs = watchErrors(page);
  await page.goto("/start");
  await page.getByRole("button", { name: "ابدأ: عيادة أسنان" }).click();
  await expect(page.getByRole("heading", { name: "جاهز: عيادة أسنان" })).toBeVisible({ timeout: 30_000 });
  await shot(page, "jordan-quick-start");
  type S = { id: string; brands: Record<string, { name: string }>; accounts: Record<string, { platform: string; balance: number; timezone?: string }> };
  const first = await readState<S>(page);
  expect(Object.values(first.accounts).map((a) => [a.platform, a.balance]).sort()).toEqual([["google", 5000], ["meta", 5000]]);
  await page.getByRole("button", { name: "ابدأ المهمة الأولى" }).click();
  await expect(page).toHaveURL(/\/google\/aw\/campaigns\/new/);
  await expect(page.getByText("بنية الحساب: حملة ثم مجموعة ثم إعلان").first()).toBeVisible();
  // Back inside the app, not a reload: the test world restarts its fixed random numbers on every load, which would repeat the id.
  await page.goBack();
  await page.getByRole("button", { name: "ابدأ: متجر عطور" }).click();
  await expect(page.getByRole("heading", { name: "جاهز: متجر عطور" })).toBeVisible({ timeout: 30_000 });
  expect((await readState<S>(page)).id).not.toBe(first.id);
  const kept = await page.evaluate((id) => new Promise<boolean>((ok) => {
    const o = indexedDB.open("keyval-store");
    o.onsuccess = () => { const r = o.result.transaction("keyval").objectStore("keyval").get(`paperbid:ws:${id}`); r.onsuccess = () => ok(!!r.result); };
  }), first.id);
  expect(kept, "the first workspace is still saved").toBe(true);
  errs.assertNone();
});

test("learning path: a wrong answer explains itself, a finished lesson is saved, planned for review and followed by the next one", async ({ page }) => {
  test.setTimeout(120_000);
  const errs = watchErrors(page);
  await page.goto("/academy");
  await page.getByRole("button", { name: "ابدأ إعلانات جوجل" }).click();
  await expect(page.getByRole("heading", { name: "من البحث إلى الطلب" })).toBeVisible();
  await page.getByRole("region", { name: "الخطوة التالية" }).getByRole("link", { name: "ابدأ" }).click();
  await expect(page).toHaveURL(/lesson\/?\?id=g1-1/);
  await page.getByRole("button", { name: /أكبر عدد يشوف الإعلان/ }).click();
  await page.getByRole("button", { name: "تحقّق" }).click();
  await expect(page.getByRole("status").getByText("ليس هذا")).toBeVisible();
  await page.getByRole("button", { name: "جرّب مرة ثانية" }).click();
  await page.getByRole("button", { name: /طلبات بتحقق ربح/ }).click();
  await page.getByRole("button", { name: "تحقّق" }).click();
  await page.getByRole("button", { name: "متابعة" }).click();
  // The place survives a reload.
  await page.reload();
  await expect(page.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "8");
  // Play the rest with the lesson's own answers.
  const steps = (JSON.parse(readFileSync(join(import.meta.dirname, "../../../apps/web/src/content/learn/lessons/google.json"), "utf8")) as Record<string, { steps: any[] }>)["g1-1"]!.steps;
  for (const s of steps.slice(1, -1)) {
    if (s.type === "choice") await page.locator(`[data-o="${s.opts.findIndex((o: [string, number]) => o[1])}"]`).click();
    if (s.type === "tap") await page.locator(`[data-t="${Object.keys(s.targets).find((k) => s.targets[k][0])}"]`).click();
    if (s.type === "pick") for (const i of s.items) if (i[2]) await page.locator(`[data-t="${i[0]}"]`).click();
    if (s.type === "order") for (const i of s.items.keys()) await page.locator(`[data-ch="${i}"]`).click();
    if (s.type === "input") await page.getByRole("textbox").fill(String(s.ans));
    await page.getByRole("button", { name: "تحقّق" }).click();
    await page.getByRole("button", { name: "متابعة" }).click();
  }
  await shot(page, "lesson-finish");
  await expect(page.getByText("التالي: كم يستطيع سعيد أن يدفع للطلب؟")).toBeVisible();
  await page.goto("/academy/review");
  await expect(page.getByText("سؤال واحد أخطأت فيه")).toBeVisible();
  await expect(page.getByText("من البحث إلى الطلب")).toBeVisible();
  await page.goto("/academy/progress");
  await expect(page.getByRole("cell", { name: "1/3" })).toBeVisible();
  errs.assertNone();
});

test("unit test: one try per question, and the score is kept", async ({ page }) => {
  const errs = watchErrors(page);
  await page.goto("/academy/test?c=google&u=3");
  await expect(page.getByRole("progressbar")).toBeVisible();
  const total = Number((await page.locator(".ms-ttl bdi").innerText()).split("/")[1]) - 1;
  for (let i = 0; i < total; i++) {
    await page.locator("[data-o]").first().click();
    await page.getByRole("button", { name: "تحقّق" }).click();
    await page.getByRole("button", { name: "متابعة" }).click();
  }
  await expect(page.getByText(/النجاح من 80%/)).toBeVisible();
  const score = /(\d+)%/.exec(await page.getByRole("heading", { level: 1 }).innerText())![1];
  await page.getByRole("button", { name: "ارجع إلى الوحدة" }).click();
  await expect(page.getByText(`أفضل نتيجة لك ${score}%`)).toBeAttached();
  errs.assertNone();
});
