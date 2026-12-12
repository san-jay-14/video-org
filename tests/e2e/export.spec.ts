import { test, expect } from "@playwright/test";
import { PREFIX, cleanupAll, otherUserId, seedComment, seedVideoAd } from "./helpers/seed";
import { serviceClient } from "./helpers/supabase";

const service = serviceClient();

test.afterAll(cleanupAll);

test("status select on the review page saves and shows in the library", async ({ page }) => {
  const { adId } = await seedVideoAd(`${PREFIX} Status`);
  await page.goto(`/ads/${adId}`);
  await page.getByRole("combobox", { name: "Status" }).click();
  await page.getByRole("option", { name: "Approved" }).click();
  await expect(page.getByRole("combobox", { name: "Status" })).toHaveText("Approved");
  await expect
    .poll(async () => (await service.from("ads").select("status").eq("id", adId).single()).data?.status)
    .toBe("approved");

  await page.goto(`/?q=${PREFIX} Status`);
  await expect(page.getByRole("link", { name: new RegExp(`${PREFIX} Status`) })).toContainText("Approved");
});

test("AC-20 export dialog: formats, resolved filter, copy and download", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const { adId, versionId } = await seedVideoAd(`${PREFIX} Export`);
  const other = await otherUserId();
  const first = await seedComment({ versionId, authorId: other, body: "Logo is cut off", timestampSec: 7 });
  await seedComment({ versionId, authorId: other, body: "Agreed", parentId: first });
  await seedComment({ versionId, authorId: other, body: "Already fixed", timestampSec: 2, resolved: true });

  await page.goto(`/ads/${adId}`);
  await page.getByRole("button", { name: "Export" }).click();
  const dialog = page.getByRole("dialog");
  const preview = dialog.getByRole("textbox", { name: "Export preview" });

  await expect(preview).toHaveValue(/^You are helping me revise an AI-generated video ad\./);
  await expect(preview).toHaveValue(/<review_notes>\n\[0:07\] .*: Logo is cut off\n {2}Reply, .*: Agreed\n<\/review_notes>/);
  await expect(preview).not.toHaveValue(/Already fixed/);

  await dialog.getByRole("checkbox", { name: "Include resolved" }).click();
  await expect(preview).toHaveValue(/\[0:02\] .*: Already fixed\n\[0:07\]/);

  await dialog.getByRole("radio", { name: "Plain text" }).click();
  await expect(preview).toHaveValue(/^__e2e__ Export \(v1\)\nStatus: In progress\nNotes: 2 \(1 open\)\nExported \d{4}-\d\d-\d\d \d\d:\d\d\n\n\[0:02\]/);

  await dialog.getByRole("button", { name: "Copy" }).click();
  await expect(dialog.getByRole("button", { name: "Copied" })).toBeVisible();
  // The Windows clipboard stores CRLF; the app writes the exact text.
  const copied = (await page.evaluate(() => navigator.clipboard.readText())).replace(/\r\n/g, "\n");
  expect(copied).toBe(await preview.inputValue());

  const download = page.waitForEvent("download");
  await dialog.getByRole("button", { name: "Download .txt" }).click();
  expect((await download).suggestedFilename()).toBe("__e2e__-Export-v1-notes.txt");
});

test("export with no notes shows an empty state and disables the buttons", async ({ page }) => {
  const { adId } = await seedVideoAd(`${PREFIX} Export empty`);
  await page.goto(`/ads/${adId}`);
  await page.getByRole("button", { name: "Export" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText("No notes to export.")).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Copy" })).toBeDisabled();
  await expect(dialog.getByRole("button", { name: "Download .txt" })).toBeDisabled();
});
