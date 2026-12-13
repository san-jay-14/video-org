import { test as setup, expect } from "@playwright/test";

setup("log in as the e2e user", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill(process.env.E2E_EMAIL!);
  await page.getByLabel("Password").fill(process.env.E2E_PASSWORD!);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL("/");
  await page.context().storageState({ path: ".auth/e2e.json" });
  // The light screenshots start from a stored light theme, because a first visit is dark.
  await page.evaluate(() => localStorage.setItem("theme", "light"));
  await page.context().storageState({ path: ".auth/e2e-light.json" });
});
