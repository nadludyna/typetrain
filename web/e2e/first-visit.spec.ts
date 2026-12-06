// The first visit: the logo, the guide, and that neither comes back.

import { expect, test } from "@playwright/test";

test("first visit: the logo comes in, a key skips it, the guide goes part by part, and neither comes back", async ({
  page,
}) => {
  await page.goto("/");
  const cover = page.getByTestId("intro");
  await expect(cover).toBeVisible();
  await page.keyboard.press("x"); // skips the logo; types nothing into the lesson
  const guide = page.getByRole("dialog", { name: "Three modes" });
  await expect(guide).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog", { name: "Language and theme" })).toBeVisible();
  await page.keyboard.press("ArrowLeft");
  await expect(guide).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.locator("main p[aria-label]")).toHaveAttribute("aria-label", "fj");
  await page.reload();
  await expect(page.getByRole("heading", { name: "Index fingers on F and J" })).toBeVisible();
  await expect(cover).toHaveCount(0);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  // settings play the guide again
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Replay guide" }).click();
  await expect(guide).toBeVisible();
});

test("the guide's light stays whole inside the window on every step", async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto("/");
  await page.keyboard.press("x"); // skips the logo
  const light = page.locator("[data-guide='light']");
  const RING = 2;
  for (let step = 1; step <= 5; step++) {
    await expect(page.getByRole("dialog")).toContainText(`step ${step} of 5`);
    // the light glides to its part: measured once it has landed
    await page.evaluate(() =>
      Promise.all(
        document
          .getAnimations()
          .filter((a) => a.effect?.getComputedTiming().iterations !== Number.POSITIVE_INFINITY)
          // an animation cut short by the next one rejects; it has stopped moving all the same
          .map((a) => a.finished.catch(() => undefined)),
      ).then(() => undefined),
    );
    const b = await light.boundingBox();
    const room = b ? Math.min(b.x, b.y, 1366 - b.x - b.width, 768 - b.y - b.height) : -1;
    expect(room, `step ${step}: the ring's room to the window's edge`).toBeGreaterThanOrEqual(RING);
    await page.keyboard.press("ArrowRight");
  }
});
