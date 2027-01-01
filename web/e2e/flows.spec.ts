// Flows walked start to finish that the other checks do not take: what a
// reset forgets, a round that waits for the server, and the theme kept across visits.

import { expect, type Page, test } from "@playwright/test";
import { en } from "../src/core/texts/en.ts";
import { here, open, openReset, untyped, visit } from "./page.ts";

const rounds = async (page: Page) =>
  (await page.request.get("/api/export").then((r) => r.json())).rounds.length as number;

/** loseRound ends a round of Learn whose save does not get through, and goes to Basics, which asks the server for
 * nothing. The server is back once the returned function is called. */
async function loseRound(page: Page) {
  // a round of the first words only: it ends where they do
  await page.route("**/portion", (route) => (route.request().postDataJSON().start ? route.continue() : route.abort()));
  await open(page, "learn");
  await page.route("**/results", (route) => route.abort());
  await page.keyboard.type(await untyped(page), { delay: 40 });
  await expect(page.getByText(en["save.failed"])).toBeVisible();
  await visit(page, "basics");
  await here(page, "Basics");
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
  await panel.getByRole("button", { name: en["data.reset.all"] }).click();
  await expect.poll(() => rounds(page)).toBe(0);
  await expect(page.getByText(en["save.failed"])).toHaveCount(0);
  await page.waitForTimeout(3500); // longer than the page waits before it sends a round again
  expect(await rounds(page)).toBe(0);
});

test("Reset Learn gives one new text", async ({ page }) => {
  await open(page, "learn");
  let texts = 0;
  page.on("request", (r) => {
    if (r.url().endsWith("/portion") && r.postDataJSON().start) texts++;
  });
  await (await openReset(page)).getByRole("button", { name: "Reset Learn" }).click();
  await expect(page.getByText(en["data.erased.learn"])).toBeVisible();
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

test("Reset Learn leaves Reinforce as it is, and Learn is at its start", async ({ page }) => {
  await open(page, "learn");
  const level = async () => (await page.request.get("/api/practice/stats").then((r) => r.json())).standing;
  const had = await level();
  await (await openReset(page)).getByRole("button", { name: en["data.reset.learn"] }).click();
  await expect(page.getByText(en["data.erased.learn"])).toBeVisible();
  // nine letters open, none of them typed
  const way = page.getByRole("list", { name: "9 of 26 letters open" }).getByRole("img");
  await expect(way).toHaveCount(9);
  for (const name of await way.evaluateAll((all) => all.map((el) => el.getAttribute("aria-label"))))
    expect(name, "a letter not typed yet").toMatch(/^[A-Z] 0%$/);
  expect(await level()).toEqual(had);
});
