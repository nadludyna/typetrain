// Flows walked start to finish that the other checks do not take: what a
// reset forgets, a round that waits for the server, and the theme kept across visits.

import { expect, type Page, test } from "@playwright/test";
import { en } from "../src/core/texts/en.ts";
import { open, openReset, untyped } from "./page.ts";

const rounds = async (page: Page) =>
  (await page.request.get("/api/export").then((r) => r.json())).rounds.length as number;

/** loseRound ends a round of Practice whose save does not get through, and goes to Basics, which asks the server for
 * nothing. The server is back once the returned function is called. */
async function loseRound(page: Page) {
  // a round of the first words only: it ends where they do
  await page.route("**/portion", (route) => (route.request().postDataJSON().start ? route.continue() : route.abort()));
  await open(page, "practice");
  await page.route("**/results", (route) => route.abort());
  await page.keyboard.type(await untyped(page), { delay: 40 });
  await expect(page.getByText(en["save.failed"])).toBeVisible();
  await page.keyboard.press("Alt+1");
  await expect(page.getByRole("button", { name: "Basics", exact: true })).toHaveAttribute("aria-current", "page");
  return () => page.unroute("**/results");
}

test("a round that waits for the server goes once it is back, on Basics too", async ({ page }) => {
  const back = await loseRound(page);
  const before = await rounds(page);
  await back();
  await expect(page.getByText(en["save.done"], { exact: true })).toBeVisible({ timeout: 8000 });
  expect(await rounds(page)).toBe(before + 1);
  await expect(page.getByText(en["save.failed"])).toHaveCount(0);
});

test("Reset all erases a round that waits for the server too", async ({ page }) => {
  const back = await loseRound(page);
  const panel = await openReset(page);
  await back();
  await panel.getByRole("button", { name: "Reset all" }).click();
  await expect.poll(() => rounds(page)).toBe(0);
  await expect(page.getByText(en["save.failed"])).toHaveCount(0);
  await page.waitForTimeout(3500); // longer than the page waits before it sends a round again
  expect(await rounds(page)).toBe(0);
});

test("Reset all gives Learn one new text", async ({ page }) => {
  await open(page, "learn");
  let texts = 0;
  page.on("request", (r) => {
    if (r.url().endsWith("/portion") && r.postDataJSON().start) texts++;
  });
  await (await openReset(page)).getByRole("button", { name: "Reset all" }).click();
  await expect.poll(() => rounds(page)).toBe(0);
  await page.waitForTimeout(800);
  expect(texts).toBe(1);
});

test("the theme button turns the page light and back, and the choice stays after a reload", async ({ page }) => {
  await page.goto("/");
  const html = page.locator("html");
  await expect(html).not.toHaveAttribute("data-theme", "light");
  await page.getByRole("button", { name: /theme$/ }).click();
  await expect(html).toHaveAttribute("data-theme", "light");
  await page.reload();
  await expect(html).toHaveAttribute("data-theme", "light");
  await page.getByRole("button", { name: /theme$/ }).click();
  await expect(html).not.toHaveAttribute("data-theme", "light");
});

test("Reset Reinforce begins its levels again and leaves Learn as it is", async ({ page }) => {
  await open(page, "practice");
  const learnt = await page.request.get("/api/learn/stats").then((r) => r.json());
  await expect(page.locator("[data-level]")).not.toHaveText("Level 1");
  await expect((await openReset(page)).getByRole("button", { name: "Reset Learn" })).toHaveCount(0); // the other mode's way is there
  await page.locator("#reset").getByRole("button", { name: "Reset Reinforce" }).click();
  await expect(page.getByText(en["data.erased.practice"])).toBeVisible();
  await expect(page.locator("[data-level]")).toHaveText("Level 1");
  const after = await page.request.get("/api/learn/stats").then((r) => r.json());
  expect(after.letters).toEqual(learnt.letters);
  expect(after.history.count).toBe(learnt.history.count);
});

test("Reset Learn leaves Practice as it is: its numbers and the text in front of you", async ({ page }) => {
  await open(page, "practice");
  const words = () => page.locator("[data-text] > span").allTextContents();
  /** numbers is what stands over and under the round: its speed, and the level */
  const numbers = () => page.locator("[data-speed], [data-level]").allTextContents();
  await page.keyboard.type((await untyped(page)).slice(0, 4), { delay: 60 }); // a round begun waits in its mode
  await page.waitForTimeout(700); // the numbers have run up
  const had = { words: await words(), numbers: await numbers() };
  expect(had.words.length).toBeGreaterThan(50);
  expect(had.numbers).toHaveLength(2);

  await page.keyboard.press("Alt+2");
  await expect(page.locator("[data-letters]")).toBeVisible();
  const panel = await openReset(page);
  await expect(panel.getByText(en["data.erases.learn"])).toBeVisible();
  const read = page.waitForResponse((r) => r.url().includes("/api/practice/stats"));
  await panel.getByRole("button", { name: "Reset Learn" }).click();
  await read;
  await expect(panel).toHaveCount(0);
  await expect
    .poll(async () => (await page.request.get("/api/learn/stats").then((r) => r.json())).history.count)
    .toBe(0);
  await page.keyboard.press("Alt+3");
  await expect(page.locator("[data-level]")).toBeVisible();
  await page.waitForTimeout(700); // a new text or an empty key would have come by now
  expect({ words: await words(), numbers: await numbers() }).toEqual(had);

  // Learn itself is at its start: six letters open, none of them typed
  await page.getByRole("button", { name: "Learn", exact: true }).click();
  await expect(page.locator(".board .cap.open")).toHaveCount(6);
  const way = page.getByRole("list", { name: "6 of 26 letters open" }).getByRole("img");
  await expect(way).toHaveCount(6);
  for (const name of await way.evaluateAll((all) => all.map((el) => el.getAttribute("aria-label"))))
    expect(name, "a letter not typed yet").toMatch(/^[A-Z] 0%$/);
});
