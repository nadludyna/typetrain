// Flows walked start to finish that the other checks do not take: a backup
// going round through the footer, what a reset forgets, a round that
// waits for the server, and the theme kept across visits.

import { expect, type Page, test } from "@playwright/test";
import type { LearnStats } from "../src/core/api-types.ts";
import { en } from "../src/core/texts/en.ts";
import { foot, open, openReset, untyped } from "./page.ts";

test("a backup goes round: export, reset everything, import it back, and every round is there again", async ({
  page,
}) => {
  await open(page, "practice");
  const before = await page.request.get("/api/export").then((r) => r.json());
  expect(before.rounds.length).toBeGreaterThan(0);
  const [download] = await Promise.all([page.waitForEvent("download"), foot(page, "Save progress").click()]);
  const file = await download.path();

  const panel = await openReset(page);
  await panel.getByRole("button", { name: "Reset all" }).click();
  await expect(panel).toHaveCount(0);
  await expect.poll(async () => (await page.request.get("/api/export").then((r) => r.json())).rounds).toHaveLength(0);
  // the page knows it before the backup goes back in
  await expect(foot(page, "Save progress")).toBeDisabled();

  await page.locator("[data-progress] input[type=file]").setInputFiles(file);
  await expect(page.getByText(`Loaded ${before.rounds.length} rounds.`)).toBeVisible();
  const after = await page.request.get("/api/export").then((r) => r.json());
  expect(after.rounds).toEqual(before.rounds);
});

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

test("a letter opened by a round that was sent later is said, as it had no card", async ({ page }) => {
  const back = await loseRound(page);
  let opened = "";
  await page.route("**/api/learn/stats?*", async (route) => {
    const response = await route.fetch();
    const s: LearnStats = await response.json();
    const next = s.letters[s.unlocked];
    if (next) next.open = true;
    opened = next?.char.toUpperCase() ?? "";
    await route.fulfill({ response, json: { ...s, unlocked: s.unlocked + 1 } });
  });
  await back();
  const said = page.getByText(/^New letter: [A-Z]\. (Left|Right) \w+ finger\.$/);
  await expect(said).toBeVisible({ timeout: 8000 });
  await expect(said).toContainText(`: ${opened}.`);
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

test("Reset all forgets the letter picked in Learn, with one new text", async ({ page }) => {
  await open(page, "learn", { learnPick: "e" });
  const key = page.getByRole("button", { name: /^E\b/ }); // on the way of letters
  await expect(key).toHaveAttribute("aria-pressed", "true");
  let texts = 0;
  page.on("request", (r) => {
    if (r.url().endsWith("/portion") && r.postDataJSON().start) texts++;
  });
  await (await openReset(page)).getByRole("button", { name: "Reset all" }).click();
  await expect(key).toHaveAttribute("aria-pressed", "false");
  expect(await page.evaluate(() => localStorage.getItem("tt.learnPick"))).toBe('""');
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

test("Reset Learn leaves Practice as it is: its keys, its numbers and the text in front of you", async ({ page }) => {
  await open(page, "practice");
  const words = () => page.locator("[data-text] > span").allTextContents();
  /** times is how long each letter takes, as its key says */
  const times = () =>
    page
      .locator("[data-key]")
      .evaluateAll((keys) =>
        keys.map((k) => /^[A-Z]\. \d+ ms\./.exec(k.getAttribute("aria-label") ?? "")?.[0] ?? "").filter(Boolean),
      );
  /** numbers is what stands before a round: the newest day's speed and accuracy, and the goal */
  const numbers = () => page.locator("[data-speed], [data-accuracy], [data-goal]").allTextContents();
  await page.waitForTimeout(700); // the numbers have run up
  const had = { words: await words(), times: await times(), numbers: await numbers() };
  expect(had.words.length).toBeGreaterThan(50);
  expect(had.times.length).toBeGreaterThan(20);
  expect(had.numbers).toHaveLength(3);

  const panel = await openReset(page);
  await expect(panel.getByText(en["data.confirmLearn"])).toBeVisible();
  const read = page.waitForResponse((r) => r.url().includes("/api/practice/stats"));
  await panel.getByRole("button", { name: "Reset Learn" }).click();
  await read;
  await expect(panel).toHaveCount(0);
  await expect
    .poll(async () => (await page.request.get("/api/learn/stats").then((r) => r.json())).history.count)
    .toBe(0);
  await page.waitForTimeout(700); // a new text or an empty key would have come by now
  expect({ words: await words(), times: await times(), numbers: await numbers() }).toEqual(had);

  // Learn itself is at its start: six letters open, none of them typed
  await page.getByRole("button", { name: "Learn", exact: true }).click();
  await expect(page.locator(".board .cap.open")).toHaveCount(6);
  const way = page.getByRole("list", { name: "6 of 26 letters open" }).getByRole("button");
  await expect(way).toHaveCount(6);
  for (const name of await way.evaluateAll((all) => all.map((el) => el.getAttribute("aria-label"))))
    expect(name, "a letter with no level yet").toMatch(/^[A-Z]$/);
});
