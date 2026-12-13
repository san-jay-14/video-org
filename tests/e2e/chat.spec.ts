import { test, expect, type Page } from "@playwright/test";
import { PREFIX, cleanupAll, otherUserId, seedComment, seedVideoAd } from "./helpers/seed";
import { serviceClient } from "./helpers/supabase";

const service = serviceClient();

test.afterAll(cleanupAll);

const readyVideo = async (page: Page) => {
  await expect.poll(() => page.evaluate(() => document.querySelector("video")!.readyState)).toBeGreaterThanOrEqual(1);
};
const time = (page: Page) => page.evaluate(() => document.querySelector("video")!.currentTime);
const paused = (page: Page) => page.evaluate(() => document.querySelector("video")!.paused);
const rows = (page: Page) => page.locator("ul > li[id^=comment-]");
const row = (page: Page, text: string) => page.locator("li[id^=comment-]").filter({ hasText: text });

async function myName() {
  const { data: users } = await service.auth.admin.listUsers();
  const mine = users.users.find((u) => u.email === process.env.E2E_EMAIL)!.id;
  const { data } = await service.from("profiles").select("display_name").eq("id", mine).single();
  return data!.display_name as string;
}

async function openReview(page: Page, title: string) {
  const { adId, versionId } = await seedVideoAd(`${PREFIX} ${title}`);
  await page.goto(`/ads/${adId}`);
  await readyVideo(page);
  return { adId, versionId };
}

const chooseFilter = async (page: Page, option: string) => {
  await page.getByRole("combobox", { name: "Filter comments" }).click();
  await page.getByRole("option", { name: option }).click();
};

test("search, tags, filters and sort narrow the list", async ({ page }) => {
  const { adId, versionId } = await seedVideoAd(`${PREFIX} Chat filters`);
  const other = await otherUserId();
  const name = await myName();
  await seedComment({ versionId, authorId: other, body: "Logo is cut off #brand", timestampSec: 2 });
  await seedComment({ versionId, authorId: other, body: "Voice is quiet #audio", timestampSec: 5 });
  await seedComment({ versionId, authorId: other, body: `Hey @${name} please look`, timestampSec: 6 });
  await seedComment({ versionId, authorId: other, body: "Old finished note", timestampSec: 7, resolved: true });
  await page.goto(`/ads/${adId}`);
  await readyVideo(page);

  await expect(rows(page)).toHaveCount(3);
  await expect(page.getByText("3 open")).toBeVisible();

  const search = page.getByRole("searchbox", { name: "Search comments" });
  await search.fill("logo");
  await expect(rows(page)).toHaveCount(1);
  await search.fill("0:05");
  await expect(rows(page)).toHaveCount(1);
  await expect(row(page, "Voice is quiet")).toBeVisible();

  await search.fill("nothing like this");
  await expect(page.getByText("No notes match.")).toBeVisible();
  await page.getByRole("button", { name: "Clear filters" }).click();
  await expect(rows(page)).toHaveCount(3);
  await expect(search).toHaveValue("");

  // Tags become chips; a chip filters, and pressing it again lifts the filter.
  const chip = page.getByRole("group", { name: "Tags" }).getByRole("button", { name: /#brand/ });
  await chip.click();
  await expect(chip).toHaveAttribute("aria-pressed", "true");
  await expect(rows(page)).toHaveCount(1);
  await chip.click();
  await expect(rows(page)).toHaveCount(3);

  await chooseFilter(page, "Resolved");
  await expect(rows(page)).toHaveCount(1);
  await expect(row(page, "Old finished note")).toBeVisible();
  await chooseFilter(page, "Mentions me");
  await expect(rows(page)).toHaveCount(1);
  await expect(row(page, "please look").locator("[data-mention]")).toHaveText(`@${name}`);
  await chooseFilter(page, "Mine");
  await expect(page.getByText("No notes match.")).toBeVisible();

  await chooseFilter(page, "All");
  await expect(rows(page)).toHaveCount(4);
  await expect(rows(page).first()).toContainText("Logo is cut off");
  const sort = page.getByRole("button", { name: "Sort comments" });
  await sort.click();
  await expect(sort).toHaveAttribute("aria-pressed", "true");
  await expect(rows(page).first()).toContainText("Old finished note");
});

test("the / key searches, and ? lists the shortcuts", async ({ page }) => {
  await openReview(page, "Chat keys");
  const body = page.locator("body");

  await body.press("/");
  await expect(page.getByRole("searchbox", { name: "Search comments" })).toBeFocused();
  await page.keyboard.type("abc");
  // Escape clears the text first, then leaves the field.
  await page.keyboard.press("Escape");
  await expect(page.getByRole("searchbox", { name: "Search comments" })).toHaveValue("");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("searchbox", { name: "Search comments" })).not.toBeFocused();

  await body.press("?");
  const dialog = page.getByRole("dialog", { name: "Keyboard shortcuts" });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByText("Next note on the timeline")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
});

test("J and K step through the pinned notes", async ({ page }) => {
  const { adId, versionId } = await seedVideoAd(`${PREFIX} Chat steps`);
  const other = await otherUserId();
  await seedComment({ versionId, authorId: other, body: "First", timestampSec: 2 });
  await seedComment({ versionId, authorId: other, body: "Second", timestampSec: 5 });
  await page.goto(`/ads/${adId}`);
  await readyVideo(page);
  const body = page.locator("body");

  await body.press("j");
  await expect.poll(() => time(page)).toBeCloseTo(2, 0);
  await expect(row(page, "First")).toHaveAttribute("data-active", "true");
  await body.press("j");
  await expect.poll(() => time(page)).toBeCloseTo(5, 0);
  await expect(row(page, "Second")).toHaveAttribute("data-active", "true");
  await body.press("k");
  await expect.poll(() => time(page)).toBeCloseTo(2, 0);
  await page.getByRole("button", { name: "Next note" }).click();
  await expect.poll(() => time(page)).toBeCloseTo(5, 0);
});

test("times in a note jump the video, a tag in a note filters, and Copy link copies the deep link", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const { adId, versionId } = await seedVideoAd(`${PREFIX} Chat links`);
  const other = await otherUserId();
  const id = await seedComment({ versionId, authorId: other, body: "Compare with 0:06 please #brand", timestampSec: 1 });
  await page.goto(`/ads/${adId}`);
  await readyVideo(page);

  await page.getByRole("button", { name: "Jump to 0:06" }).click();
  await expect.poll(() => time(page)).toBeCloseTo(6, 0);

  await row(page, "Compare with").getByRole("button", { name: "#brand" }).click();
  await expect(page.getByRole("searchbox", { name: "Search comments" })).toHaveValue("#brand");

  await row(page, "Compare with").getByRole("button", { name: "Copy link" }).click();
  await expect(page.getByText("Link copied.")).toBeVisible();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied).toContain(`/ads/${adId}?v=1&c=${id}`);
});

test("an unsent note is kept per version and cleared once sent", async ({ page }) => {
  await openReview(page, "Chat draft");
  const box = page.getByRole("textbox", { name: "Note" });
  await box.fill("Half written thought");
  // The draft is saved shortly after the last key.
  await page.waitForTimeout(600);

  await page.reload();
  await readyVideo(page);
  await expect(page.getByRole("textbox", { name: "Note" })).toHaveValue("Half written thought");

  await page.getByRole("textbox", { name: "Note" }).press("Enter");
  await expect(row(page, "Half written thought")).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Note" })).toHaveValue("");
  await page.waitForTimeout(600);
  await page.reload();
  await readyVideo(page);
  await expect(page.getByRole("textbox", { name: "Note" })).toHaveValue("");
});

test("quick notes fill the field, and Pause while typing stops the video", async ({ page }) => {
  await openReview(page, "Chat typing");
  const box = page.getByRole("textbox", { name: "Note" });

  await page.getByRole("button", { name: "Text is cut off" }).click();
  await expect(box).toHaveValue("Text is cut off. ");
  await expect(page.getByRole("group", { name: "Quick notes" })).toBeHidden();
  await box.fill("");

  // Off by default: typing leaves playback alone.
  await page.evaluate(() => (document.activeElement as HTMLElement).blur());
  await page.locator("body").press("Space");
  await expect.poll(() => paused(page)).toBe(false);
  await box.pressSequentially("a");
  expect(await paused(page)).toBe(false);

  await page.getByRole("checkbox", { name: "Pause while typing" }).check();
  await box.pressSequentially("b");
  await expect.poll(() => paused(page)).toBe(true);
});

test("a frame can be marked up before the note is sent", async ({ page }) => {
  const { versionId } = await openReview(page, "Chat markup");
  await page.locator("body").press("c");
  const preview = page.getByAltText("Frame captured for this note");
  await expect(preview).toBeVisible();
  const before = await preview.getAttribute("src");

  await page.getByRole("button", { name: "Mark up" }).click();
  const dialog = page.getByRole("dialog", { name: "Mark up the frame" });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("radio", { name: "Arrow" }).check({ force: true });
  const canvas = dialog.getByLabel("Frame to mark up");
  await expect(canvas).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Save markup" })).toBeEnabled();
  const box = (await canvas.boundingBox())!;
  await page.mouse.move(box.x + box.width * 0.2, box.y + box.height * 0.3);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.6, box.y + box.height * 0.6, { steps: 6 });
  await page.mouse.up();
  await expect(dialog.getByRole("button", { name: "Undo" })).toBeEnabled();
  await dialog.getByRole("button", { name: "Save markup" }).click();
  await expect(dialog).toBeHidden();

  await expect(preview).not.toHaveAttribute("src", before!);
  await page.getByRole("textbox", { name: "Note" }).fill("Arrow points at the logo");
  await page.getByRole("button", { name: "Send" }).click();
  await expect(row(page, "Arrow points at the logo")).toBeVisible();
  await expect(row(page, "Arrow points at the logo")).not.toContainText("Sending", { timeout: 10_000 });
  await expect
    .poll(async () => (await service.from("comments").select("frame_path").eq("version_id", versionId)).data?.[0]?.frame_path)
    .toMatch(/^frames\//);
});

test("long threads fold their older replies", async ({ page }) => {
  const { adId, versionId } = await seedVideoAd(`${PREFIX} Chat thread`);
  const other = await otherUserId();
  const parent = await seedComment({ versionId, authorId: other, body: "Thread start", timestampSec: 2 });
  for (let i = 1; i <= 5; i++) await seedComment({ versionId, authorId: other, body: `Reply number ${i}`, parentId: parent });
  await page.goto(`/ads/${adId}`);

  const thread = row(page, "Thread start").first();
  await expect(thread.getByText("Reply number 5")).toBeVisible();
  await expect(thread.getByText("Reply number 1")).toBeHidden();
  await thread.getByRole("button", { name: "Show 3 earlier replies" }).click();
  await expect(thread.getByText("Reply number 1")).toBeVisible();
});
