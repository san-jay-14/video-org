import { test, expect, type Page } from "@playwright/test";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { hydrated } from "./helpers/hydrated";
import { r2Exists } from "./helpers/r2";
import { PREFIX, cleanupAll, seedAd, seedCollection } from "./helpers/seed";
import { e2eUser, serviceClient } from "./helpers/supabase";

const FIXTURE = "tests/fixtures/sample.webm";
const service = serviceClient();

// Uploaded under a name of its own: a file named like an ad that is already in the library gets the duplicate notice.
const namedFixture = (name: string) => ({ name, mimeType: "video/webm", buffer: fs.readFileSync(FIXTURE) });
const freshFixture = () => namedFixture(`${PREFIX}-zq9x.webm`);

const dialog = (page: Page) => page.getByRole("dialog", { name: "Upload" });
const card = (page: Page, title: string) => page.getByRole("link", { name: new RegExp(title) });

async function openUpload(page: Page) {
  await page.goto("/");
  const button = page.getByRole("banner").getByRole("button", { name: "Upload" });
  await hydrated(button);
  await button.click();
  await expect(dialog(page)).toBeVisible();
}

async function uploadNewAd(page: Page, title: string, collectionName?: string) {
  await openUpload(page);
  await dialog(page).locator("input[type=file]").setInputFiles(freshFixture());
  await dialog(page).getByRole("textbox", { name: "Title" }).fill(title);
  if (collectionName) {
    await dialog(page).getByRole("combobox", { name: "Collection" }).click();
    await page.getByRole("option", { name: collectionName }).click();
  }
  await dialog(page).getByRole("button", { name: "Upload", exact: true }).click();
}

async function adByTitle(title: string) {
  const { data } = await service.from("ads").select("id, versions(id, number, video_key, thumb_path, ready_at, size_bytes, duration_sec)").eq("title", title).single();
  return data!;
}

test.beforeEach(cleanupAll);
test.afterAll(cleanupAll);

test("AC-08 upload to a chosen collection appears there with a thumbnail", async ({ page }) => {
  await seedCollection(`${PREFIX} Dest`);
  await uploadNewAd(page, `${PREFIX} Uploaded`, `${PREFIX} Dest`);
  await expect(page).toHaveURL(/\/ads\/[0-9a-f-]{36}\?v=1$/);
  await expect(page.getByRole("heading", { name: `${PREFIX} Uploaded` })).toBeVisible();

  const ad = await adByTitle(`${PREFIX} Uploaded`);
  const version = ad.versions[0];
  expect(version.ready_at).not.toBeNull();
  expect(version.size_bytes).toBe(fs.statSync(FIXTURE).size);
  expect(Number(version.duration_sec)).toBeGreaterThan(7);
  expect(version.thumb_path).toBe(`thumbs/${version.id}.jpg`);
  expect(await r2Exists(version.video_key)).toBe(true);

  await page.goto("/");
  await page.getByRole("navigation", { name: "Library" }).getByRole("link", { name: new RegExp(`${PREFIX} Dest`) }).click();
  await expect(card(page, `${PREFIX} Uploaded`)).toBeVisible();
  const thumb = card(page, `${PREFIX} Uploaded`).locator("img");
  await expect(thumb).toBeVisible();
  await expect.poll(() => thumb.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(640);
});

test("AC-09 a new version is v2 of the same ad and opens on it", async ({ page }) => {
  test.setTimeout(60_000); // two real uploads to R2, 5 to 10 s each
  await uploadNewAd(page, `${PREFIX} Versioned`);
  await expect(page).toHaveURL(/\?v=1$/);

  await openUpload(page);
  await dialog(page).getByRole("radio", { name: "New version" }).click();
  await dialog(page).locator("input[type=file]").setInputFiles(freshFixture());
  await dialog(page).getByRole("combobox", { name: "Ad", exact: true }).click();
  await page.getByRole("option", { name: `${PREFIX} Versioned` }).click();
  await dialog(page).getByRole("button", { name: "Upload", exact: true }).click();

  await expect(page).toHaveURL(/\?v=2$/);
  await expect(page.getByRole("combobox", { name: "Version" })).toHaveText("v2");
  const ad = await adByTitle(`${PREFIX} Versioned`);
  expect(ad.versions.map((v) => v.number).sort()).toEqual([1, 2]);
  expect(ad.versions.every((v) => v.ready_at)).toBe(true);
});

test("AC-10 a file over the limit is rejected before any network upload", async ({ page }) => {
  const big = path.join(os.tmpdir(), `${PREFIX}-big.mp4`);
  const fd = fs.openSync(big, "w");
  fs.ftruncateSync(fd, (Number(process.env.MAX_UPLOAD_MB) + 1) * 1024 * 1024);
  fs.closeSync(fd);

  const requests: string[] = [];
  page.on("request", (r) => /\/api\/uploads|r2\.cloudflarestorage/.test(r.url()) && requests.push(r.url()));
  try {
    await openUpload(page);
    await dialog(page).locator("input[type=file]").setInputFiles(big);
    await expect(dialog(page).getByRole("alert")).toHaveText(`File is larger than ${process.env.MAX_UPLOAD_MB} MB.`);
    await expect(dialog(page).getByRole("button", { name: "Upload", exact: true })).toBeDisabled();
    expect(requests).toEqual([]);
  } finally {
    fs.rmSync(big, { force: true });
  }
});

test("AC-11 an interrupted upload never appears in any list", async ({ page }) => {
  await page.route(/r2\.cloudflarestorage\.com/, (route) => route.abort());
  await uploadNewAd(page, `${PREFIX} Interrupted`);
  await expect(dialog(page).getByRole("alert")).toBeVisible();

  const { data } = await service.from("ads").select("id, versions(ready_at)").eq("title", `${PREFIX} Interrupted`);
  expect(data!.flatMap((ad) => ad.versions.map((v) => v.ready_at))).toEqual([null]);

  await page.unroute(/r2\.cloudflarestorage\.com/);
  await page.goto(`/?q=${PREFIX}`);
  await expect(card(page, `${PREFIX} Interrupted`)).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("heading", { name: "All ads" })).toBeVisible();
  await expect(card(page, `${PREFIX} Interrupted`)).toHaveCount(0);
});

test("AC-07 deleting an ad removes its R2 object and its images", async ({ page }) => {
  await uploadNewAd(page, `${PREFIX} Doomed upload`);
  await expect(page).toHaveURL(/\?v=1$/);
  const ad = await adByTitle(`${PREFIX} Doomed upload`);
  const version = ad.versions[0];
  expect(await r2Exists(version.video_key)).toBe(true);

  await page.goto(`/?q=${PREFIX}`);
  await page.getByRole("button", { name: `Actions for ${PREFIX} Doomed upload` }).click();
  await page.getByRole("menuitem", { name: "Delete" }).click();
  // While the dialog is open the page is aria-hidden, so wait for the server rather than for the card to vanish.
  const [response] = await Promise.all([
    page.waitForResponse((r) => r.request().method() === "DELETE" && r.url().includes("/api/ads/")),
    page.getByRole("button", { name: "Delete ad" }).click(),
  ]);
  expect(response.status()).toBe(200);
  await expect(page.getByRole("alertdialog")).toBeHidden();
  await expect(card(page, `${PREFIX} Doomed upload`)).toHaveCount(0);

  expect(await r2Exists(version.video_key)).toBe(false);
  const { data } = await service.from("ads").select("id").eq("id", ad.id);
  expect(data).toEqual([]);
  const { data: files } = await service.storage.from("frames").list("thumbs", { search: `${version.id}.jpg` });
  expect(files).toEqual([]);
});

test("cancelling during the upload leaves nothing visible", async ({ page }) => {
  await page.route(/r2\.cloudflarestorage\.com/, async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 3000));
    await route.abort().catch(() => {});
  });
  await uploadNewAd(page, `${PREFIX} Cancelled`);
  await expect(dialog(page).getByRole("progressbar")).toBeVisible();
  await dialog(page).getByRole("button", { name: "Cancel" }).click();
  await expect(dialog(page).getByRole("button", { name: "Upload", exact: true })).toBeVisible();
  await page.unroute(/r2\.cloudflarestorage\.com/);
  await page.goto(`/?q=${PREFIX}`);
  await expect(card(page, `${PREFIX} Cancelled`)).toHaveCount(0);
});

test.describe("API without a session", () => {
  test.use({ storageState: { cookies: [], origins: [] } });
  const id = "00000000-0000-0000-0000-000000000000";

  test("every route returns 401", async ({ request }) => {
    expect((await request.post("/api/uploads/presign", { data: {} })).status()).toBe(401);
    expect((await request.post("/api/uploads/complete", { data: {} })).status()).toBe(401);
    expect((await request.get(`/api/videos/${id}/url`)).status()).toBe(401);
    expect((await request.delete(`/api/ads/${id}`)).status()).toBe(401);
  });
});

test.describe("API validation", () => {
  const file = { filename: "a.webm", contentType: "video/webm", size: 1000 };

  test("presign rejects other content types, oversize files and bad input", async ({ request }) => {
    const base = { mode: "new", title: `${PREFIX} Rejected`, ...file };
    expect((await request.post("/api/uploads/presign", { data: { ...base, contentType: "application/pdf" } })).status()).toBe(400);
    expect((await request.post("/api/uploads/presign", { data: { ...base, size: (Number(process.env.MAX_UPLOAD_MB) + 1) * 1024 * 1024 } })).status()).toBe(413);
    expect((await request.post("/api/uploads/presign", { data: { ...base, title: "  " } })).status()).toBe(400);
    expect((await request.post("/api/uploads/presign", { data: { mode: "version", adId: "00000000-0000-4000-8000-000000000000", ...file } })).status()).toBe(404);
    const { data } = await service.from("ads").select("id").like("title", `${PREFIX} Rejected%`);
    expect(data).toEqual([]);
  });

  test("presign purges this user's abandoned uploads older than an hour", async ({ request }) => {
    const { userId } = await e2eUser();
    const { data: ad } = await service.from("ads").insert({ title: `${PREFIX} Abandoned`, created_by: userId }).select("id").single();
    const { data: stale } = await service
      .from("versions")
      .insert({
        ad_id: ad!.id,
        number: 1,
        video_key: `videos/${ad!.id}/abandoned.webm`,
        content_type: "video/webm",
        created_by: userId,
        created_at: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
      })
      .select("id")
      .single();

    const res = await request.post("/api/uploads/presign", { data: { mode: "new", title: `${PREFIX} Fresh`, ...file } });
    expect(res.status()).toBe(200);

    await expect.poll(async () => (await service.from("versions").select("id").eq("id", stale!.id)).data?.length).toBe(0);
    await expect.poll(async () => (await service.from("ads").select("id").eq("id", ad!.id)).data?.length).toBe(0);
    expect((await service.from("ads").select("id").eq("title", `${PREFIX} Fresh`)).data).toHaveLength(1);
  });

  test("complete refuses a version whose video was never uploaded", async ({ request }) => {
    const presign = await request.post("/api/uploads/presign", { data: { mode: "new", title: `${PREFIX} Never uploaded`, ...file } });
    const { versionId } = await presign.json();
    const complete = await request.post("/api/uploads/complete", { data: { versionId, durationSec: 5 } });
    expect(complete.status()).toBe(409);
  });

  test("a video url is only issued for finished uploads and supports range requests", async ({ page, request }) => {
    await uploadNewAd(page, `${PREFIX} Playable`);
    await expect(page).toHaveURL(/\?v=1$/);
    const ad = await adByTitle(`${PREFIX} Playable`);
    const res = await request.get(`/api/videos/${ad.versions[0].id}/url`);
    expect(res.status()).toBe(200);
    const { url } = await res.json();
    const ranged = await fetch(url, { headers: { Range: "bytes=0-99" } });
    expect(ranged.status).toBe(206);
    expect((await ranged.arrayBuffer()).byteLength).toBe(100);

    const presign = await request.post("/api/uploads/presign", { data: { mode: "version", adId: ad.id, ...file } });
    const { versionId } = await presign.json();
    expect((await request.get(`/api/videos/${versionId}/url`)).status()).toBe(404);
  });
});


test("a file whose name matches an existing ad offers to upload it as a new version", async ({ page }) => {
  const adId = await seedAd({ title: `${PREFIX} Hook test`, fileName: "hook_test_v1.webm" });
  await openUpload(page);
  await dialog(page).locator("input[type=file]").setInputFiles(namedFixture("hook_test_v2.webm"));

  const notice = dialog(page).getByRole("status");
  await expect(notice).toContainText(`${PREFIX} Hook test`);
  await expect(notice).toContainText("v2");
  // A new ad cannot be created until the question is answered.
  await expect(dialog(page).getByRole("button", { name: "Upload", exact: true })).toBeDisabled();

  await notice.getByRole("button", { name: "Upload as new version" }).click();
  await expect(dialog(page).getByRole("combobox", { name: "Ad", exact: true })).toContainText(`${PREFIX} Hook test`);
  await dialog(page).getByRole("button", { name: "Upload", exact: true }).click();

  await expect(page).toHaveURL(new RegExp(`/ads/${adId}\\?v=2$`));
  const { data } = await service.from("versions").select("number, file_name").eq("ad_id", adId).order("number");
  expect(data).toEqual([
    { number: 1, file_name: "hook_test_v1.webm" },
    { number: 2, file_name: "hook_test_v2.webm" },
  ]);
});

test("Keep as a new ad overrides the duplicate notice and stores the file name", async ({ page }) => {
  await seedAd({ title: `${PREFIX} Founder story` });
  await openUpload(page);
  await dialog(page).locator("input[type=file]").setInputFiles(namedFixture(`${PREFIX} Founder story.webm`));
  await dialog(page).getByRole("status").getByRole("button", { name: "Keep as a new ad" }).click();
  await expect(dialog(page).getByRole("status")).toHaveCount(0);
  await dialog(page).getByRole("textbox", { name: "Title" }).fill(`${PREFIX} Founder story 2`);
  await dialog(page).getByRole("button", { name: "Upload", exact: true }).click();
  await expect(page).toHaveURL(/\?v=1$/);
  const ad = await adByTitle(`${PREFIX} Founder story 2`);
  const { data } = await service.from("versions").select("file_name").eq("ad_id", ad.id).single();
  expect(data!.file_name).toBe(`${PREFIX} Founder story.webm`);
});

test("a file with an unrelated name shows no notice", async ({ page }) => {
  await seedAd({ title: `${PREFIX} Something` });
  await openUpload(page);
  await dialog(page).locator("input[type=file]").setInputFiles(namedFixture("totally different.webm"));
  await expect(dialog(page).getByRole("button", { name: "Upload", exact: true })).toBeEnabled();
  await expect(dialog(page).getByRole("status")).toHaveCount(0);
});
