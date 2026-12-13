import { shotDir } from "./dir";
import { test, type Page } from "@playwright/test";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { PREFIX, cleanupAll, seedAd, seedCollection } from "../e2e/helpers/seed";

const SIZES = [
  { name: "1440", width: 1440, height: 900 },
  { name: "1024", width: 1024, height: 768 },
  { name: "390", width: 390, height: 844 },
];

// The dialog is fixed to the viewport, so that is what is shot: a full-page shot resizes the window, which closes an open select.
async function shoot(page: Page, size: string, name: string) {
  await page.evaluate(() => Promise.allSettled(document.getAnimations().map((a) => a.finished)));
  await page.screenshot({ path: `${shotDir()}/${size}/${name}.png` });
}

test.beforeAll(async () => {
  cleanupAll();
  await seedCollection(`${PREFIX} Spring launch`);
  await seedAd({ title: `${PREFIX} Hook test` });
});
test.afterAll(cleanupAll);

for (const size of SIZES) {
  test(`upload dialog at ${size.name}px`, async ({ page }) => {
    await page.setViewportSize({ width: size.width, height: size.height });
    await page.goto("/");
    await page.getByRole("button", { name: "Upload", exact: true }).click();
    const dialog = page.getByRole("dialog", { name: "Upload" });
    await shoot(page, size.name, "upload-empty");

    await dialog.locator("input[type=file]").setInputFiles({ name: "__e2e__-shot.webm", mimeType: "video/webm", buffer: fs.readFileSync("tests/fixtures/sample.webm") });
    await dialog.getByRole("combobox", { name: "Collection" }).click();
    await shoot(page, size.name, "upload-collection-select");
    await page.getByRole("option", { name: "New collection" }).click();
    await shoot(page, size.name, "upload-new-collection");

    await dialog.getByRole("radio", { name: "New version" }).click();
    await shoot(page, size.name, "upload-new-version");

    const big = path.join(os.tmpdir(), `${PREFIX}-shot-big.mp4`);
    fs.closeSync(fs.openSync(big, "w"));
    fs.truncateSync(big, (Number(process.env.MAX_UPLOAD_MB) + 1) * 1024 * 1024);
    await dialog.locator("input[type=file]").setInputFiles(big);
    await shoot(page, size.name, "upload-too-large");
    fs.rmSync(big, { force: true });
  });

  test(`upload progress at ${size.name}px`, async ({ page }) => {
    await page.setViewportSize({ width: size.width, height: size.height });
    // Hold the upload so the progress state stays on screen.
    await page.route(/r2\.cloudflarestorage\.com/, () => new Promise(() => {}));
    await page.goto("/");
    await page.getByRole("button", { name: "Upload", exact: true }).click();
    const dialog = page.getByRole("dialog", { name: "Upload" });
    await dialog.locator("input[type=file]").setInputFiles({ name: "__e2e__-shot.webm", mimeType: "video/webm", buffer: fs.readFileSync("tests/fixtures/sample.webm") });
    await dialog.getByRole("textbox", { name: "Title" }).fill(`${PREFIX} Progress shot`);
    await dialog.getByRole("button", { name: "Upload", exact: true }).click();
    await dialog.getByText("0%").waitFor();
    await shoot(page, size.name, "upload-progress");
  });
}
