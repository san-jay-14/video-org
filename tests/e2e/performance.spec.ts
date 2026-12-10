import { test, expect, type Page } from "@playwright/test";
import { PREFIX, cleanupAll, otherUserId, seedVideoAd } from "./helpers/seed";
import { serviceClient } from "./helpers/supabase";

const service = serviceClient();

test.afterAll(cleanupAll);

declare global {
  interface Window {
    __longtasks: number[];
  }
}

async function seedComments(versionId: string, count: number) {
  const author = await otherUserId();
  const rows = Array.from({ length: count }, (_, i) => ({
    version_id: versionId,
    author_id: author,
    body: `Note ${i + 1}. The cut here feels a beat late and the product is partly covered by the caption.`,
    timestamp_sec: Number(((i * 7.9) / count).toFixed(3)),
  }));
  const { error } = await service.from("comments").insert(rows);
  if (error) throw error;
}

const longTasks = (page: Page) => page.evaluate(() => window.__longtasks);

for (const count of [50, 300]) {
  test.describe(`${count} comments`, () => {
    test.beforeEach(async ({ page }) => {
      await page.addInitScript(() => {
        window.__longtasks = [];
        new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) window.__longtasks.push(entry.duration);
        }).observe({ type: "longtask", buffered: false });
      });
    });

    async function open(page: Page) {
      const { adId, versionId } = await seedVideoAd(`${PREFIX} Perf ${count}`);
      await seedComments(versionId, count);
      await page.goto(`/ads/${adId}`);
      await expect.poll(() => page.evaluate(() => document.querySelector("video")!.readyState)).toBeGreaterThanOrEqual(3);
      await expect(page.locator("li[id^=comment-]")).toHaveCount(count);
      // Let hydration, signed urls and the realtime subscription settle before measuring.
      await page.waitForTimeout(1500);
    }

    test(`playback has no long tasks and at most 2 player renders (${count})`, async ({ page }) => {
      await open(page);
      await page.evaluate(() => {
        window.__longtasks = [];
        window.__renders = 0;
      });
      await page.locator("body").press("Space");
      await expect.poll(() => page.evaluate(() => document.querySelector("video")!.currentTime)).toBeGreaterThan(0.5);
      await page.waitForTimeout(5000);

      const tasks = await longTasks(page);
      const renders = await page.evaluate(() => window.__renders);
      const over = tasks.filter((d) => d > 50);
      console.log(`PERF ${count} comments: playback long tasks=${over.length} (max ${Math.max(0, ...tasks).toFixed(0)} ms), player renders=${renders}`);
      expect(over).toEqual([]);
      expect(renders).toBeLessThanOrEqual(2);
    });

    test(`typing 60 characters has no long tasks (${count})`, async ({ page }) => {
      await open(page);
      await page.locator("body").press("c");
      const box = page.getByRole("textbox", { name: "Note" });
      await box.waitFor();
      await page.evaluate(() => (window.__longtasks = []));
      await box.pressSequentially("a".repeat(60), { delay: 0 });
      await expect(box).toHaveValue("a".repeat(60));
      const tasks = await longTasks(page);
      console.log(`PERF ${count} comments: typing long tasks=${tasks.filter((d) => d > 50).length} (max ${Math.max(0, ...tasks).toFixed(0)} ms)`);
      expect(tasks.filter((d) => d > 50)).toEqual([]);
    });
  });
}

test.describe("300 comments, navigation and scrubbing", () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      window.__longtasks = [];
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) window.__longtasks.push(entry.duration);
      }).observe({ type: "longtask", buffered: false });
    });
  });

  test("opening the review page shows all comments in under 1.5 s", async ({ page }) => {
    const { adId, versionId } = await seedVideoAd(`${PREFIX} Perf open`);
    await seedComments(versionId, 300);
    await page.goto("/");
    const started = Date.now();
    await page.goto(`/ads/${adId}`);
    await expect(page.locator("li[id^=comment-]")).toHaveCount(300);
    const elapsed = Date.now() - started;
    console.log(`PERF open with 300 comments: ${elapsed} ms`);
    expect(elapsed).toBeLessThan(1500);
  });

  test("dragging the playhead across the bar has no long tasks", async ({ page }) => {
    const { adId, versionId } = await seedVideoAd(`${PREFIX} Perf scrub`);
    await seedComments(versionId, 300);
    await page.goto(`/ads/${adId}`);
    await expect.poll(() => page.evaluate(() => document.querySelector("video")!.readyState)).toBeGreaterThanOrEqual(3);
    await expect(page.locator("li[id^=comment-]")).toHaveCount(300);
    await page.waitForTimeout(1500);

    const box = (await page.getByRole("slider", { name: "Seek" }).boundingBox())!;
    const y = box.y + box.height / 2;
    await page.evaluate(() => (window.__longtasks = []));
    await page.mouse.move(box.x + 2, y);
    await page.mouse.down();
    for (let i = 1; i <= 30; i++) await page.mouse.move(box.x + 2 + ((box.width - 4) * i) / 30, y);
    await page.mouse.up();
    const over = (await longTasks(page)).filter((d) => d > 50);
    console.log(`PERF scrub 30 steps: long tasks=${over.length}`);
    expect(over).toEqual([]);
  });
});
