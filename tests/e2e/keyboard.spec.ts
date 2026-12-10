import { test, expect, type Page } from "@playwright/test";
import { PREFIX, cleanupAll, otherUserId, seedComment, seedVideoAd } from "./helpers/seed";

test.afterAll(cleanupAll);

/** Presses Tab until the wanted names have all had focus; every stop must show a focus outline. */
async function tabThrough(page: Page, wanted: string[], max = 60) {
  const seen = new Set<string>();
  for (let i = 0; i < max && wanted.some((name) => !seen.has(name)); i++) {
    await page.keyboard.press("Tab");
    const stop = await page.evaluate(() => {
      const el = document.activeElement as HTMLElement;
      const style = getComputedStyle(el);
      const name = el.getAttribute("aria-label") ?? el.textContent?.trim() ?? el.getAttribute("placeholder") ?? "";
      return { name, visible: style.outlineStyle !== "none" && parseFloat(style.outlineWidth) > 0 };
    });
    expect(stop.visible, `focus ring on "${stop.name}"`).toBe(true);
    seen.add(stop.name);
  }
  expect([...wanted].filter((name) => !seen.has(name))).toEqual([]);
}

test.describe("login", () => {
  test.use({ storageState: { cookies: [], origins: [] } });
  test("can be completed with the keyboard alone", async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel("Email").waitFor();
    // The email field takes focus on load.
    await expect(page.getByLabel("Email")).toBeFocused();
    await page.keyboard.type(process.env.E2E_EMAIL!);
    await page.keyboard.press("Tab");
    await expect(page.getByLabel("Password")).toBeFocused();
    await page.keyboard.type(process.env.E2E_PASSWORD!);
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL("/");
  });
});

test("library and upload dialog are reachable and operable", async ({ page }) => {
  await seedVideoAd(`${PREFIX} Keys`);
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "All ads" })).toBeVisible();
  await tabThrough(page, ["Upload"]);

  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  // Focus stays inside the dialog while it is open.
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press("Tab");
    expect(await page.evaluate(() => !!document.activeElement?.closest('[role="dialog"]'))).toBe(true);
  }
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
});

test("review page and export dialog are reachable and operable", async ({ page }) => {
  const { adId, versionId } = await seedVideoAd(`${PREFIX} Keys review`);
  const other = await otherUserId();
  await seedComment({ versionId, authorId: other, body: "A note", timestampSec: 2 });
  await page.goto(`/ads/${adId}`);
  await expect(page.locator("li[id^=comment-]")).toHaveCount(1);

  await tabThrough(page, ["Play or pause", "Seek", "Version", "Status", "Export", "Reply", "Resolve", "Add a note at the current time"]);

  // Keyboard-only: start a note from the idle field, write, send.
  await page.getByRole("button", { name: "Add a note at the current time" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("textbox", { name: "Note" })).toBeFocused();
  await page.keyboard.type("Typed without a mouse");
  await page.keyboard.press("Enter");
  await expect(page.locator("li[id^=comment-]").filter({ hasText: "Typed without a mouse" })).toBeVisible();

  await page.getByRole("button", { name: "Export" }).focus();
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(page.getByRole("button", { name: "Export" })).toBeFocused();
});
