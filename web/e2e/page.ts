// What several specs do on the page the same way.

import { expect, type Page } from "@playwright/test";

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

/** bar is the space bar: it counts a round, and before the first key of one in Practice it opens the round's settings. */
export const bar = (page: Page) => page.locator('[data-key=" "]');

/** pick turns the keys over to the settings of Practice's round, clicks these keys and turns them back. */
export async function pick(page: Page, ...names: string[]) {
  await expect(bar(page)).toHaveAccessibleName(/Round settings$/);
  await bar(page).click();
  await expect(bar(page)).toHaveAccessibleName("done"); // the board has begun to turn over
  const board = page.getByRole("region", { name: "Keyboard" });
  for (const name of names) {
    const key = board.getByRole("button", { name, exact: true });
    await key.click();
    await expect(key).toHaveAttribute("aria-pressed", "true");
  }
  await page.keyboard.press("Escape");
  await expect(bar(page)).toHaveAccessibleName(/Round settings$/);
}
