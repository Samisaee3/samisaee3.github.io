// Jordan targeting, Arabic text, uploads, saved data and the campaign lab in the real UI. Generic test data only.
import type { Page } from "@playwright/test";
import { test, expect } from "./fixtures.ts";
import { onboard, readState, shot, watchErrors } from "./helpers.ts";

/** A neutral test picture (stripes and the word TEST) drawn in the browser, so no real asset is needed. */
async function testImage(page: Page, name: string, w: number, h: number, noisy = false) {
  const url = await page.evaluate(
    ([w, h, noisy]) => {
      const c = document.createElement("canvas");
      c.width = w as number;
      c.height = h as number;
      const x = c.getContext("2d")!;
      x.fillStyle = "#0b7285";
      x.fillRect(0, 0, c.width, c.height);
      if (noisy) for (let i = 0; i < 40000; i++) (x.fillStyle = `hsl(${(i * 47) % 360} 70% ${40 + (i % 30)}%)`), x.fillRect((i * 7919) % c.width, (i * 104729) % c.height, 9, 9);
      x.fillStyle = "#fff";
      x.font = `bold ${c.height / 5}px sans-serif`;
      x.textAlign = "center";
      x.fillText("TEST", c.width / 2, c.height / 2);
      return c.toDataURL("image/png");
    },
    [w, h, noisy] as const,
  );
  return { name, mimeType: "image/png", buffer: Buffer.from(url.split(",")[1]!, "base64") };
}

type State = {
  plans?: Record<string, { inputs: { name: string; budgets: { meta: number }; locations: string[] }; assets: Array<{ name: string; approval: string }>; launches: unknown[] }>;
  accounts: Record<string, { amountSpent: number }>;
  google: { campaigns: Record<string, { name: string }>; campaignCriteria: Record<string, { target: { kind: string; geoTargetConstantId?: number } }> };
  meta: { adSets: Record<string, { draft?: { audience?: { locations: { include: Array<{ key: string }>; exclude: Array<{ key: string }> } } } | null; audience: { locations: { include: Array<{ key: string }>; exclude: Array<{ key: string }> } } }> };
};

test("Campaign lab: edit in Arabic, upload, preview, simulate, launch, run a day, reload", async ({ page }) => {
  const errs = watchErrors(page);
  await page.goto("/campaign-lab");
  await page.getByRole("button", { name: "أنشئ خطة اختبار" }).click();
  await page.getByLabel("اسم الحملة").fill("حملة تجربة ١ - عمّان");
  // Arabic-Indic digits work in number fields.
  await page.getByLabel("ميزانية Meta مدى الحياة ($)").fill("٨٤");
  await page.getByRole("checkbox", { name: "محافظة العاصمة عمّان" }).check();
  await page.getByRole("button", { name: "حفظ المدخلات" }).click();
  await expect(page.getByText("حُفظت مدخلات الخطة")).toBeVisible();
  await expect(page.getByText("تغييرات غير محفوظة")).toHaveCount(0);
  await expect(page.getByLabel("ميزانية Meta مدى الحياة ($)")).toHaveValue("84");

  const previews = page.getByTestId("plan-previews");
  await expect(previews.locator('img[src*="not-uploaded"]').first()).toBeVisible();
  await page.getByLabel("اختر صوراً").setInputFiles([await testImage(page, "صورة اختبار.png", 1080, 1080, true)]);
  await expect(page.getByText("صورة اختبار.png")).toBeVisible();
  await expect(previews.locator('img[src^="data:image/jpeg"]').first()).toBeVisible();
  await expect(page.getByRole("checkbox", { name: "أؤكد أنه معتمد" })).not.toBeChecked();
  await expect(previews.getByText("نص تجريبي أول للإعلان. استبدله بنصك.").first()).toBeVisible();

  await page.getByRole("button", { name: "شغّل السيناريوهات" }).click();
  await expect(page.getByTestId("simulation-results").getByRole("row")).toHaveCount(7, { timeout: 60_000 });
  await page.getByRole("button", { name: "أنشئ الحملتين" }).click();
  await expect(page.getByTestId("plan-launch")).toHaveCount(1);
  for (let i = 0; i < 2; i++) {
    await page.getByRole("button", { name: "قدّم يوماً" }).click();
    await expect(page.getByRole("button", { name: "قدّم يوماً" })).toBeEnabled({ timeout: 60_000 });
  }
  await shot(page, "jordan-campaign-lab");

  const s = await readState<State>(page);
  const plan = Object.values(s.plans!)[0]!;
  expect(plan.inputs.name).toBe("حملة تجربة ١ - عمّان");
  expect(plan.inputs.budgets.meta).toBe(84);
  expect(plan.inputs.locations).toEqual(["JO-AM"]);
  expect(plan.assets.map((a) => [a.name, a.approval])).toEqual([["صورة اختبار.png", "unconfirmed"]]);
  expect(Object.values(s.accounts).some((a) => a.amountSpent > 0)).toBe(true);

  await page.reload();
  await expect(page.getByLabel("اسم الحملة")).toHaveValue("حملة تجربة ١ - عمّان");
  await expect(page.getByText("صورة اختبار.png")).toBeVisible();
  await expect(page.getByTestId("plan-launch")).toHaveCount(1);
  // The launched campaign opens in the simulated platforms with its Arabic name.
  await page.getByRole("link", { name: "Google Ads", exact: true }).last().click();
  await expect(page.getByRole("link", { name: "حملة تجربة ١ - عمّان" })).toBeVisible({ timeout: 60_000 });
  errs.assertNone();
});

test("Google wizard: Jordan preset, Arabic and English location search, 0.5 km refused and 1 km accepted, no Search language setting", async ({ page }) => {
  const errs = watchErrors(page);
  await onboard(page, "Northloop");
  await page.goto("/google/aw/campaigns/new");
  await page.getByRole("button", { name: /^Sales/ }).click();
  await page.getByRole("button", { name: /^Search [A-Z]/ }).click();
  await page.getByLabel("Campaign name").fill("بحث الأردن");
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  const w = page.locator("#google-main main").first();
  const heading = w.getByRole("heading", { level: 2 }).first();
  for (let i = 0; i < 4 && !/settings/i.test(await heading.innerText()); i++) {
    const h = await heading.innerText();
    await page.getByRole("button", { name: "Next", exact: true }).click();
    await expect(heading).not.toHaveText(h);
  }
  await expect(w.getByText(/Google removed this setting from Search campaigns/)).toBeVisible();
  await w.getByRole("radio", { name: "Jordan" }).check();
  await w.getByRole("radio", { name: "Enter another location" }).check();
  const search = w.getByLabel("Search locations");
  await search.fill("Jordan");
  await expect(w.getByRole("listitem").filter({ hasText: /^Jordan · Country/ })).toBeVisible();
  await search.fill("عمان");
  await expect(w.getByText("Amman, Amman Governorate, Jordan")).toBeVisible();
  await search.fill("الأردن");
  await w.getByRole("listitem").filter({ hasText: /^Jordan · Country/ }).getByRole("button", { name: "Target" }).click();
  await search.fill("Aqaba");
  await w.getByRole("listitem").filter({ hasText: "Aqaba Governorate, Jordan" }).first().getByRole("button", { name: "Exclude" }).click();
  await w.getByLabel("Radius center coordinates").fill("31.95, 35.91");
  await w.getByLabel("Radius", { exact: true }).fill("0.5");
  await expect(w.getByText("Enter a radius between 1 and 800 km.")).toBeVisible();
  await expect(w.locator("fieldset").getByRole("button", { name: "Target" })).toBeDisabled();
  await w.getByLabel("Radius", { exact: true }).fill("1");
  await w.locator("fieldset").getByRole("button", { name: "Target" }).click();
  await expect(w.getByText("1 km around (31.95, 35.91)")).toBeVisible();
  await shot(page, "jordan-google-locations", false);
  errs.assertNone();
});

test("Meta ad set: Jordan and Amman are found, a city can be excluded, pins and bulk add work, Arabic text is kept", async ({ page }) => {
  const errs = watchErrors(page);
  await onboard(page, "Northloop");
  await page.goto("/meta/adsmanager/manage/campaigns");
  await page.getByRole("button", { name: "Create", exact: true }).first().click();
  await page.getByRole("radio", { name: "Traffic" }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page).toHaveURL(/\/manage\/edit/);
  await page.getByRole("button", { name: /^New Traffic Ad Set/ }).click();
  const box = page.getByLabel("Search locations");
  await box.fill("Jordan");
  await page.getByRole("button", { name: /^Jordan\s*country$/i }).click();
  for (const q of ["Amman", "عمّان", "عمان"]) {
    await box.fill(q);
    await expect(page.getByRole("button", { name: /^Amman, Amman Governorate/ })).toBeVisible();
  }
  await page.getByRole("button", { name: /^Amman, Amman Governorate/ }).click();
  // Meta's city range (17-80 km); a pin goes down to 1 km.
  const amman = page.getByRole("listitem").filter({ hasText: /^Amman, Amman Governorate/ });
  await amman.getByLabel("Radius unit").selectOption("kilometer");
  await expect(amman.getByLabel("Radius", { exact: true }).locator("option").first()).toHaveText("17");
  await box.fill("إربد");
  await expect(page.getByRole("button", { name: /^Irbid Governorate/ })).toBeVisible();
  await page.getByLabel("Include or exclude").selectOption("exclude");
  await box.fill("Aqaba");
  await page.getByRole("button", { name: /^Aqaba, Aqaba Governorate/ }).click();
  await page.getByLabel("Include or exclude").selectOption("include");
  await box.fill("31.95, 35.91");
  await page.getByRole("button", { name: /^Dropped pin/ }).click();
  await page.getByRole("button", { name: "Add locations in bulk" }).click();
  await page.getByLabel("Locations, one per line").fill("Zarqa Governorate\nNotARealPlace");
  await page.getByRole("button", { name: "Add locations", exact: true }).click();
  await expect(page.getByText(/No match for this line/)).toBeVisible();
  await page.getByRole("button", { name: "Cancel" }).click();
  await shot(page, "jordan-meta-locations", false);
  // Arabic ad text goes into the preview and is still there after a reload.
  await page.getByRole("button", { name: /^New Traffic Ad(?! Set)/ }).click();
  await page.getByRole("button", { name: "Add media" }).click();
  await page.getByRole("tab", { name: /Brand assets/ }).click();
  await page.locator("dialog[open] img").first().click();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel("Primary text 1").fill("نص تجريبي بالعربية، ١٢٣");
  await page.getByLabel("Primary text 1").blur();
  await page.getByLabel("Headline 1").fill("عنوان تجريبي");
  await page.getByLabel("Headline 1").blur();
  await expect(page.getByText("نص تجريبي بالعربية، ١٢٣").first()).toBeVisible();
  await expect(page.getByText("All edits saved")).toBeVisible();
  await expect(page.getByText(/^\d+ errors?$/)).toHaveCount(0);
  await shot(page, "jordan-meta-arabic-ad", false);
  await expect(page.getByText("All edits saved")).toBeVisible();
  const s = await readState<State>(page);
  const set = Object.values(s.meta.adSets)[0]!;
  const loc = (set.draft?.audience ?? set.audience).locations;
  expect(loc.include.map((l) => l.key)).toEqual(["US", "JO", "city:jo-amman", "pin:31.95,35.91", "JO-AZ"]);
  expect(loc.exclude.map((l) => l.key)).toEqual(["city:jo-aqaba"]);
  await page.reload();
  await expect(page.getByLabel("Primary text 1")).toHaveValue("نص تجريبي بالعربية، ١٢٣", { timeout: 60_000 });
  await expect(page.getByLabel("Headline 1")).toHaveValue("عنوان تجريبي");
  errs.assertNone();
});
