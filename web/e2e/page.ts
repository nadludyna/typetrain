// What several specs do on the page the same way.

import type { Page } from "@playwright/test";

/** progress opens the panel of the progress data (export, import, starting over), with the stats on the screen. */
export async function progress(page: Page) {
  await page.getByRole("button", { name: "Progress", exact: true }).click();
  return page.getByRole("group", { name: "Progress" });
}

/** startOver opens the question of starting over: what each of its ways erases. */
export async function startOver(page: Page) {
  await (await progress(page)).getByRole("button", { name: "Start over" }).click();
  return page.getByRole("dialog", { name: "Start over" });
}
