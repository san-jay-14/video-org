import { shotDir } from "./dir";
import { test, type Page } from "@playwright/test";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import { serviceClient } from "../e2e/helpers/supabase";
import { PREFIX, cleanupRows, seedAd, seedCollection, uploadFrame } from "../e2e/helpers/seed";

const SIZES = [
  { name: "1440", width: 1440, height: 900 },
  { name: "1024", width: 1024, height: 768 },
  { name: "390", width: 390, height: 844 },
];

async function shoot(page: Page, size: string, name: string) {
  await page.waitForFunction(() => [...document.images].every((img) => img.complete));
  await page.evaluate(() => Promise.allSettled(document.getAnimations().map((a) => a.finished)));
  await page.screenshot({ path: `${shotDir()}/${size}/${name}.png`, fullPage: true });
}

let collectionId: string;

test.beforeAll(async () => {
  await cleanupRows();
  fs.mkdirSync(".shots", { recursive: true });
  const jpeg = ".shots/thumb.jpg";
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-ss", "2", "-i", "tests/fixtures/sample.webm", "-frames:v", "1", "-vf", "scale=640:-1", jpeg]);
  const bytes = fs.readFileSync(jpeg);
  await uploadFrame(`${PREFIX}/thumb.jpg`, bytes);

  collectionId = await seedCollection(`${PREFIX} Spring launch`);
  await seedCollection(`${PREFIX} Brand`);
  const thumbPath = `${PREFIX}/thumb.jpg`;
  await seedAd({ title: `${PREFIX} Hook test, first three seconds`, status: "in_progress", collectionId, thumbPath });
  await seedAd({ title: `${PREFIX} Founder story with a very long title that must be truncated on one line`, status: "approved", collectionId, thumbPath });
  const offer = await seedAd({ title: `${PREFIX} Offer variant`, status: "idea", thumbPath });
  // Three versions, so this card shows as a stack.
  for (const number of [2, 3]) {
    await serviceClient().from("versions").insert({
      ad_id: offer, number, video_key: `${PREFIX}/stack-${number}.webm`, content_type: "video/webm", thumb_path: thumbPath, ready_at: new Date().toISOString(),
    });
  }
  await seedAd({ title: `${PREFIX} Retargeting cut`, status: "in_progress" });
});

test.afterAll(cleanupRows);

for (const size of SIZES) {
  test.describe(`${size.name}px`, () => {
    test.use({ viewport: { width: size.width, height: size.height } });

    test("library", async ({ page }) => {
      await page.goto(`/?q=${PREFIX}`);
      await page.getByRole("heading", { name: "All ads" }).waitFor();
      await page.locator("img").first().waitFor();
      await shoot(page, size.name, "library");

      await page.getByRole("button", { name: /Actions for .*Hook test/ }).click();
      await page.getByRole("menuitem", { name: "Change status" }).hover();
      await page.getByRole("menuitemradio", { name: "Approved" }).waitFor();
      await shoot(page, size.name, "card-menu");
      await page.keyboard.press("Escape");
      await page.keyboard.press("Escape");

      await page.getByRole("button", { name: /Actions for .*Offer variant/ }).click();
      await page.getByRole("menuitem", { name: "Delete" }).click();
      await page.getByRole("alertdialog").waitFor();
      await shoot(page, size.name, "delete-confirm");
    });

    test("library in 9:16", async ({ page, context }) => {
      await context.addCookies([{ name: "library-ratio", value: encodeURIComponent("9:16"), url: "http://localhost:3100" }]);
      await page.goto(`/?q=${PREFIX}`);
      await page.getByRole("heading", { name: "All ads" }).waitFor();
      await page.locator("img").first().waitFor();
      await shoot(page, size.name, "library-9x16");
    });

    test("collection and filters", async ({ page }) => {
      await page.goto(`/collections/${collectionId}`);
      await page.getByRole("heading", { name: `${PREFIX} Spring launch` }).waitFor();
      await shoot(page, size.name, "collection");
      await page.goto(`/?q=${PREFIX}&status=idea`);
      await page.getByRole("radio", { name: "Ideas", checked: true }).waitFor();
      await shoot(page, size.name, "tab-ideas");
      await page.goto(`/?q=nothing-matches-this`);
      await page.getByText("No ads match your filters.").waitFor();
      await shoot(page, size.name, "no-match");
    });

    test("empty collection", async ({ page }) => {
      const { data } = await (await import("../e2e/helpers/supabase")).serviceClient()
        .from("collections").select("id").eq("name", `${PREFIX} Brand`).single();
      await page.goto(`/collections/${data!.id}`);
      await page.getByText("No ads here yet.").waitFor();
      await shoot(page, size.name, "empty-collection");
    });

    test("new collection field and mobile menu", async ({ page }) => {
      await page.goto("/");
      if (size.width < 1024) {
        await page.getByRole("button", { name: "Open menu" }).click();
        await page.getByRole("button", { name: "New collection" }).click();
      } else {
        await page.getByRole("button", { name: "New collection" }).click();
      }
      await shoot(page, size.name, "sidebar-new-collection");
    });
  });
}

test.describe("login", () => {
  test.use({ storageState: { cookies: [], origins: [] } });
  for (const size of SIZES) {
    test(`${size.name}px`, async ({ page }) => {
      await page.setViewportSize({ width: size.width, height: size.height });
      await page.goto("/login");
      await shoot(page, size.name, "login");
      await page.getByLabel("Email").fill("someone@example.com");
      await page.getByLabel("Password").fill("wrong");
      await page.getByRole("button", { name: "Sign in" }).click();
      await page.locator("form").getByRole("alert").waitFor();
      await shoot(page, size.name, "login-error");
    });
  }
});
