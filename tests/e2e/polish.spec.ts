import { test, expect, type Page } from "@playwright/test";
import { hydrated } from "./helpers/hydrated";
import { PREFIX, cleanupAll, seedAd, seedVideoAd } from "./helpers/seed";

test.afterAll(cleanupAll);

const readyVideo = async (page: Page) => {
  await expect.poll(() => page.evaluate(() => document.querySelector("video")!.readyState)).toBeGreaterThanOrEqual(1);
};

test("Switzer is served from our own origin and is the font in use", async ({ page, request }) => {
  const file = await request.get(
    "/fonts/BLNB4FAQFNK56DWWNF7PMGTCOTZHOEII/ST3WKSSDMBK2MIQQO3MAVYWLF4FTOLFV/6IN5WOLRCYP4G4MOCOHOMXNON6Q7MDAR.woff2",
  );
  expect(file.status()).toBe(200);

  await page.goto("/");
  await page.evaluate(() => document.fonts.ready);
  expect(await page.evaluate(() => document.fonts.check("400 14px Switzer"))).toBe(true);
  const loaded = await page.evaluate(() =>
    [...document.fonts].filter((f) => f.family.replace(/"/g, "") === "Switzer" && f.status === "loaded").length,
  );
  expect(loaded).toBeGreaterThan(0);
});

test("the status tabs and the thumbnail shape change the grid without asking the server", async ({ page }) => {
  await seedAd({ title: `${PREFIX} Tab idea`, status: "idea" });
  await seedAd({ title: `${PREFIX} Tab done`, status: "approved" });
  await page.goto(`/?q=${PREFIX} Tab`);
  await hydrated(page.getByRole("radio", { name: "Ideas" }));

  const served: string[] = [];
  page.on("request", (request) => {
    // Links to other pages prefetch themselves; only a new request for this page would mean the library asked again.
    const url = new URL(request.url());
    if (url.pathname !== "/") return;
    if (url.searchParams.has("_rsc") || request.resourceType() === "document") served.push(request.url());
  });

  await page.getByRole("radio", { name: "Ideas" }).click();
  await expect(page.getByRole("link", { name: new RegExp(`${PREFIX} Tab done`) })).toHaveCount(0);
  await expect(page).toHaveURL(/status=idea/);

  await page.getByRole("combobox", { name: "Thumbnail shape" }).click();
  await page.getByRole("option", { name: "9:16 vertical" }).click();
  await expect(page.getByRole("combobox", { name: "Thumbnail shape" })).toContainText("9:16");

  await page.getByRole("radio", { name: "All" }).click();
  await expect(page.getByRole("link", { name: new RegExp(`${PREFIX} Tab done`) })).toBeVisible();
  expect(served).toEqual([]);

  await page.goBack();
  await expect(page).toHaveURL(/status=idea/);
  await expect(page.getByRole("link", { name: new RegExp(`${PREFIX} Tab done`) })).toHaveCount(0);

  // Put the shape back so later tests start from the default.
  await page.getByRole("combobox", { name: "Thumbnail shape" }).click();
  await page.getByRole("option", { name: "16:9 landscape" }).click();
});

test("the status tabs react to the pointer", async ({ page }) => {
  await page.goto("/");
  const tab = page.getByRole("radio", { name: "Approved" });
  await hydrated(tab);
  const label = page.locator("label").filter({ has: tab }).locator("span");
  const before = await label.evaluate((el) => getComputedStyle(el).backgroundColor);
  await tab.hover();
  await expect.poll(() => label.evaluate((el) => getComputedStyle(el).backgroundColor)).not.toBe(before);
});

test("full screen fills the screen with the video and keeps the controls", async ({ page }) => {
  const { adId } = await seedVideoAd(`${PREFIX} Fullscreen`);
  await page.goto(`/ads/${adId}`);
  await readyVideo(page);

  await page.getByRole("button", { name: "Fullscreen" }).click();
  await expect.poll(() => page.evaluate(() => !!document.fullscreenElement)).toBe(true);

  const box = await page.evaluate(() => {
    const root = document.fullscreenElement!.getBoundingClientRect();
    const video = document.querySelector("video")!.getBoundingClientRect();
    const controls = document.querySelector<HTMLElement>("[aria-label='Fullscreen']")!.getBoundingClientRect();
    return { root: root.height, video: video.height, controls: controls.bottom, screen: window.innerHeight };
  });
  expect(box.root).toBe(box.screen);
  expect(box.video).toBeGreaterThan(box.screen - 120);
  expect(box.controls).toBeLessThanOrEqual(box.screen);
});

test("a note's actions sit in a toolbar that shows on hover", async ({ page }) => {
  const { adId } = await seedVideoAd(`${PREFIX} Toolbar`);
  await page.goto(`/ads/${adId}`);
  await readyVideo(page);
  await hydrated(page.getByRole("textbox", { name: "Note" }));
  await page.getByRole("textbox", { name: "Note" }).fill("Toolbar check");
  await page.getByRole("button", { name: "Send" }).click();

  const item = page.locator("li[id^=comment-]").filter({ hasText: "Toolbar check" });
  const toolbar = item.getByRole("toolbar", { name: "Note actions" });
  await expect(item).toBeVisible();
  await expect(toolbar).toHaveCSS("opacity", "0");
  await item.hover();
  await expect(toolbar).toHaveCSS("opacity", "1");
  for (const name of ["Resolve", "Reply", "Copy link", "Note options"]) {
    await expect(toolbar.getByRole("button", { name })).toBeVisible();
  }
});

test("the @ button opens the teammate list", async ({ page }) => {
  const { adId } = await seedVideoAd(`${PREFIX} At button`);
  await page.goto(`/ads/${adId}`);
  await readyVideo(page);
  await hydrated(page.getByRole("textbox", { name: "Note" }));
  await page.getByRole("button", { name: "Mention a teammate" }).click();
  await expect(page.getByRole("textbox", { name: "Note" })).toHaveValue("@");
  await expect(page.getByRole("listbox", { name: "Mention a teammate" })).toBeVisible();
});
