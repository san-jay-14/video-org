import { expect, type Locator } from "@playwright/test";

/**
 * The page is server-rendered, so a control can be visible before React has attached to it and a click on it is lost.
 * Wait until React has attached to the element before using it.
 */
export async function hydrated(locator: Locator) {
  await expect
    .poll(() => locator.evaluate((el) => Object.keys(el).some((key) => key.startsWith("__reactProps"))))
    .toBe(true);
}
