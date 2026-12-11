import { shotDir } from "./dir";
import { test, type Page } from "@playwright/test";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import { PREFIX, cleanupAll, otherUserId, seedComment, seedVideoAd, uploadFrame } from "../e2e/helpers/seed";
import { serviceClient } from "../e2e/helpers/supabase";

const SIZES = [
  { name: "1440", width: 1440, height: 900 },
  { name: "1024", width: 1024, height: 768 },
  { name: "390", width: 390, height: 844 },
];

const service = serviceClient();

async function shoot(page: Page, size: string, name: string) {
  await page.waitForFunction(() => [...document.images].every((img) => img.complete));
  await page.evaluate(() => Promise.allSettled(document.getAnimations().map((a) => a.finished)));
  // Wide layouts are judged as the viewport: nothing may need a page scroll.
  await page.screenshot({ path: `${shotDir()}/${size}/${name}.png`, fullPage: size === "390" });
}

let full: { adId: string; versionId: string };
let empty: { adId: string };

test.beforeAll(async () => {
  await cleanupAll();
  fs.mkdirSync(".shots", { recursive: true });
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-ss", "3", "-i", "tests/fixtures/sample.webm", "-frames:v", "1", "-vf", "scale=640:-1", ".shots/frame.jpg"]);
  const jpeg = fs.readFileSync(".shots/frame.jpg");

  full = await seedVideoAd(`${PREFIX} Hook test, first three seconds`);
  empty = await seedVideoAd(`${PREFIX} No notes yet`);
  const other = await otherUserId();
  const notes: [string, number, boolean][] = [
    ["The logo is cut off on the right edge.", 1.2, false],
    ["Hook feels slow. Try cutting the first beat and starting on the product.", 3.4, false],
    ["Music is too loud under the voiceover.", 5.8, false],
    ["Fixed in the last export.", 7.1, true],
  ];
  for (const [body, timestampSec, resolved] of notes) {
    const id = await seedComment({ versionId: full.versionId, authorId: other, body, timestampSec, resolved });
    const path = `frames/${full.versionId}/${id}.jpg`;
    await uploadFrame(path, jpeg);
    await service.from("comments").update({ frame_path: path }).eq("id", id);
    if (timestampSec === 3.4) {
      await seedComment({ versionId: full.versionId, authorId: other, body: "Agreed, I will recut it today.", parentId: id });
    }
  }
});

test.afterAll(cleanupAll);

for (const size of SIZES) {
  test.describe(`${size.name}px`, () => {
    test.use({ viewport: { width: size.width, height: size.height } });

    test("review", async ({ page }) => {
      await page.goto(`/ads/${full.adId}?t=3.6`);
      await page.getByRole("slider", { name: "Seek" }).waitFor();
      await page.waitForFunction(() => document.querySelector("video")!.readyState >= 2);
      await page.waitForFunction(() => [...document.querySelectorAll("li img")].length >= 3);
      await shoot(page, size.name, "review");

      await page.getByRole("slider", { name: "Seek" }).hover();
      await shoot(page, size.name, "review-timeline-hover");

      await page.keyboard.press("c");
      await page.getByRole("textbox", { name: "Note" }).fill("Cut this second on the transition.");
      await page.getByAltText("Frame captured for this note").waitFor();
      await shoot(page, size.name, "review-composer");
      await page.keyboard.press("Escape");

      // A general note, with the teammate suggestions open.
      await page.getByRole("button", { name: "Add a note" }).click();
      await page.getByRole("textbox", { name: "Note" }).pressSequentially("Overall this works. @");
      await page.getByRole("listbox", { name: "Mention a teammate" }).waitFor();
      await shoot(page, size.name, "review-mention");
      await page.keyboard.press("Escape");
      await page.keyboard.press("Escape");

      await page.getByRole("button", { name: "Enlarge frame" }).first().click();
      await page.getByRole("dialog").getByRole("img").waitFor();
      await shoot(page, size.name, "review-lightbox");
    });

    test("export", async ({ page }) => {
      await page.goto(`/ads/${full.adId}`);
      await page.getByRole("button", { name: "Export" }).click();
      await page.getByRole("textbox", { name: "Export preview" }).waitFor();
      await shoot(page, size.name, "export-claude");
      await page.getByRole("tab", { name: "Plain text" }).click();
      await page.getByRole("checkbox", { name: "Include resolved" }).click();
      await shoot(page, size.name, "export-plain");
    });

    test("review empty", async ({ page }) => {
      await page.goto(`/ads/${empty.adId}`);
      await page.getByText("No notes yet. Press C while watching to pin one to a frame.").waitFor();
      await page.waitForFunction(() => document.querySelector("video")!.readyState >= 2);
      await shoot(page, size.name, "review-empty");
    });
  });
}
