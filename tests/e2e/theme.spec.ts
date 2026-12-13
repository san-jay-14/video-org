import { test, expect } from "@playwright/test";
import { hydrated } from "./helpers/hydrated";

const html = (page: import("@playwright/test").Page) => page.locator("html");

async function chooseTheme(page: import("@playwright/test").Page, name: "Light" | "Dark" | "System") {
  const trigger = page.getByRole("button", { name: "Account menu" });
  await hydrated(trigger);
  await trigger.click();
  await page.getByRole("menuitemradio", { name }).click();
  // The next click on the trigger would close a menu that is still closing.
  await expect(page.getByRole("menu")).toBeHidden();
}

test("a first visit is dark, whatever the operating system prefers", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/");
  await expect(html(page)).toHaveClass(/dark/);
});

test("the theme can be switched from the account menu and is remembered", async ({ page }) => {
  // Start from light; once a choice is stored the script leaves it alone.
  await page.addInitScript(() => {
    if (!localStorage.getItem("theme")) localStorage.setItem("theme", "light");
  });
  await page.goto("/");
  await expect(html(page)).not.toHaveClass(/dark/);
  const lightBackground = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);

  await chooseTheme(page, "Dark");
  await expect(html(page)).toHaveClass(/dark/);
  // Colours change through a transition, so the new value is not there in the same frame.
  await expect
    .poll(() => page.evaluate(() => getComputedStyle(document.body).backgroundColor))
    .not.toBe(lightBackground);

  // Applied before first paint on a fresh load, and kept across pages.
  await page.reload();
  await expect(html(page)).toHaveClass(/dark/);
  await page.getByRole("button", { name: "Account menu" }).click();
  await expect(page.getByRole("menuitemradio", { name: "Dark" })).toBeChecked();
  await page.keyboard.press("Escape");

  await chooseTheme(page, "Light");
  await expect(html(page)).not.toHaveClass(/dark/);
  await page.reload();
  await expect(html(page)).not.toHaveClass(/dark/);
});

test("System follows the operating system, live", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/");
  await expect(html(page)).toHaveClass(/dark/);

  await chooseTheme(page, "Light");
  await expect(html(page)).not.toHaveClass(/dark/);
  await chooseTheme(page, "System");
  await expect(html(page)).toHaveClass(/dark/);

  await page.emulateMedia({ colorScheme: "light" });
  await expect(html(page)).not.toHaveClass(/dark/);
});

test("the first paint already has the stored theme, so there is no flash", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("theme", "dark"));
  await page.route("**/*", (route) => route.continue());
  await page.goto("/", { waitUntil: "commit" });
  // The inline script runs while the document is still parsing, before any body content paints.
  await expect.poll(() => page.evaluate(() => document.documentElement.classList.contains("dark"))).toBe(true);
});
