// Jordan business: Google bid simulator and a custom experiment on a Manual CPC Search campaign, then Meta catalog ads from
// the business's own products and an A/B test. Generic test data only.
import { test, expect } from "./fixtures.ts";
import { connectDataset, fastForward, readState, shot, watchErrors } from "./helpers.ts";
import { metaCampaign, ownBusiness, picture, publishGoogle, spend, startGoogle, to, wizard } from "./jordan-helpers.ts";

type State = {
  google: { adGroups: Record<string, { cpcBid: number | null }>; experiments: Record<string, { status: string; trialCampaignId: string | null }>; campaigns: Record<string, { name: string }> };
  meta: { products: Record<string, { title: string; imageSrc?: string; currency?: string }>; ads: Record<string, { id: string; name: string }>; adSets: Record<string, { id: string; name: string }>; experiments: Record<string, { status: string }> };
};

test("Google: bid simulator on a Manual CPC campaign, then a custom experiment that delivers", async ({ page }) => {
  test.setTimeout(180_000);
  const errs = watchErrors(page);
  await ownBusiness(page);
  await startGoogle(page, /^Website traffic/, "Search");
  await page.getByRole("button", { name: /select a bid strategy directly/i }).click();
  await to(page, /Keywords/i);
  const w = wizard(page);
  await w.locator("textarea").first().fill("[سماعات لاسلكية]\n\"سماعات بلوتوث\"\nسعر سماعات لاسلكية");
  await w.locator("input[placeholder='https://www.example.com']").nth(1).fill("https://example.com/p");
  for (const [i, h] of ["سماعات لاسلكية للاختبار", "توصيل لكل المحافظات", "اطلب من الموقع"].entries()) await w.locator(`[placeholder='Headline ${i + 1}']`).fill(h);
  await w.locator("[placeholder='Description 1']").fill("وصف تجريبي أول للإعلان مع توصيل داخل الأردن.");
  await w.locator("[placeholder='Description 2']").fill("وصف تجريبي ثانٍ مختلف عن الأول.");
  await w.getByLabel("Default bid").fill("0.40");
  await shot(page, "jordan-manual-bids");
  await to(page, /Budget/i);
  await spend(page, "300");
  await publishGoogle(page);

  // Channel prioritization: Display Low with 5% of the daily budget, saved and still there after a reload.
  const campaignId = Object.keys((await readState<State>(page)).google.campaigns)[0]!;
  await page.goto(`/google/aw/settings?campaignId=${campaignId}`);
  await page.getByRole("button", { name: /^Channel Prioritization/ }).click();
  await page.getByLabel("Use campaign-level settings").check();
  await page.getByLabel("Google Display Network priority").selectOption("LOW");
  await page.getByLabel(/Google Display Network: daily budget allocation/).fill("5");
  await shot(page, "channel-prioritization");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("Changes saved")).toBeVisible();
  await page.reload();
  await expect(page.getByRole("button", { name: /^Channel Prioritization.*Display Network: Low/ })).toBeVisible();

  // Right after publishing there is nothing to learn from.
  await page.goto("/google/aw/adgroups");
  const open = page.getByRole("button", { name: /^Bid simulator/ }).first();
  await open.click();
  const d = page.locator("dialog[open]");
  await expect(d.getByText("No simulation available.")).toBeVisible();
  await d.getByRole("button", { name: "Close", exact: true }).last().click();
  await fastForward(page, "week");
  await fastForward(page, "week");
  await open.click();
  await expect(d.getByRole("row", { name: /\(current\)/ })).toBeVisible();
  await shot(page, "jordan-bid-simulator", false);
  const last = d.getByRole("radio").last();
  await last.check();
  const bid = Number(/\$([\d.]+)/.exec(await d.getByRole("row").last().innerText())![1]);
  await d.getByRole("button", { name: "Apply", exact: true }).click();
  await expect(d).toHaveCount(0);
  await expect.poll(async () => Object.values((await readState<State>(page)).google.adGroups)[0]!.cpcBid).toBe(bid);
  await page.goto("/google/aw/keywords");
  await expect(page.getByRole("button", { name: /^Bid simulator/ })).toHaveCount(3);

  // The same from the Campaigns page, for every bid at once.
  await page.goto("/google/aw/campaigns");
  await page.getByRole("button", { name: /^Campaign bid simulator/ }).click();
  await expect(d.getByRole("row", { name: /No change/ })).toBeVisible();
  await d.getByRole("radio").first().check();
  await d.getByRole("button", { name: "Apply", exact: true }).click();
  await expect(d).toHaveCount(0);
  await expect.poll(async () => Object.values((await readState<State>(page)).google.adGroups)[0]!.cpcBid).toBeCloseTo(bid / 2, 2);

  await page.goto("/google/aw/experiments/new");
  await page.getByRole("button", { name: /^Custom experiment Test bidding, keywords/ }).click();
  await page.getByLabel("Experiment name").fill("تجربة عرض السعر");
  await page.getByLabel("Base campaign").selectOption({ index: 1 });
  await page.getByRole("button", { name: "Goal", exact: true }).click();
  await page.getByRole("button", { name: "Save and edit trial" }).click();
  await expect(page).toHaveURL(/\/google\/aw\/settings/);
  await page.goto("/google/aw/experiments");
  await expect(page.getByText("Scheduled", { exact: true })).toBeVisible();
  await fastForward(page, "week");
  await fastForward(page, "week");
  await expect(page.getByRole("table")).toContainText(/Conversions00—Not enough data.*Clicks\d/);
  await shot(page, "jordan-google-experiment");
  const s = await readState<State>(page);
  const x = Object.values(s.google.experiments)[0]!;
  expect(x.status).toBe("ENABLED");
  // Both halves of the traffic delivered.
  const clicks = await page.getByRole("row", { name: /^Clicks/ }).getByRole("cell").allInnerTexts();
  expect(Number(clicks[1]), "original").toBeGreaterThan(5);
  expect(Number(clicks[2]), "trial").toBeGreaterThan(5);
  await page.goto("/google/aw/adgroups");
  await open.click();
  await expect(d.getByText(/experiment/)).toBeVisible();
  errs.assertNone();
});

test("Google: budget ideas for a limited campaign, an Arabic ad variation and an AI Max experiment", async ({ page }) => {
  test.setTimeout(150_000);
  const errs = watchErrors(page);
  await ownBusiness(page);
  const d = page.locator("dialog[open]");
  await startGoogle(page, /^Website traffic/, "Search");
  await to(page, /AI Max/i);
  await page.getByText("Optimize campaign with AI Max", { exact: true }).click();
  await expect(page.getByRole("switch", { name: /Optimize campaign with AI Max/ })).not.toBeChecked();
  await to(page, /Keywords/i);
  const w = wizard(page);
  await w.locator("textarea").first().fill("سماعات لاسلكية\nسماعات بلوتوث\nسعر سماعات");
  await w.locator("input[placeholder='https://www.example.com']").nth(1).fill("https://example.com/p");
  for (const [i, h] of ["سماعات لاسلكية للاختبار", "توصيل لكل المحافظات", "اطلب من الموقع"].entries()) await w.locator(`[placeholder='Headline ${i + 1}']`).fill(h);
  await w.locator("[placeholder='Description 1']").fill("وصف تجريبي أول للإعلان مع توصيل داخل الأردن.");
  await w.locator("[placeholder='Description 2']").fill("وصف تجريبي ثانٍ مختلف عن الأول.");
  await to(page, /Budget/i);
  await spend(page, "1");
  await publishGoogle(page);
  await fastForward(page, "week");
  await fastForward(page, "week");
  await page.goto("/google/aw/campaigns");
  await page.getByRole("button", { name: /^Budget ideas/ }).click();
  await expect(d.getByRole("row", { name: /\(current\)/ })).toContainText("$1.00");
  await d.getByRole("radio").last().check();
  await shot(page, "jordan-budget-ideas", false);
  await d.getByRole("button", { name: "Apply", exact: true }).click();
  await expect(d).toHaveCount(0);
  await expect(page.getByRole("button", { name: /\$3\.00\/day/ })).toBeVisible();

  const create = async (kind: RegExp, name: string) => {
    await page.goto("/google/aw/experiments/new");
    await page.getByRole("button", { name: kind }).click();
    await page.getByLabel("Experiment name").fill(name);
    await page.getByLabel("Base campaign").selectOption({ index: 1 });
  };
  await create(/^Ad variation/, "تغيير العنوان");
  await page.getByLabel("Find").fill("للاختبار");
  await page.getByLabel("Replace with").fill("الأصلية");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page).toHaveURL(/\/experiments$|\/experiments\?/);
  await fastForward(page, "week");
  await expect(page.getByText("Running", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Remove", exact: true }).click();
  await create(/^AI Max/, "تجربة AI Max");
  await page.getByRole("button", { name: "Save and edit trial" }).click();
  await expect(page).toHaveURL(/\/google\/aw\/settings/);
  await fastForward(page, "week");
  await page.goto("/google/aw/experiments");
  await expect(page.getByText("Running", { exact: true })).toBeVisible();
  await shot(page, "jordan-ai-max");
  errs.assertNone();
});

test("Meta: catalog ads from the business's own products, then an A/B test", async ({ page }) => {
  test.setTimeout(420_000);
  const errs = watchErrors(page);
  await ownBusiness(page);
  await connectDataset(page, "موقع تجريبي", "https://example.com");
  await page.goto("/meta/commerce");
  await page.getByRole("button", { name: "Create catalog" }).first().click();
  await page.locator("dialog[open]").getByRole("button", { name: "Create", exact: true }).click();
  await expect(page.locator("dialog[open]")).toHaveCount(0);
  await page.locator("a[href*='/meta/commerce/catalogs/']").first().click();
  await expect(page).toHaveURL(/\/meta\/commerce\/catalogs\/[^/]+/);
  const base = new URL(page.url()).pathname.split("/").slice(0, 5).join("/");
  await page.goto(`${base}/items`);
  await page.getByRole("button", { name: "Add items" }).first().click();
  const dialog = page.locator("dialog[open]");
  // The business's own products, from a file saved in Excel, with their pictures.
  const row = (id: string, title: string, price: string) => `${id},${title},وصف تجريبي للمنتج,in stock,new,${price},https://example.com/p/${id},${id}.png,متجر تجريبي`;
  const csv = ["id,title,description,availability,condition,price,link,image_link,brand", row("1001", "سماعة لاسلكية", "25.000 JOD"), row("1002", "سماعة رياضية", "18.500 JOD"), row("1003", "علبة شحن", "بدون سعر")].join("\r\n");
  await dialog.locator("input[type=file]").setInputFiles([{ name: "منتجات.csv", mimeType: "text/csv", buffer: Buffer.from(csv) }, await picture(page, "1001.png", 1200, 1200), await picture(page, "1002.png", 1200, 1200)]);
  await expect(dialog.getByText(/2 items ready, 1 with a problem/)).toBeVisible();
  await expect(dialog.getByText(/Row 4: Price/)).toBeVisible();
  await shot(page, "jordan-catalog-file", false);
  await dialog.getByRole("button", { name: "Add 2 items" }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole("row", { name: /سماعة لاسلكية/ })).toContainText("$35.26");
  await shot(page, "jordan-catalog-items");
  await page.goto(`${base}/sets`);
  await page.getByRole("button", { name: "Create set" }).first().click();
  await dialog.getByLabel("Set name").fill("كل المنتجات");
  await dialog.getByRole("button", { name: "Create", exact: true }).click();
  await expect(dialog).toHaveCount(0);

  await page.goto("/meta/adsmanager/manage/campaigns");
  await page.getByRole("button", { name: "Create", exact: true }).first().click();
  await page.getByRole("radio", { name: "Sales" }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: /^Manual sales campaign/ }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("switch", { name: "Catalog" }).click();
  await page.getByRole("button", { name: /^New Sales Ad Set/ }).click();
  await page.getByLabel("Dataset", { exact: true }).selectOption({ index: 1 });
  await page.getByLabel("Product set", { exact: true }).selectOption({ label: "كل المنتجات" });
  await page.getByRole("button", { name: /^New Sales Ad Draft/ }).click();
  await page.getByRole("radio", { name: /^Advantage\+ catalog ads/ }).check();
  await page.getByLabel("Primary text 1").fill("سماعات للاختبار مع توصيل لكل المحافظات.");
  await page.getByLabel("Primary text 1").blur();
  await page.getByLabel("Headline 1").fill("تسوّق الآن");
  await page.getByLabel("Headline 1").blur();
  await expect(page.getByText("All edits saved")).toBeVisible();
  await shot(page, "jordan-catalog-ad", false);
  await expect(page.getByText(/^\d+ errors?$/)).toHaveCount(0);
  await page.getByRole("button", { name: "Publish", exact: true }).last().click();
  await dialog.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(page).toHaveURL(/\/manage\/campaigns/, { timeout: 30_000 });

  await metaCampaign(page, "Traffic");
  await metaCampaign(page, "Awareness");
  await fastForward(page, "day");
  await page.goto("/meta/experiments/new");
  await page.getByLabel("Compare", { exact: true }).selectOption({ index: 0 });
  await page.getByRole("checkbox", { name: /Traffic/ }).first().check();
  await page.getByRole("checkbox", { name: /Awareness/ }).first().check();
  await expect(page.getByText(/no winner will be declared/)).toBeVisible();
  await page.getByLabel("Key metric").selectOption("cost_per_link_click");
  await expect(page.getByText(/no winner will be declared/)).toHaveCount(0);
  await shot(page, "jordan-meta-test-new");
  await page.getByRole("button", { name: /^(Publish|Create|Publish test|Create test)$/ }).last().click();
  await expect(page).toHaveURL(/\/meta\/experiments\/(?!new)/);
  await fastForward(page, "week");
  await shot(page, "jordan-meta-test");
  await page.goto("/meta/adsmanager/manage/campaigns");
  await expect(page.getByRole("row", { name: /New Sales Campaign/ })).toContainText(/\$\d+\.\d{2}/);
  await shot(page, "jordan-catalog-results", false);
  const s = await readState<State>(page);
  expect(Object.values(s.meta.products).length).toBe(2);
  expect(Object.keys(s.meta.experiments)).toHaveLength(1);
  errs.assertNone();
});
