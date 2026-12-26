// What only the public, file-only site has: Arabic landing page, pages whose address holds an id, and the CSP in the files.
import { test, expect } from "../browser/fixtures.ts";
import { shot, watchErrors } from "../browser/helpers.ts";
import { metaCampaign, ownBusiness } from "../browser/jordan-helpers.ts";

test("landing page: demo runs, start opens setup, no sideways scroll on a phone", async ({ page }) => {
  const errs = watchErrors(page);
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await shot(page, "static-landing");
  await expect(page.getByText("اليوم 4", { exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "شغّل يوماً آخر" }).click();
  await expect(page.getByText("اليوم 4", { exact: true })).toBeVisible();
  await page.setViewportSize({ width: 375, height: 800 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
  await shot(page, "static-landing-phone");
  await page.getByRole("link", { name: "ابدأ الآن" }).click();
  await expect(page).toHaveURL(/\/onboarding/);
  errs.assertNone();
});

test("a page with an id in its address opens from inside the app, on reload and from a saved link", async ({ page }) => {
  await ownBusiness(page);
  await metaCampaign(page, "Traffic");
  await page.goto("/meta/commerce");
  await page.getByRole("button", { name: "Create catalog" }).first().click();
  await page.locator("dialog[open]").getByRole("button", { name: "Create", exact: true }).click();
  await expect(page.locator("dialog[open]")).toHaveCount(0);
  let loads = 0;
  page.on("load", () => loads++);
  await page.locator("a[href*='/meta/commerce/catalogs/']").first().click();
  await expect(page).toHaveURL(/\/catalogs\/(?!_)[^/]+/);
  await expect(page.getByRole("button", { name: "Add items" }).first()).toBeVisible();
  expect(loads, "moved without a full page load").toBe(0);
  const url = page.url();
  await page.reload();
  await expect(page).toHaveURL(url);
  await expect(page.getByRole("button", { name: "Add items" }).first()).toBeVisible();
  await page.goto("/home");
  await page.goto(url);
  await expect(page.getByRole("button", { name: "Add items" }).first()).toBeVisible();
  await expect(page).toHaveURL(url);
});

test("an unknown address says so, and inline scripts that aren't the page's own don't run", async ({ page }) => {
  await page.goto("/no-such-page");
  await expect(page.getByText(/could not be found|not found/i).first()).toBeVisible();
  await page.goto("/privacy");
  const ran = await page.evaluate(() => {
    const s = document.createElement("script");
    s.textContent = "window.__injected = 1";
    document.body.append(s);
    return (window as unknown as { __injected?: number }).__injected ?? 0;
  });
  expect(ran).toBe(0);
});

test("pages opened before keep working without internet", async ({ page, context }) => {
  await ownBusiness(page);
  await page.goto("/google/aw/campaigns");
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
  // The worker starts after the first load, so load once more through it.
  await page.reload();
  await expect(page.getByRole("heading", { name: "Campaigns" }).first()).toBeVisible();
  await page.waitForLoadState("networkidle");
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Campaigns" }).first()).toBeVisible();
  await context.setOffline(false);
});
