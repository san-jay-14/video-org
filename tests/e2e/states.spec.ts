import { test, expect } from "@playwright/test";
import { PREFIX, cleanupAll, seedVideoAd } from "./helpers/seed";

test.afterAll(cleanupAll);

test("a video that cannot be fetched shows an error instead of a dead player", async ({ page }) => {
  const { adId } = await seedVideoAd(`${PREFIX} Offline video`);
  await page.route(/r2\.cloudflarestorage\.com/, (route) => route.abort());
  await page.goto(`/ads/${adId}`);
  await expect(page.getByRole("alert").filter({ hasText: "This video could not be loaded" })).toHaveText(
    "This video could not be loaded. Reload the page to try again.",
  );
  // The rest of the page still works.
  await expect(page.getByText("No notes yet. Press C while watching to pin one to a frame.")).toBeVisible();
});

test("a note written while offline stays on screen with Retry, and sends once back online", async ({ page, context }) => {
  const { adId } = await seedVideoAd(`${PREFIX} Offline note`);
  await page.goto(`/ads/${adId}`);
  await expect.poll(() => page.evaluate(() => document.querySelector("video")!.readyState)).toBeGreaterThanOrEqual(1);

  await page.keyboard.press("c");
  await page.getByRole("textbox", { name: "Note" }).fill("Written offline");
  await context.setOffline(true);
  await page.getByRole("textbox", { name: "Note" }).press("Enter");
  const row = page.locator("li[id^=comment-]").filter({ hasText: "Written offline" });
  await expect(row.getByRole("button", { name: "Retry" })).toBeVisible();

  await context.setOffline(false);
  await row.getByRole("button", { name: "Retry" }).click();
  await expect(row.getByRole("button", { name: "Retry" })).toBeHidden();
  await expect(row).not.toContainText("Sending");
});

test("an unknown ad shows the not found page", async ({ page }) => {
  await page.goto("/ads/00000000-0000-0000-0000-000000000000");
  await expect(page.getByText(/not found/i).first()).toBeVisible();
});
