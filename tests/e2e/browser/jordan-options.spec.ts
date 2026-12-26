// Options added on top of the first Jordan flows: purchases through messaging, crops per placement, uploaded video,
// carousel, device and carrier targeting, and app campaigns. Generic test data and paper money only.
import type { Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { test, expect } from "./fixtures.ts";
import { fastForward, readState, shot, watchErrors } from "./helpers.ts";
import { googleRow, metaCampaign, ownBusiness, picture, publishGoogle, spend, startGoogle, to, uploadTo, wizard } from "./jordan-helpers.ts";

const lastDialog = (page: Page) => page.locator("dialog[open]").last();

async function connectWhatsApp(page: Page) {
  await page.getByRole("checkbox", { name: /WhatsApp/ }).click();
  await page.getByLabel("WhatsApp Business number", { exact: true }).last().fill("+962 7 9000 0000");
  await page.getByRole("button", { name: "Connect", exact: true }).click();
  await expect(page.getByRole("checkbox", { name: /WhatsApp/ })).toBeChecked();
}

test("Meta: WhatsApp ad optimized for purchases in the chat, with an image cropped for Stories", async ({ page }) => {
  const errs = watchErrors(page);
  await ownBusiness(page);
  await metaCampaign(page, "Engagement", undefined, async () => {
    await page.getByRole("radio", { name: /^Message destinations/ }).first().check();
    await connectWhatsApp(page);
    await page.getByLabel("Performance goal").selectOption({ label: "Maximize number of purchases through messaging" });
  }, async () => {
    await page.getByRole("radio", { name: "WhatsApp", exact: true }).check();
    await page.getByRole("button", { name: "Crop", exact: true }).first().click();
    const d = lastDialog(page);
    await d.getByRole("tab", { name: "9:16" }).click();
    await d.getByLabel("Zoom").fill("1.5");
    await d.getByLabel("Left to right").fill("0");
    await shot(page, "jordan-crop-dialog", false);
    await d.getByRole("button", { name: "Save crops" }).click();
    await expect(page.locator("dialog[open]")).toHaveCount(0);
  });
  const crop = await readState<{ meta: { ads: Record<string, { creative: { media: Array<{ crops?: Record<string, { x: number; w: number; h: number }> }> } }> } }>(page);
  const box = Object.values(crop.meta.ads)[0]!.creative.media[0]!.crops!["9:16"]!;
  expect(box.x).toBe(0);
  expect(box.w / box.h).toBeCloseTo(9 / 16, 2);
  await fastForward(page, "week");
  await page.goto("/meta/adsmanager/manage/campaigns");
  await expect(page.getByRole("row", { name: /New Engagement Campaign/ })).toContainText(/Purchases through messaging/i);
  await shot(page, "jordan-whatsapp-purchases", false);
  errs.assertNone();
});

test("Meta: uploaded video ad and carousel publish for a business in Jordan", async ({ page }) => {
  const errs = watchErrors(page);
  await ownBusiness(page);
  await metaCampaign(page, "Traffic", undefined, undefined, async () => {
    await page.getByRole("button", { name: "Replace", exact: true }).first().click();
    const d = lastDialog(page);
    await d.getByRole("tab", { name: "Upload" }).click();
    await d.locator("input[type=file]").setInputFiles({ name: "فيديو.webm", mimeType: "video/webm", buffer: readFileSync(new URL("../media/test-video.webm", import.meta.url)) });
    await expect(d.getByText("فيديو.webm")).toBeVisible();
    await d.getByRole("button", { name: "Continue" }).click();
    await expect(page.locator("dialog[open]")).toHaveCount(0);
    // Like the real one, a new video is processed before it can run.
    await expect(page.getByText(/Ready within 1 simulated hour/)).toBeVisible();
    await fastForward(page, "hour");
    await expect(page.getByText(/Ready within 1 simulated hour/)).toHaveCount(0);
  });
  await metaCampaign(page, "Awareness", undefined, undefined, async () => {
    await page.getByRole("radio", { name: /^Carousel/ }).check();
    for (const i of [1, 2]) {
      const card = page.getByRole("listitem").filter({ hasText: `Card ${i}` }).first();
      if (!(await card.count())) await page.getByRole("button", { name: "Add card" }).click();
      const add = card.getByRole("button", { name: "Add media" });
      if (await add.count()) {
        await add.click();
        const d = lastDialog(page);
        await d.getByRole("tab", { name: "Upload" }).click();
        await d.locator("input[type=file]").setInputFiles(await picture(page, `بطاقة ${i}.png`, 1080, 1080));
        await expect(d.getByText(`بطاقة ${i}.png`)).toBeVisible();
        await d.getByRole("button", { name: "Continue" }).click();
      }
      await card.getByLabel("Headline").fill(`بطاقة تجريبية ${i}`);
      await card.getByLabel("Headline").blur();
    }
  });
  await fastForward(page, "week");
  await page.goto("/meta/adsmanager/manage/campaigns");
  for (const o of ["Traffic", "Awareness"]) await expect(page.getByRole("row", { name: new RegExp(`New ${o} Campaign`) })).toContainText(/\$\d+\.\d{2}/);
  const s = await readState<{ meta: { ads: Record<string, { creative: { format: string } }>; videos: Record<string, { width: number; durationSec: number }> } }>(page);
  expect(Object.values(s.meta.ads).map((a) => a.creative.format).sort()).toEqual(["CAROUSEL", "SINGLE_VIDEO"]);
  expect(Object.values(s.meta.videos).some((v) => v.width === 720 && Math.round(v.durationSec) === 6)).toBe(true);
  errs.assertNone();
});

test("Google: Display limited to Android phones on Zain, then edited in campaign settings", async ({ page }) => {
  const errs = watchErrors(page);
  await ownBusiness(page);
  const w = wizard(page);
  await startGoogle(page, /^Create a campaign without guidance/, "Display");
  await to(page, /settings/i);
  await w.getByRole("button", { name: /^Devices/ }).click();
  await w.getByRole("radio", { name: "Set specific targeting for devices" }).check();
  for (const o of ["Android", "Samsung", "Zain (Jordan)"]) await w.getByRole("checkbox", { name: o, exact: true }).check();
  await w.getByRole("checkbox", { name: "Tablets", exact: true }).uncheck();
  await shot(page, "jordan-google-devices", false);
  await to(page, /Budget/i);
  await spend(page, "15");
  await to(page, /^Ads$/);
  await uploadTo(page, "Images", [["أفقية.png", 1200, 628], ["مربعة.png", 1200, 1200]]);
  await uploadTo(page, "Logos", [["شعار.png", 1200, 1200]]);
  await w.getByPlaceholder("Headline", { exact: true }).first().fill("سماعات للاختبار");
  await w.getByLabel("Long headline").fill("سماعات لاسلكية للاختبار مع توصيل لكل المحافظات");
  await w.getByPlaceholder("Description", { exact: true }).first().fill("وصف تجريبي للإعلان المصوّر");
  await publishGoogle(page);
  type S = { google: { campaigns: Record<string, { deviceTargeting: unknown }> } };
  const targeting = async () => Object.values((await readState<S>(page)).google.campaigns)[0]!.deviceTargeting;
  expect(await targeting()).toEqual({ devices: ["MOBILE"], operatingSystems: ["ANDROID"], brands: ["SAMSUNG"], networks: ["JO_ZAIN"] });
  await fastForward(page, "week");
  await page.goto("/google/aw/campaigns");
  await expect(googleRow(page, /Display-1/)).toContainText(/\$\d+\.\d{2}/);
  const id = Object.keys((await readState<S>(page)).google.campaigns)[0]!;
  await page.goto(`/google/aw/settings?campaignId=${id}`);
  await page.getByRole("button", { name: /^Devices.*Zain/ }).click();
  await page.getByRole("checkbox", { name: "Wi-Fi traffic" }).check();
  await page.getByRole("button", { name: "Save", exact: true }).last().click();
  await expect.poll(targeting).toEqual({ devices: ["MOBILE"], operatingSystems: ["ANDROID"], brands: ["SAMSUNG"], networks: ["JO_ZAIN", "WIFI"] });
  errs.assertNone();
});

test("App campaigns on both platforms for a business with an Arabic name", async ({ page }) => {
  const errs = watchErrors(page);
  await ownBusiness(page);
  await page.goto("/google/aw/campaigns/new");
  await page.getByRole("button", { name: /^App promotion/ }).click();
  await page.getByRole("button", { name: /^App Drive app installs/ }).click();
  await page.getByPlaceholder("Enter the app name, package name or publisher").fill("com.example.testapp");
  await page.getByRole("button", { name: /com\.example\.testapp/ }).click();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await to(page, /Budget/i);
  await wizard(page).getByLabel("Target cost per install").fill("2");
  await spend(page, "40");
  await to(page, /Ad group/i);
  await wizard(page).getByPlaceholder("Headline", { exact: true }).first().fill("تطبيق للاختبار");
  await wizard(page).getByPlaceholder("Description", { exact: true }).first().fill("وصف تجريبي للتطبيق");
  await publishGoogle(page);
  await page.goto("/meta/business_settings/apps");
  await page.getByRole("button", { name: "Add" }).click();
  await lastDialog(page).getByLabel("App name").fill("تطبيق تجريبي");
  await lastDialog(page).getByRole("button", { name: "Add app" }).click();
  await expect(page.locator("dialog[open]")).toHaveCount(0);
  await metaCampaign(page, "App promotion", /^Manual app promotion campaign/);
  await fastForward(page, "week");
  await page.goto("/meta/adsmanager/manage/campaigns");
  await expect(page.getByRole("row", { name: /New App promotion Campaign/ })).toContainText(/\$\d+\.\d{2}/);
  const s = await readState<{ accounts: Record<string, { platform: string; amountSpent: number }> }>(page);
  expect(Object.values(s.accounts).find((a) => a.platform === "google")!.amountSpent).toBeGreaterThan(20);
  errs.assertNone();
});

test("Google: an automated rule raises a budget on schedule, shows its runs and is undone", async ({ page }) => {
  const errs = watchErrors(page);
  await ownBusiness(page);
  const w = wizard(page);
  await startGoogle(page, /^Create a campaign without guidance/, "Video");
  await w.getByLabel("Target CPM").fill("2");
  await to(page, /Budget/i);
  await spend(page, "10");
  await to(page, /^Ads$/);
  await w.getByRole("radio", { name: /^Skippable in-stream ad/ }).check();
  await w.getByRole("button", { name: "Videos", exact: true }).click();
  await lastDialog(page).getByRole("button", { name: /30s/ }).first().click();
  await publishGoogle(page);
  await page.goto("/google/aw/rules");
  await page.getByRole("button", { name: "Create rule" }).click();
  const d = lastDialog(page);
  await d.getByLabel("Type of rule").selectOption({ label: "Change budgets" });
  await d.getByRole("button", { name: "Save rule" }).click();
  await expect(d.getByText("Enter a number above 0")).toBeVisible();
  await d.getByLabel("Rule name").fill("زيادة الميزانية");
  await d.getByLabel("Amount", { exact: true }).fill("20");
  await d.getByLabel("Upper limit").fill("13");
  await d.getByLabel("Time").selectOption({ label: "6:00 AM" });
  await d.getByRole("button", { name: "Preview" }).click();
  await expect(d.getByRole("region", { name: "Preview" })).toContainText("$10.00/day → $12.00/day");
  await shot(page, "jordan-google-rule", false);
  await d.getByRole("button", { name: "Save rule" }).click();
  await expect(page.locator("dialog[open]")).toHaveCount(0);
  await fastForward(page, "day");
  await fastForward(page, "day");
  type S = { google: { budgets: Record<string, { amount: number }> } };
  const amounts = async () => Object.values((await readState<S>(page)).google.budgets).map((b) => b.amount);
  await expect.poll(amounts).toEqual([13]);
  await page.getByRole("button", { name: /1 changed$/ }).click();
  await expect(lastDialog(page)).toContainText("$12.00/day → $13.00/day");
  await shot(page, "jordan-google-rule-runs", false);
  await lastDialog(page).getByRole("button", { name: "Undo latest run" }).click();
  await expect.poll(amounts).toEqual([12]);
  await page.goto("/google/aw/changehistory");
  await expect(page.getByText("Automated rule").first()).toBeVisible();
  errs.assertNone();
});
