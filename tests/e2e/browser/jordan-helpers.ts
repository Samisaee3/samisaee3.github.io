// Shared steps of the Jordan browser tests: own business, uploaded pictures and publishing on both platforms.
import type { Page } from "@playwright/test";
import { expect } from "./fixtures.ts";
import { setChaos } from "./helpers.ts";

/** A plain test picture ("TEST" on a color) drawn in the page. */
export async function picture(page: Page, name: string, w: number, h: number) {
  const url = await page.evaluate(([w, h]) => {
    const c = document.createElement("canvas");
    [c.width, c.height] = [w!, h!];
    const x = c.getContext("2d")!;
    x.fillStyle = "#0b7285";
    x.fillRect(0, 0, w!, h!);
    x.fillStyle = "#fff";
    x.font = `bold ${h! / 5}px sans-serif`;
    x.textAlign = "center";
    x.fillText("TEST", w! / 2, h! / 2);
    return c.toDataURL("image/png");
  }, [w, h]);
  return { name, mimeType: "image/png", buffer: Buffer.from(url.split(",")[1]!, "base64") };
}

export async function ownBusiness(page: Page) {
  await page.goto("/onboarding");
  await page.getByRole("tab", { name: "My own business" }).click();
  await expect(page.getByLabel("Market", { exact: true })).toHaveValue("2400");
  await page.getByLabel("Business name").fill("متجر تجريبي");
  await page.getByLabel("Website").fill("example.com");
  await page.getByLabel("What do you sell?").fill("سماعات لاسلكية مع توصيل لكل المحافظات");
  await page.getByLabel("Category").selectOption("other");
  await page.getByLabel("Average order or lead value").fill("٣٥");
  await page.getByLabel("Seed keywords").fill("سماعات لاسلكية، سماعات بلوتوث");
  await page.getByRole("button", { name: "Model my market" }).click();
  await page.getByRole("radio", { name: /\$10,000/ }).click();
  await page.getByRole("button", { name: "Create ad accounts" }).click();
  await expect(page.getByRole("button", { name: "Go to Home" })).toBeVisible({ timeout: 30_000 });
  await setChaos(page, "Off");
}

export async function metaCampaign(page: Page, objective: string, setup?: RegExp, onAdSet?: () => Promise<void>, onAd?: () => Promise<void>) {
  await page.goto("/meta/adsmanager/manage/campaigns");
  await page.getByRole("button", { name: "Create", exact: true }).first().click();
  await page.getByRole("radio", { name: objective }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  if (setup) {
    await page.getByRole("button", { name: setup }).click();
    await page.getByRole("button", { name: "Continue" }).click();
  }
  await expect(page).toHaveURL(/\/manage\/edit/);
  await page.getByRole("button", { name: new RegExp(`^New ${objective} Ad Set`) }).click();
  await expect(page.getByRole("listitem").filter({ hasText: /^Jordan/ })).toBeVisible();
  await onAdSet?.();
  if (objective === "Sales") await page.getByLabel("Dataset", { exact: true }).selectOption({ index: 1 });
  await page.getByRole("button", { name: new RegExp(`^New ${objective} Ad(?! Set)`) }).click();
  await page.getByRole("button", { name: "Add media" }).click();
  await page.getByRole("tab", { name: "Upload" }).click();
  await page.locator("dialog[open] input[type=file]").setInputFiles(await picture(page, `إعلان ${objective}.png`, 1080, 1080));
  await expect(page.locator("dialog[open]").getByText(`إعلان ${objective}.png`)).toBeVisible();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel("Primary text 1").fill("سماعات لاسلكية للاختبار. توصيل لكل المحافظات.");
  await page.getByLabel("Primary text 1").blur();
  await page.getByLabel("Headline 1").fill("سماعات للاختبار");
  await page.getByLabel("Headline 1").blur();
  await onAd?.();
  await expect(page.getByText("All edits saved")).toBeVisible();
  await expect(page.getByText(/^\d+ errors?$/)).toHaveCount(0);
  await page.getByRole("button", { name: "Publish", exact: true }).last().click();
  const dialog = page.locator("dialog[open]");
  await expect(dialog.getByText("Review and publish").first()).toBeVisible();
  await dialog.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(page).toHaveURL(/\/manage\/campaigns/, { timeout: 30_000 });
  await expect(page.getByRole("row", { name: new RegExp(`New ${objective} Campaign`) })).toContainText(/In review|Learning|Active/);
}

export const wizard = (page: Page) => page.locator("#google-main main").first();
export const stepHeading = (page: Page) => wizard(page).getByRole("heading", { level: 2 }).first();

export async function startGoogle(page: Page, objective: RegExp, type: string, before?: () => Promise<void>) {
  await page.goto("/google/aw/campaigns/new");
  await page.getByRole("button", { name: objective }).click();
  await page.getByRole("button", { name: new RegExp(`^${type} [A-Z]`) }).click();
  await before?.();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
}

export async function to(page: Page, until: RegExp) {
  for (let i = 0; i < 10 && !until.test(await stepHeading(page).innerText()); i++) {
    const h = await stepHeading(page).innerText();
    await page.getByRole("button", { name: "Next", exact: true }).click();
    await expect(stepHeading(page), `${h}: ${(await wizard(page).getByRole("alert").allInnerTexts()).join(" | ")}`).not.toHaveText(h, { timeout: 6000 });
  }
}

export async function spend(page: Page, amount: string) {
  const input = wizard(page).locator("input[placeholder='0.00']").first();
  await input.fill(amount);
  await input.blur();
}

export async function uploadTo(page: Page, button: string, files: Array<[string, number, number]>) {
  await wizard(page).getByRole("button", { name: button, exact: true }).first().click();
  const d = page.locator("dialog[open]");
  await d.getByRole("tab", { name: "Upload" }).click();
  for (const [i, [name, w, h]] of files.entries()) {
    await d.locator("input[type=file]").setInputFiles(await picture(page, name, w, h));
    await expect(d.getByRole("button", { name: `Save (${i + 1})` })).toBeVisible();
  }
  await d.getByRole("button", { name: /^Save/ }).click();
  await expect(d).toHaveCount(0);
}

export async function publishGoogle(page: Page) {
  await to(page, /Review/i);
  await expect(page.getByText("Your campaign is ready to publish")).toBeVisible();
  await page.getByRole("button", { name: "Publish campaign" }).click();
  await expect(page.getByText("You've published your campaign")).toBeVisible({ timeout: 30_000 });
}

export const googleRow = (page: Page, name: RegExp) => page.getByRole("row", { name });
