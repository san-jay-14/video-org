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
const row = (page: Page, text: string) => page.locator("li[id^=comment-]").filter({ hasText: text });

async function openReview(page: Page, title: string, query = "") {
  const { adId, versionId } = await seedVideoAd(`${PREFIX} ${title}`);
  await page.goto(`/ads/${adId}${query}`);
  await readyVideo(page);
  return { adId, versionId };
}

test("AC-12 plays, seeks by click and drag, and shortcuts work", async ({ page }) => {
  await openReview(page, "Player");
  const body = page.locator("body");

  await body.press("Space");
  await expect.poll(() => paused(page)).toBe(false);
  await body.press("Space");
  await expect.poll(() => paused(page)).toBe(true);

  const start = await time(page);
  await body.press("ArrowRight");
  await expect.poll(() => time(page)).toBeCloseTo(start + 1, 0);
  await body.press("Shift+ArrowRight");
  await expect.poll(() => time(page)).toBeCloseTo(start + 6, 0);
  await body.press("ArrowLeft");
  await expect.poll(() => time(page)).toBeCloseTo(start + 5, 0);

  await body.press("m");
  await expect.poll(() => page.evaluate(() => document.querySelector("video")!.muted)).toBe(true);
  await body.press("m");
  await expect.poll(() => page.evaluate(() => document.querySelector("video")!.muted)).toBe(false);

  const track = page.getByRole("slider", { name: "Seek" });
  const box = (await track.boundingBox())!;
  await page.mouse.click(box.x + box.width * 0.5, box.y + box.height / 2);
  await expect.poll(() => time(page)).toBeGreaterThan(3.5);
  expect(await time(page)).toBeLessThan(4.5);

  await page.mouse.move(box.x + box.width * 0.5, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.75, box.y + box.height / 2, { steps: 5 });
  await page.mouse.up();
  await expect.poll(() => time(page)).toBeGreaterThan(5.5);
  expect(await time(page)).toBeLessThan(6.5);

  await expect(page.getByText("0:06 / 0:08")).toBeVisible();
});

test("AC-13 deep link ?t opens at that time and ?c highlights the comment", async ({ page }) => {
  const { adId, versionId } = await seedVideoAd(`${PREFIX} Deep link`);
  const other = await otherUserId();
  await seedComment({ versionId, authorId: other, body: "First", timestampSec: 1 });
  const target = await seedComment({ versionId, authorId: other, body: "Second", timestampSec: 5 });

  await page.goto(`/ads/${adId}?t=3`);
  await readyVideo(page);
  await expect.poll(() => time(page)).toBeCloseTo(3, 0);
  await expect(row(page, "First")).toHaveAttribute("data-active", "true");

  await page.goto(`/ads/${adId}?c=${target}`);
  await readyVideo(page);
  await expect(row(page, "Second")).toHaveAttribute("data-active", "true");
  await expect(row(page, "First")).toHaveAttribute("data-active", "false");
  await expect.poll(() => time(page)).toBeCloseTo(5, 0);
});

test("AC-14 and AC-19 a new note pauses the video and stores time and a real frame", async ({ page }) => {
  const { adId, versionId } = await openReview(page, "New note");
  await page.getByRole("slider", { name: "Seek" }).focus();
  await page.evaluate(() => (document.querySelector("video")!.currentTime = 2.5));
  await page.locator("body").press("Space");
  await expect.poll(() => paused(page)).toBe(false);

  await page.locator("body").press("c");
  await expect.poll(() => paused(page)).toBe(true);
  const chip = page.locator("aside").getByText(/^0:0[2-9]$/).first();
  await expect(chip).toBeVisible();
  await expect(page.getByAltText("Frame captured for this note")).toBeVisible();

  await page.getByRole("textbox", { name: "Note" }).fill("Logo is cut off");
  await page.getByRole("textbox", { name: "Note" }).press("Enter");
  await expect(row(page, "Logo is cut off")).toBeVisible();

  await expect
    .poll(async () => (await service.from("comments").select("*").eq("version_id", versionId)).data?.length)
    .toBe(1);
  const { data } = await service.from("comments").select("*").eq("version_id", versionId).single();
  expect(Number(data!.timestamp_sec)).toBeGreaterThanOrEqual(2.5);
  expect(Number(data!.timestamp_sec)).toBeLessThan(4);
  expect(data!.frame_path).toBe(`frames/${versionId}/${data!.id}.jpg`);

  const download = await service.storage.from("frames").download(data!.frame_path!);
  expect(download.data!.size).toBeGreaterThan(1000);

  // AC-19: the saved frame, loaded from its signed URL, decodes to a real image.
  await page.goto(`/ads/${adId}`);
  const image = row(page, "Logo is cut off").getByAltText("Frame at the time of the note");
  const src = await image.getAttribute("src");
  expect((await page.request.get(src!)).status()).toBe(200);
  await expect.poll(() => image.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
});

test("AC-15 the note is visible within 150 ms while the insert is delayed 1.5 s", async ({ page }) => {
  const { versionId } = await openReview(page, "Optimistic");
  await page.route("**/rest/v1/comments*", async (route) => {
    if (route.request().method() === "POST") await new Promise((r) => setTimeout(r, 1500));
    await route.continue();
  });

  await page.locator("body").press("c");
  await page.getByRole("textbox", { name: "Note" }).fill("Slow network note");
  const elapsed = page.evaluate(
    (text) =>
      new Promise<number>((resolve) => {
        let t0 = 0;
        document.addEventListener(
          "click",
          (event) => {
            if ((event.target as HTMLElement).closest("button")?.textContent === "Send") t0 = performance.now();
          },
          { capture: true },
        );
        new MutationObserver((_, observer) => {
          const shown = [...document.querySelectorAll("li[id^=comment-] p")].some((p) => p.textContent === text);
          if (t0 && shown) {
            observer.disconnect();
            resolve(performance.now() - t0);
          }
        }).observe(document.body, { childList: true, subtree: true, characterData: true });
      }),
    "Slow network note",
  );
  await page.waitForTimeout(100);
  await page.getByRole("button", { name: "Send" }).click();
  expect(await elapsed).toBeLessThan(150);

  await expect(row(page, "Slow network note")).toContainText("Sending");
  await expect(row(page, "Slow network note")).not.toContainText("Sending", { timeout: 10_000 });
  await expect
    .poll(async () => (await service.from("comments").select("id").eq("version_id", versionId)).data?.length)
    .toBe(1);
});

test("AC-16 a failed insert shows Retry on that row and retry succeeds", async ({ page }) => {
  const { versionId } = await openReview(page, "Retry");
  await page.route("**/rest/v1/comments*", (route) =>
    route.request().method() === "POST" ? route.abort() : route.continue(),
  );

  await page.locator("body").press("c");
  await page.getByRole("textbox", { name: "Note" }).fill("Will fail once");
  await page.getByRole("textbox", { name: "Note" }).press("Enter");
  const failed = row(page, "Will fail once");
  await expect(failed.getByRole("button", { name: "Retry" })).toBeVisible();
  expect((await service.from("comments").select("id").eq("version_id", versionId)).data).toHaveLength(0);

  await page.unroute("**/rest/v1/comments*");
  await failed.getByRole("button", { name: "Retry" }).click();
  await expect(failed.getByRole("button", { name: "Retry" })).toBeHidden();
  await expect
    .poll(async () => (await service.from("comments").select("id").eq("version_id", versionId)).data?.length)
    .toBe(1);
  await expect(page.locator("li[id^=comment-]")).toHaveCount(1);
});

test("AC-17 reply, resolve, reopen, edit and delete; others' notes have no edit or delete", async ({ page }) => {
  const { adId, versionId } = await seedVideoAd(`${PREFIX} Actions`);
  const other = await otherUserId();
  await seedComment({ versionId, authorId: other, body: "From a teammate", timestampSec: 2 });
  await page.goto(`/ads/${adId}`);
  await readyVideo(page);

  const theirs = row(page, "From a teammate");
  await expect(theirs).toBeVisible();
  await expect(theirs.getByRole("button", { name: "Note options" })).toHaveCount(0);

  await theirs.getByRole("button", { name: "Reply" }).click();
  await page.getByRole("textbox", { name: "Reply" }).fill("My reply");
  await page.getByRole("textbox", { name: "Reply" }).press("Enter");
  await expect(theirs).toContainText("My reply");
  // Own reply has options; the teammate's note still does not.
  await expect(theirs.getByRole("button", { name: "Note options" })).toHaveCount(1);

  await theirs.getByRole("button", { name: "Note options" }).click();
  await page.getByRole("menuitem", { name: "Edit" }).click();
  await page.getByRole("textbox", { name: "Edit note" }).fill("My edited reply");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(theirs).toContainText("My edited reply");
  await expect.poll(async () => (await service.from("comments").select("body").eq("body", "My edited reply")).data?.length).toBe(1);

  await theirs.getByRole("button", { name: "Resolve" }).click();
  await expect(row(page, "From a teammate")).toHaveCount(0);
  await page.getByRole("combobox", { name: "Filter comments" }).click();
  await page.getByRole("option", { name: "All" }).click();
  await expect(row(page, "From a teammate")).toHaveAttribute("data-resolved", "true");
  await row(page, "From a teammate").getByRole("button", { name: "Reopen" }).click();
  await expect(row(page, "From a teammate")).toHaveAttribute("data-resolved", "false");

  await theirs.getByRole("button", { name: "Note options" }).click();
  await page.getByRole("menuitem", { name: "Delete" }).click();
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page.getByRole("alertdialog")).toBeHidden();
  await expect(theirs).not.toContainText("My edited reply");
  await expect.poll(async () => (await service.from("comments").select("id").eq("body", "My edited reply")).data?.length).toBe(0);
});

test("AC-18 notes, resolves and deletes reach another session within 2 s", async ({ page, browser }) => {
  const { adId, versionId } = await openReview(page, "Realtime");
  const second = await browser.newContext({ storageState: ".auth/e2e.json" });
  const other = await second.newPage();
  await other.goto(`/ads/${adId}`);
  await readyVideo(other);

  const timings: string[] = [];
  const within = async (label: string, since: number, check: () => Promise<void>) => {
    await check();
    const took = Date.now() - since;
    timings.push(`${label}: ${took} ms`);
    expect(took).toBeLessThan(2000);
  };

  await page.locator("body").press("c");
  await page.getByRole("textbox", { name: "Note" }).fill("Seen by both");
  let sent = Date.now();
  await page.getByRole("textbox", { name: "Note" }).press("Enter");
  await within("add", sent, () => expect(row(other, "Seen by both")).toBeVisible({ timeout: 5000 }));
  // The frame uploads alongside the row, so the other session may need a moment to sign it.
  await expect(row(other, "Seen by both").getByAltText("Frame at the time of the note")).toBeVisible();

  await expect(row(page, "Seen by both")).not.toContainText("Sending");
  sent = Date.now();
  await row(page, "Seen by both").getByRole("button", { name: "Resolve" }).click();
  await within("resolve", sent, () => expect(row(other, "Seen by both")).toHaveCount(0, { timeout: 5000 }));

  await other.getByRole("combobox", { name: "Filter comments" }).click();
  await other.getByRole("option", { name: "All" }).click();
  await expect(row(other, "Seen by both")).toHaveAttribute("data-resolved", "true");

  await page.getByRole("combobox", { name: "Filter comments" }).click();
  await page.getByRole("option", { name: "All" }).click();
  await row(page, "Seen by both").getByRole("button", { name: "Note options" }).click();
  await page.getByRole("menuitem", { name: "Delete" }).click();
  sent = Date.now();
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await within("delete", sent, () => expect(row(other, "Seen by both")).toHaveCount(0, { timeout: 5000 }));

  test.info().annotations.push({ type: "timings", description: timings.join(", ") });
  console.log(`AC-18 ${timings.join(", ")}`);
  await second.close();
  expect(versionId).toBeTruthy();
});

test("switching versions shows that version's video and notes", async ({ page }) => {
  const { adId, versionId } = await seedVideoAd(`${PREFIX} Two versions`);
  const other = await otherUserId();
  await seedComment({ versionId, authorId: other, body: "Only on version one", timestampSec: 1 });
  const { data: v1 } = await service.from("versions").select("video_key").eq("id", versionId).single();
  await service.from("versions").insert({
    ad_id: adId,
    number: 2,
    video_key: v1!.video_key,
    content_type: "video/webm",
    duration_sec: 8,
    ready_at: new Date().toISOString(),
  });

  await page.goto(`/ads/${adId}`);
  await expect(page.getByRole("combobox", { name: "Version" })).toHaveText("v2");
  await expect(page.getByText("No notes yet. Press C while watching to add one.")).toBeVisible();

  await page.getByRole("combobox", { name: "Version" }).click();
  await page.getByRole("option", { name: "v1" }).click();
  await expect(page).toHaveURL(/\?v=1$/);
  await expect(row(page, "Only on version one")).toBeVisible();
  await readyVideo(page);
});
