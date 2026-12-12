import { test, expect, type Locator, type Page } from "@playwright/test";
import { hydrated } from "./helpers/hydrated";
import { PREFIX, cleanupRows, seedAd, seedCollection } from "./helpers/seed";
import { serviceClient } from "./helpers/supabase";

const service = serviceClient();
const sidebar = (page: Page) => page.getByRole("navigation", { name: "Library" });
const card = (page: Page, title: string) => page.getByRole("link", { name: new RegExp(title) });

async function openActions(scope: Page | Locator, title: string) {
  const trigger = scope.getByRole("button", { name: `Actions for ${title}` });
  await hydrated(trigger);
  await trigger.click();
}

test.beforeEach(cleanupRows);
test.afterAll(cleanupRows);

test("AC-04 create, rename and delete a collection; its ads survive", async ({ page }) => {
  await page.goto("/");
  await sidebar(page).getByRole("button", { name: "New collection" }).click();
  await page.getByLabel("New collection name").fill(`${PREFIX} Spring`);
  await page.getByLabel("New collection name").press("Enter");
  await expect(page.getByRole("heading", { name: `${PREFIX} Spring` })).toBeVisible();
  await expect(sidebar(page).getByRole("link", { name: new RegExp(`${PREFIX} Spring`) })).toBeVisible();

  const { data: created } = await service.from("collections").select("id").eq("name", `${PREFIX} Spring`);
  expect(created).toHaveLength(1);
  const adId = await seedAd({ title: `${PREFIX} Survivor`, collectionId: created![0].id });

  await openActions(sidebar(page), `${PREFIX} Spring`);
  await page.getByRole("menuitem", { name: "Rename" }).click();
  await page.getByRole("textbox", { name: "Name" }).fill(`${PREFIX} Autumn`);
  await page.getByRole("button", { name: "Rename" }).click();
  await expect(sidebar(page).getByRole("link", { name: new RegExp(`${PREFIX} Autumn`) })).toBeVisible();

  await openActions(sidebar(page), `${PREFIX} Autumn`);
  await page.getByRole("menuitem", { name: "Delete" }).click();
  await expect(page.getByRole("alertdialog")).toContainText("The ads in this collection are kept");
  await page.getByRole("button", { name: "Delete collection" }).click();
  // The page is aria-hidden while the dialog closes, so wait for the dialog before trusting a count of 0.
  await expect(page.getByRole("alertdialog")).toBeHidden();
  await expect(sidebar(page).getByRole("link", { name: new RegExp(`${PREFIX} Autumn`) })).toHaveCount(0);

  await expect
    .poll(async () => (await service.from("ads").select("collection_id").eq("id", adId).single()).data?.collection_id)
    .toBeNull();
  expect((await service.from("collections").select("id").eq("name", `${PREFIX} Autumn`)).data).toEqual([]);
  await page.goto("/");
  await expect(card(page, `${PREFIX} Survivor`)).toBeVisible();
});

test("AC-05 grid shows the right ads per tab, search and collection", async ({ page }) => {
  const collectionId = await seedCollection(`${PREFIX} Brand`);
  await seedAd({ title: `${PREFIX} Idea one`, status: "idea" });
  await seedAd({ title: `${PREFIX} Working one`, status: "in_progress", collectionId });
  await seedAd({ title: `${PREFIX} Done one`, status: "approved", collectionId });
  // An upload that never finished must not show anywhere.
  const { data: pending } = await service.from("ads").insert({ title: `${PREFIX} Pending` }).select("id").single();
  await service.from("versions").insert({
    ad_id: pending!.id,
    number: 1,
    video_key: `${PREFIX}/pending.webm`,
    content_type: "video/webm",
  });

  await page.goto(`/?q=${PREFIX}`);
  await expect(card(page, `${PREFIX} Idea one`)).toBeVisible();
  await expect(card(page, `${PREFIX} Working one`)).toBeVisible();
  await expect(card(page, `${PREFIX} Done one`)).toBeVisible();
  await expect(card(page, `${PREFIX} Pending`)).toHaveCount(0);

  await hydrated(page.getByRole("radio", { name: "Ideas" }));
  await page.getByRole("radio", { name: "Ideas" }).click();
  await expect(page).toHaveURL(/status=idea/);
  await expect(card(page, `${PREFIX} Idea one`)).toBeVisible();
  await expect(card(page, `${PREFIX} Working one`)).toHaveCount(0);

  await page.getByRole("radio", { name: "Approved" }).click();
  await expect(card(page, `${PREFIX} Done one`)).toBeVisible();
  await expect(card(page, `${PREFIX} Idea one`)).toHaveCount(0);

  await page.getByRole("radio", { name: "All" }).click();
  await expect(page).not.toHaveURL(/status=/);
  await page.getByRole("searchbox", { name: "Search ads" }).fill(`${PREFIX} Working`);
  await expect(page).toHaveURL(/q=__e2e__\+Working|q=__e2e__%20Working/);
  await expect(card(page, `${PREFIX} Working one`)).toBeVisible();
  await expect(card(page, `${PREFIX} Done one`)).toHaveCount(0);

  await page.goto(`/collections/${collectionId}`);
  await expect(page.getByRole("heading", { name: `${PREFIX} Brand` })).toBeVisible();
  await expect(card(page, `${PREFIX} Working one`)).toBeVisible();
  await expect(card(page, `${PREFIX} Done one`)).toBeVisible();
  await expect(card(page, `${PREFIX} Idea one`)).toHaveCount(0);
  await expect(sidebar(page).getByRole("link", { name: new RegExp(`${PREFIX} Brand\\s*2`) })).toBeVisible();
});

test("AC-06 rename, status change and move persist after reload", async ({ page }) => {
  const collectionId = await seedCollection(`${PREFIX} Target`);
  await seedAd({ title: `${PREFIX} Mutable`, status: "idea" });
  await page.goto(`/?q=${PREFIX}`);

  await openActions(page, `${PREFIX} Mutable`);
  await page.getByRole("menuitem", { name: "Rename" }).click();
  await page.getByRole("textbox", { name: "Title" }).fill(`${PREFIX} Renamed`);
  await page.getByRole("button", { name: "Rename" }).click();
  await expect(card(page, `${PREFIX} Renamed`)).toBeVisible();

  await openActions(page, `${PREFIX} Renamed`);
  await page.getByRole("menuitem", { name: "Change status" }).click();
  await page.getByRole("menuitemradio", { name: "Approved" }).click();
  await expect(card(page, `${PREFIX} Renamed`)).toContainText("Approved");

  await openActions(page, `${PREFIX} Renamed`);
  await page.getByRole("menuitem", { name: "Move to collection" }).click();
  await page.getByRole("menuitemradio", { name: `${PREFIX} Target` }).click();
  await expect(card(page, `${PREFIX} Renamed`)).toContainText(`${PREFIX} Target`);

  await page.reload();
  const reloaded = card(page, `${PREFIX} Renamed`);
  await expect(reloaded).toContainText("Approved");
  await expect(reloaded).toContainText(`${PREFIX} Target`);
  const { data } = await service.from("ads").select("collection_id").like("title", `${PREFIX} Renamed`).single();
  expect(data!.collection_id).toBe(collectionId);
});

test("deleting an ad removes it from the library", async ({ page }) => {
  await seedAd({ title: `${PREFIX} Doomed` });
  await page.goto(`/?q=${PREFIX}`);
  await openActions(page, `${PREFIX} Doomed`);
  await page.getByRole("menuitem", { name: "Delete" }).click();
  const [response] = await Promise.all([
    page.waitForResponse((r) => r.request().method() === "DELETE" && r.url().includes("/api/ads/")),
    page.getByRole("button", { name: "Delete ad" }).click(),
  ]);
  expect(response.status()).toBe(200);
  await expect(page.getByRole("alertdialog")).toBeHidden();
  await expect(card(page, `${PREFIX} Doomed`)).toHaveCount(0);
});

test("a missing collection shows not found", async ({ page }) => {
  await page.goto("/collections/00000000-0000-0000-0000-000000000000");
  await expect(page.getByRole("heading", { name: "Not found" })).toBeVisible();
});

test("moving an ad to a collection and back to none works, and survives one expired-session response", async ({ page }) => {
  const collectionId = await seedCollection(`${PREFIX} Box`);
  await seedAd({ title: `${PREFIX} Mover` });
  await page.goto(`/?q=${PREFIX}`);

  // The first save is rejected as if the session had expired; the page refreshes it and tries again.
  let rejected = false;
  await page.route(/\/rest\/v1\/ads\?/, (route) => {
    if (route.request().method() === "PATCH" && !rejected) {
      rejected = true;
      return route.fulfill({ status: 401, contentType: "application/json", body: JSON.stringify({ code: "PGRST301", message: "JWT expired" }) });
    }
    return route.continue();
  });

  await openActions(page, `${PREFIX} Mover`);
  await page.getByRole("menuitem", { name: "Move to collection" }).click();
  await page.getByRole("menuitemradio", { name: `${PREFIX} Box` }).click();
  await expect(card(page, `${PREFIX} Mover`)).toContainText(`${PREFIX} Box`);
  expect(rejected).toBe(true);
  const stored = () => service.from("ads").select("collection_id").eq("title", `${PREFIX} Mover`).single();
  expect((await stored()).data!.collection_id).toBe(collectionId);

  await openActions(page, `${PREFIX} Mover`);
  await page.getByRole("menuitem", { name: "Move to collection" }).click();
  await page.getByRole("menuitemradio", { name: "No collection" }).click();
  await expect(card(page, `${PREFIX} Mover`)).toContainText("No collection");
  expect((await stored()).data!.collection_id).toBeNull();
});

test("an ad with several versions shows up to three stacked cards", async ({ page }) => {
  const addVersions = async (adId: string, count: number) => {
    for (let number = 2; number <= count + 1; number++) {
      await service.from("versions").insert({
        ad_id: adId, number, video_key: `${PREFIX}/stack-${adId}-${number}.webm`, content_type: "video/webm", ready_at: new Date().toISOString(),
      });
    }
  };
  await seedAd({ title: `${PREFIX} Single` });
  await addVersions(await seedAd({ title: `${PREFIX} Double` }), 1);
  await addVersions(await seedAd({ title: `${PREFIX} Many` }), 5);
  // A version still uploading doesn't count.
  const pending = await seedAd({ title: `${PREFIX} Pending` });
  await service.from("versions").insert({ ad_id: pending, number: 2, video_key: `${PREFIX}/p.webm`, content_type: "video/webm" });

  await page.goto(`/?q=${PREFIX}`);
  const stack = (title: string) => page.locator("[data-stack]", { has: card(page, title) });
  await expect(stack(`${PREFIX} Many`)).toHaveAttribute("data-stack", "2");
  await expect(stack(`${PREFIX} Double`)).toHaveAttribute("data-stack", "1");
  await expect(page.locator("[data-stack]", { has: card(page, `${PREFIX} Single`) })).toHaveCount(0);
  await expect(page.locator("[data-stack]", { has: card(page, `${PREFIX} Pending`) })).toHaveCount(0);
});

test("the thumbnail shape can be chosen, applies to every card and is remembered", async ({ page }) => {
  await seedAd({ title: `${PREFIX} Shape A` });
  await seedAd({ title: `${PREFIX} Shape B` });
  await page.goto(`/?q=${PREFIX}`);

  const frame = (title: string) => card(page, title).locator("div.relative.overflow-hidden").first();
  const ratioOf = async (title: string) => {
    const box = (await frame(title).boundingBox())!;
    return box.width / box.height;
  };
  expect(await ratioOf(`${PREFIX} Shape A`)).toBeCloseTo(16 / 9, 1);

  const select = page.getByRole("combobox", { name: "Thumbnail shape" });
  await hydrated(select);
  await expect(select).toContainText("16:9");
  await select.click();
  await page.getByRole("option", { name: /9:16/ }).click();
  await expect(select).toContainText("9:16");
  await expect.poll(() => ratioOf(`${PREFIX} Shape A`)).toBeCloseTo(9 / 16, 1);
  expect(await ratioOf(`${PREFIX} Shape B`)).toBeCloseTo(9 / 16, 1);

  // Remembered, and rendered by the server so there is no flash of the other shape.
  await page.reload();
  await expect(page.getByRole("combobox", { name: "Thumbnail shape" })).toContainText("9:16");
  expect(await ratioOf(`${PREFIX} Shape A`)).toBeCloseTo(9 / 16, 1);

  await page.getByRole("combobox", { name: "Thumbnail shape" }).click();
  await page.getByRole("option", { name: /16:9/ }).click();
  await expect.poll(() => ratioOf(`${PREFIX} Shape A`)).toBeCloseTo(16 / 9, 1);
});
