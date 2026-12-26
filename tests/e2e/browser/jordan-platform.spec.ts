// The full platform for a business in Jordan, with generic test data: own business without paid keys, uploaded files,
// publishing, ad review, paper spend and results in the simulated Meta Ads Manager and Google Ads.
import type { Page } from "@playwright/test";
import { test, expect } from "./fixtures.ts";
import { connectDataset, fastForward, readState, shot, watchErrors } from "./helpers.ts";
import { googleRow, metaCampaign, ownBusiness, picture, publishGoogle, spend, startGoogle, to, uploadTo, wizard } from "./jordan-helpers.ts";

type State = {
  now: string;
  accounts: Record<string, { platform: string; timezone: string; amountSpent: number }>;
  meta: { adSets: Record<string, { audience: { locations: { include: Array<{ key: string }> } } }>; images: Record<string, { name: string }>; ads: Record<string, { review?: { decision?: string } | null }> };
  google: { campaignCriteria: Record<string, { target: { kind: string; geoTargetConstantId?: number } }> };
};

test("Jordan business on the full Meta platform: upload, publish, review, spend and results", async ({ page }) => {
  const errs = watchErrors(page);
  await ownBusiness(page);
  await connectDataset(page, "موقع تجريبي", "https://example.com");
  await metaCampaign(page, "Traffic");
  await metaCampaign(page, "Awareness");
  await metaCampaign(page, "Engagement");
  await metaCampaign(page, "Sales", /^Manual sales campaign/);
  await fastForward(page, "week");
  await page.goto("/meta/adsmanager/manage/campaigns");
  for (const o of ["Traffic", "Awareness", "Engagement", "Sales"]) await expect(page.getByRole("row", { name: new RegExp(`New ${o} Campaign`) })).toContainText(/\$\d+\.\d{2}/);
  await shot(page, "jordan-platform-meta", false);
  const s = await readState<State>(page);
  const meta = Object.values(s.accounts).find((a) => a.platform === "meta")!;
  expect(meta.timezone).toBe("Asia/Amman");
  expect(meta.amountSpent).toBeGreaterThan(100);
  expect(Object.values(s.meta.adSets).every((a) => a.audience.locations.include.map((l) => l.key).join() === "JO")).toBe(true);
  errs.assertNone();
});

test("Jordan business on the full Google Ads platform: Arabic Search and Demand Gen with uploaded images", async ({ page }) => {
  const errs = watchErrors(page);
  await ownBusiness(page);
  const w = page.locator("#google-main main").first();
  const heading = w.getByRole("heading", { level: 2 }).first();
  const next = async (until: RegExp) => {
    for (let i = 0; i < 9 && !until.test(await heading.innerText()); i++) {
      const h = await heading.innerText();
      await page.getByRole("button", { name: "Next", exact: true }).click();
      await expect(heading, (await w.getByRole("alert").allInnerTexts()).join(" | ")).not.toHaveText(h);
    }
  };
  const publish = async () => {
    await expect(page.getByText("Your campaign is ready to publish")).toBeVisible();
    await page.getByRole("button", { name: "Publish campaign" }).click();
    await expect(page.getByText("You've published your campaign")).toBeVisible({ timeout: 30_000 });
  };
  // Search
  await page.goto("/google/aw/campaigns/new");
  await page.getByRole("button", { name: /^Website traffic/ }).click();
  await page.getByRole("button", { name: /^Search Reach people/ }).click();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.locator("main select").first().selectOption("CLICKS");
  await next(/settings/i);
  await expect(w.getByRole("radio", { name: "Jordan" })).toBeChecked();
  await next(/Keywords/i);
  await page.locator("main textarea").first().fill("[سماعات لاسلكية]\n\"سماعات بلوتوث\"\nسعر سماعات لاسلكية");
  await page.locator("main input[placeholder='https://www.example.com']").nth(1).fill("https://example.com/p");
  for (const [i, h] of ["سماعات لاسلكية للاختبار", "توصيل لكل المحافظات", "اطلب من الموقع"].entries()) await page.locator(`[placeholder='Headline ${i + 1}']`).fill(h);
  await page.locator("[placeholder='Description 1']").fill("وصف تجريبي أول للإعلان مع توصيل داخل الأردن.");
  await page.locator("[placeholder='Description 2']").fill("وصف تجريبي ثانٍ مختلف عن الأول.");
  await next(/Budget/i);
  await page.locator("main input[placeholder='0.00']").first().fill("15");
  await page.locator("main input[placeholder='0.00']").first().blur();
  await next(/Review/i);
  await publish();
  // Demand Gen with files from the computer
  await page.goto("/google/aw/campaigns/new");
  await page.getByRole("button", { name: /^Create a campaign without guidance/ }).click();
  await page.getByRole("button", { name: /^Demand Gen [A-Z]/ }).click();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await next(/Budget/i);
  await page.locator("main input[placeholder='0.00']").first().fill("20");
  await page.locator("main input[placeholder='0.00']").first().blur();
  await next(/^Ads$/);
  for (const [button, name] of [["Images", "صورة.png"], ["Logos", "شعار.png"]] as const) {
    await w.getByRole("button", { name: button, exact: true }).first().click();
    const d = page.locator("dialog[open]");
    await d.getByRole("tab", { name: "Upload" }).click();
    await d.locator("input[type=file]").setInputFiles(await picture(page, name, 1200, 1200));
    await expect(d.getByRole("button", { name: /^Save \(1\)/ })).toBeVisible();
    await d.getByRole("button", { name: /^Save/ }).click();
    await expect(d).toHaveCount(0);
  }
  await w.getByPlaceholder("Headline", { exact: true }).first().fill("سماعات للاختبار");
  await w.getByPlaceholder("Description", { exact: true }).first().fill("وصف تجريبي للإعلان المصوّر");
  await next(/Review/i);
  await publish();
  await fastForward(page, "week");
  await page.goto("/google/aw/campaigns");
  await expect(page.getByRole("row", { name: /Search-Website traffic-1/ })).toBeVisible();
  await expect(page.getByRole("row", { name: /Demand Gen-1/ })).toBeVisible();
  await shot(page, "jordan-platform-google", false);
  const s = await readState<State>(page);
  expect(Object.values(s.accounts).find((a) => a.platform === "google")!.amountSpent).toBeGreaterThan(20);
  expect(Object.values(s.google.campaignCriteria).filter((c) => c.target.kind === "LOCATION").every((c) => c.target.geoTargetConstantId === 2400)).toBe(true);
  errs.assertNone();
});

test("Live clock: campaigns catch up on the hours that passed while the page was closed", async ({ page }) => {
  await ownBusiness(page);
  await expect(page.getByText("Live", { exact: true })).toBeVisible();
  const before = new Date((await readState<State>(page)).now).getTime();
  // Pretend the page was closed for 26 hours: move the anchor back.
  await page.evaluate(() => {
    const k = Object.keys(localStorage).find((x) => x.startsWith("paperbid:live:"))!;
    const a = JSON.parse(localStorage.getItem(k)!);
    localStorage.setItem(k, JSON.stringify({ ...a, real: a.real - 26 * 3_600_000 }));
  });
  await page.reload();
  await expect.poll(async () => (new Date((await readState<State>(page)).now).getTime() - before) / 3_600_000, { timeout: 60_000 }).toBe(26);
});

// ---- Every other campaign type, with the same Jordan business and uploaded files ----

test("Jordan business: Google Performance Max, Display and Video publish with uploaded files and deliver", async ({ page }) => {
  const errs = watchErrors(page);
  await ownBusiness(page);
  await startGoogle(page, /^Sales Drive/, "Performance Max");
  await to(page, /Asset group/i);
  const w = wizard(page);
  for (const [i, t] of ["سماعات للاختبار", "توصيل للمحافظات", "اطلب الآن"].entries()) await w.getByPlaceholder("Headline", { exact: true }).nth(i).fill(t);
  await w.getByPlaceholder("Long headline", { exact: true }).first().fill("سماعات لاسلكية للاختبار مع توصيل لكل المحافظات");
  for (const [i, t] of ["وصف تجريبي قصير للإعلان", "وصف تجريبي ثانٍ مختلف مع توصيل داخل الأردن"].entries()) await w.getByPlaceholder("Description", { exact: true }).nth(i).fill(t);
  await uploadTo(page, "Images", [["أفقية.png", 1200, 628], ["مربعة.png", 1200, 1200]]);
  await uploadTo(page, "Logos", [["شعار.png", 1200, 1200]]);
  await to(page, /Budget/i);
  await spend(page, "20");
  await publishGoogle(page);

  await startGoogle(page, /^Create a campaign without guidance/, "Display");
  await to(page, /Budget/i);
  await spend(page, "15");
  await to(page, /^Ads$/);
  await uploadTo(page, "Images", [["أفقية.png", 1200, 628], ["مربعة.png", 1200, 1200]]);
  await uploadTo(page, "Logos", [["شعار.png", 1200, 1200]]);
  await w.getByPlaceholder("Headline", { exact: true }).first().fill("سماعات للاختبار");
  await w.getByLabel("Long headline").fill("سماعات لاسلكية للاختبار مع توصيل لكل المحافظات");
  await w.getByPlaceholder("Description", { exact: true }).first().fill("وصف تجريبي للإعلان المصوّر");
  await publishGoogle(page);

  await startGoogle(page, /^Create a campaign without guidance/, "Video");
  await w.getByLabel("Target CPM").fill("2");
  await to(page, /Budget/i);
  await spend(page, "15");
  await to(page, /^Ads$/);
  await w.getByRole("radio", { name: /^Skippable in-stream ad/ }).check();
  await w.getByRole("button", { name: "Videos", exact: true }).click();
  await page.locator("dialog[open]").getByRole("button", { name: /30s/ }).first().click();
  await expect(page.locator("dialog[open]")).toHaveCount(0);
  await publishGoogle(page);

  await fastForward(page, "week");
  await page.goto("/google/aw/campaigns");
  for (const n of [/Performance Max-Sales-1/, /Display-1/, /Video-1/]) {
    await expect(googleRow(page, n)).toBeVisible();
    await expect(googleRow(page, n)).not.toContainText("Not eligible");
  }
  await shot(page, "jordan-platform-google-more", false);
  const s = await readState<{ stats: Array<{ entity?: { campaignId?: string } }>; google: { campaigns: Record<string, { name: string }> }; accounts: State["accounts"] }>(page);
  expect(Object.values(s.accounts).find((a) => a.platform === "google")!.amountSpent).toBeGreaterThan(100);
  errs.assertNone();
});

test("Jordan business: Meta leads with an instant form, Advantage+ sales and WhatsApp messages publish and deliver", async ({ page }) => {
  const errs = watchErrors(page);
  await ownBusiness(page);
  await connectDataset(page, "موقع تجريبي", "https://example.com");
  await page.goto("/meta/instant_forms");
  await page.getByRole("button", { name: "Create form" }).first().click();
  await page.locator("dialog[open]").getByLabel("Form name").fill("طلب عرض سعر");
  await page.locator("dialog[open]").getByRole("button", { name: "Next" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "طلب عرض سعر" })).toBeVisible();
  await page.getByLabel("Link URL").fill("https://example.com/privacy");
  await page.getByLabel("Link URL").blur();
  await page.getByRole("button", { name: "Publish" }).first().click();
  await page.goto("/meta/instant_forms");
  await expect(page.getByRole("row", { name: /طلب عرض سعر/ })).toContainText(/Published|Active/);
  await metaCampaign(page, "Leads", /^Manual leads campaign/, async () => {
    await page.getByRole("radio", { name: /^Instant forms/ }).first().check();
  }, async () => {
    await page.getByLabel("Instant form").selectOption({ label: "طلب عرض سعر" });
  });
  await metaCampaign(page, "Sales", /^Advantage\+ sales campaign/);
  await metaCampaign(page, "Engagement", undefined, async () => {
    await page.getByRole("radio", { name: /^Message destinations/ }).first().check();
    await page.getByRole("checkbox", { name: /WhatsApp/ }).click();
    await page.getByLabel("WhatsApp Business number", { exact: true }).last().fill("+962 7 9000 0000");
    await page.getByRole("button", { name: "Connect", exact: true }).click();
    await expect(page.getByRole("checkbox", { name: /WhatsApp/ })).toBeChecked();
  }, async () => {
    await page.getByRole("radio", { name: "WhatsApp", exact: true }).check();
  });
  await fastForward(page, "week");
  await page.goto("/meta/adsmanager/manage/campaigns");
  for (const o of ["Leads", "Sales", "Engagement"]) await expect(page.getByRole("row", { name: new RegExp(`New ${o} Campaign`) })).toContainText(/\$\d+\.\d{2}/);
  await shot(page, "jordan-platform-meta-more", false);
  errs.assertNone();
});

test("Jordan business: products from a file priced in dinars, linked to Google Ads, run in a Shopping campaign", async ({ page }) => {
  const errs = watchErrors(page);
  await ownBusiness(page);
  await page.goto("/google/merchant");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/google\/merchant\/overview/);
  const fixes = page.getByRole("button", { name: "Fix" });
  while (await fixes.count()) {
    const n = await fixes.count();
    await fixes.first().click();
    await expect(fixes).toHaveCount(n - 1);
  }
  await page.goto("/google/merchant/settings/data-sources");
  await page.getByRole("button", { name: /Add product source/ }).first().click();
  const d = page.locator("dialog[open]");
  const csv = ["id,title,description,link,image_link,availability,price,brand,condition,identifier_exists,shipping", ...[1, 2, 3].map((i) => `T-${i},سماعات اختبار ${i},سماعات لاسلكية للاختبار فقط مع علبة شحن,https://example.com/p/${i},https://example.com/i/${i}.jpg,in_stock,${15 + i}.500 JOD,متجر تجريبي,new,no,JO:::2.000 JOD`)].join("\n");
  await d.getByRole("radio", { name: /file/i }).first().check();
  await d.locator("input[type=file]").setInputFiles({ name: "منتجات.csv", mimeType: "text/csv", buffer: Buffer.from(csv) });
  await expect(d.getByText(/3 valid products · 0 errors/)).toBeVisible();
  await d.getByRole("button", { name: "Continue" }).click();
  await expect(d).toHaveCount(0);
  await page.goto("/google/merchant/settings/apps-services");
  await page.getByRole("button", { name: "Link account" }).click();
  await page.goto("/google/aw/linkedaccounts");
  await page.getByRole("button", { name: "Approve" }).click();
  await expect(page.getByRole("button", { name: "Approve" })).toHaveCount(0);
  await startGoogle(page, /^Create a campaign without guidance/, "Shopping", async () => {
    await page.getByLabel("Merchant Center account").selectOption({ index: 1 });
    await expect(page.getByLabel("Feed label").locator("option")).toHaveText(["All products", "JO"]);
  });
  await to(page, /Budget/i);
  await spend(page, "15");
  await publishGoogle(page);
  await fastForward(page, "week");
  await fastForward(page, "week");
  await page.goto("/google/aw/campaigns");
  await shot(page, "jordan-platform-shopping", false);
  const s = await readState<State & { google: { merchant: { products: Record<string, { price: number; feedLabel: string; contentLanguage: string }> } } }>(page);
  const products = Object.values(s.google.merchant.products);
  expect(products.map((p) => [p.price, p.feedLabel, p.contentLanguage])).toEqual([[23.27, "JO", "ar"], [24.68, "JO", "ar"], [26.09, "JO", "ar"]]);
  expect(Object.values(s.accounts).find((a) => a.platform === "google")!.amountSpent).toBeGreaterThan(1);
  errs.assertNone();
});
