import AxeBuilder from "@axe-core/playwright";
import { test, expect, type Page } from "@playwright/test";
import { PREFIX, cleanupAll, otherUserId, seedComment, seedVideoAd } from "./helpers/seed";
import { serviceClient } from "./helpers/supabase";

const service = serviceClient();

test.afterAll(cleanupAll);

async function expectNoSeriousViolations(page: Page) {
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  const serious = violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  expect(
    serious.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`),
  ).toEqual([]);
}

test.describe("axe", () => {
  test.use({ storageState: { cookies: [], origins: [] } });
  test("login", async ({ page }) => {
    await page.goto("/login");
    await page.getByRole("button", { name: "Sign in" }).waitFor();
    await expectNoSeriousViolations(page);
  });
});

test("axe: empty library", async ({ page }) => {
  const { count } = await service.from("ads").select("id", { count: "exact", head: true }).not("title", "like", `${PREFIX}%`);
  test.skip(!!count, "The real library has ads, so its empty state can't be shown.");
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "All ads" })).toBeVisible();
  await expectNoSeriousViolations(page);
});

for (const scheme of ["light", "dark"] as const) {
test(`axe (${scheme}): library, upload dialog, review page, composer and export dialog`, async ({ page }) => {
  await cleanupAll();
  // Dark is the default theme, so each run picks its theme explicitly.
  await page.addInitScript((theme) => localStorage.setItem("theme", theme), scheme);
  const { adId, versionId } = await seedVideoAd(`${PREFIX} Axe`);
  const other = await otherUserId();
  const first = await seedComment({ versionId, authorId: other, body: "Logo is cut off", timestampSec: 2 });
  await seedComment({ versionId, authorId: other, body: "Agreed", parentId: first });
  await seedComment({ versionId, authorId: other, body: "Fixed", timestampSec: 5, resolved: true });

  await page.goto("/");
  await expect(page.locator("html")).toHaveClass(scheme === "dark" ? /dark/ : /^((?!dark).)*$/);
  await expect(page.getByRole("link", { name: new RegExp(`${PREFIX} Axe`) })).toBeVisible();
  await expectNoSeriousViolations(page);

  await page.getByRole("button", { name: "Upload", exact: true }).first().click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await expectNoSeriousViolations(page);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();

  await page.goto(`/ads/${adId}`);
  await expect(page.locator("li[id^=comment-]").first()).toBeVisible();
  await expect.poll(() => page.evaluate(() => document.querySelector("video")!.readyState)).toBeGreaterThanOrEqual(1);
  await expectNoSeriousViolations(page);

  await page.keyboard.press("c");
  await expect(page.getByRole("textbox", { name: "Note" })).toBeVisible();
  await expectNoSeriousViolations(page);
  await page.keyboard.press("Escape");

  await page.getByRole("button", { name: "Export" }).click();
  await expect(page.getByRole("textbox", { name: "Export preview" })).toBeVisible();
  await expectNoSeriousViolations(page);
});
}
