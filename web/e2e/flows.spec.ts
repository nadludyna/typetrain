// Flows walked start to finish that the other checks do not take: a backup
// going round through the stats' foot, and the theme kept across visits.

import { execFileSync } from "node:child_process";
import { expect, test } from "@playwright/test";

test("a backup goes round: export, reset everything, import it back, and every round is there again", async ({
  page,
}) => {
  const demo = execFileSync("go", ["-C", "..", "run", "./tools/demo"], { encoding: "utf8" });
  await page.goto("/");
  expect((await page.request.post("/api/import", { data: demo })).ok()).toBe(true);
  const before = await page.request.get("/api/export").then((r) => r.json());
  expect(before.rounds.length).toBeGreaterThan(0);

  await page.evaluate(() => {
    localStorage.setItem("tt.checkedIn", "true");
    localStorage.setItem("tt.screen", JSON.stringify("reinforce"));
  });
  await page.reload();
  await page.keyboard.press("Backquote");
  const dialog = page.getByRole("group", { name: "Progress" });
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    dialog.getByRole("button", { name: "Export" }).click(),
  ]);
  const file = await download.path();

  await dialog.getByRole("button", { name: "Reset all" }).click();
  await dialog.getByRole("button", { name: "Reset all" }).click();
  await expect(dialog.getByText("can't undo")).toHaveCount(0);
  await expect.poll(async () => (await page.request.get("/api/export").then((r) => r.json())).rounds).toHaveLength(0);

  await dialog.locator("input[type=file]").setInputFiles(file);
  await expect(page.getByText(`Loaded ${before.rounds.length} rounds.`)).toBeVisible();
  const after = await page.request.get("/api/export").then((r) => r.json());
  expect(after.rounds).toEqual(before.rounds);
});

test("the theme button turns the page light and back, and the choice stays after a reload", async ({ page }) => {
  await page.goto("/");
  const html = page.locator("html");
  await expect(html).not.toHaveAttribute("data-theme", "light");
  await page.getByRole("button", { name: "Switch theme" }).click();
  await expect(html).toHaveAttribute("data-theme", "light");
  await page.reload();
  await expect(html).toHaveAttribute("data-theme", "light");
  await page.getByRole("button", { name: "Switch theme" }).click();
  await expect(html).not.toHaveAttribute("data-theme", "light");
});
