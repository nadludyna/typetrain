// Flows walked start to finish that the other checks do not take: a backup
// going round through the stats, what starting over forgets, a round that
// waits for the server, and the theme kept across visits.

import { execFileSync } from "node:child_process";
import { expect, type Page, test } from "@playwright/test";
import type { LearnStats } from "../src/core/api-types.ts";
import { en } from "../src/core/texts/en.ts";
import { progress, startOver } from "./page.ts";

test("a backup goes round: export, reset everything, import it back, and every round is there again", async ({
  page,
}) => {
  await page.goto("/");
  expect((await page.request.post("/api/import", { data: demo() })).ok()).toBe(true);
  const before = await page.request.get("/api/export").then((r) => r.json());
  expect(before.rounds.length).toBeGreaterThan(0);

  await page.evaluate(() => {
    localStorage.setItem("tt.checkedIn", "true");
    localStorage.setItem("tt.screen", JSON.stringify("practice"));
  });
  await page.reload();
  await page.keyboard.press("Backquote");
  const data = await progress(page);
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    data.getByRole("button", { name: "Save to a file" }).click(),
  ]);
  const file = await download.path();

  const panel = await startOver(page);
  await panel.getByRole("button", { name: "Reset all" }).click();
  await expect(panel).toHaveCount(0);
  await expect.poll(async () => (await page.request.get("/api/export").then((r) => r.json())).rounds).toHaveLength(0);
  // the stats say so before the backup goes back in
  await expect(page.getByText("Finish a round and the numbers show up")).toBeVisible();

  await page.locator("[data-progress] input[type=file]").setInputFiles(file);
  await expect(page.getByText(`Loaded ${before.rounds.length} rounds.`)).toBeVisible();
  const after = await page.request.get("/api/export").then((r) => r.json());
  expect(after.rounds).toEqual(before.rounds);
});

/** open opens a mode on a backup's rounds, with the first visit's question answered. */
async function open(page: Page, screen: "learn" | "practice", kept: Record<string, unknown> = {}, data = demo()) {
  await page.goto("/");
  expect((await page.request.post("/api/import", { data })).ok()).toBe(true);
  await page.evaluate(
    (all) => {
      for (const [k, v] of Object.entries(all)) localStorage.setItem(`tt.${k}`, JSON.stringify(v));
    },
    { checkedIn: true, screen, ...kept },
  );
  await page.reload();
  await expect(page.locator("[data-text] > span[data-m]").first()).toBeVisible();
}

const demo = () => execFileSync("go", ["-C", "..", "run", "./tools/demo"], { encoding: "utf8" });
const rounds = async (page: Page) =>
  (await page.request.get("/api/export").then((r) => r.json())).rounds.length as number;

/** loseRound ends a round of Practice whose save does not get through, and goes to Basics, which asks the server for
 * nothing. The server is back once the returned function is called. */
async function loseRound(page: Page) {
  await open(page, "practice", { difficulty: "master" });
  await page.route("**/results", (route) => route.abort());
  const first = await page.locator("[data-text] > span[data-m]").first().textContent();
  await page.keyboard.press(first === "x" ? "z" : "x"); // one mistake ends it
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
  await page.keyboard.press("Alt+3");
  await page.keyboard.press("Backquote");
  const panel = await startOver(page);
  await back();
  await panel.getByRole("button", { name: "Reset all" }).click();
  await expect.poll(() => rounds(page)).toBe(0);
  await expect(page.getByText(en["save.failed"])).toHaveCount(0);
  await page.waitForTimeout(3500); // longer than the page waits before it sends a round again
  expect(await rounds(page)).toBe(0);
});

test("Reset all forgets the letter picked in Learn, with one new text", async ({ page }) => {
  await open(page, "learn", { learnPick: "e" });
  const key = page.locator('[data-key="e"]');
  await expect(key).toHaveAttribute("aria-pressed", "true");
  let texts = 0;
  page.on("request", (r) => {
    if (r.url().endsWith("/portion") && r.postDataJSON().start) texts++;
  });
  await page.keyboard.press("Backquote");
  await (await startOver(page)).getByRole("button", { name: "Reset all" }).click();
  await page.keyboard.press("Escape");
  await expect(key).toHaveAttribute("aria-pressed", "false");
  expect(await page.evaluate(() => localStorage.getItem("tt.learnPick"))).toBe('""');
  await page.waitForTimeout(800);
  expect(texts).toBe(1);
});

test("Learn's stats open on a backup in which the same letter opens twice", async ({ page }) => {
  const file = JSON.parse(demo());
  // as if a backup from before a restart were joined to the one after it
  file.rounds = [...file.rounds.slice(0, 6), ...file.rounds];
  await open(page, "learn", {}, JSON.stringify(file));
  await page.keyboard.press("Backquote");
  await expect(page.getByRole("region", { name: "Learn Stats" })).toBeVisible();
  const opened = await page
    .locator("[data-opened]")
    .evaluateAll((all) => all.map((el) => el.getAttribute("data-opened")));
  expect(opened.length).toBeGreaterThan(3);
  expect(new Set(opened).size).toBe(opened.length);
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

test("Restart Learn leaves Practice as it is: its keys, its numbers and the text in front of you", async ({ page }) => {
  await page.goto("/");
  const demo = execFileSync("go", ["-C", "..", "run", "./tools/demo"], { encoding: "utf8" });
  expect((await page.request.post("/api/import", { data: demo })).ok()).toBe(true);
  await page.evaluate(() => localStorage.setItem("tt.checkedIn", "true"));
  await page.reload();
  await page.getByRole("button", { name: "Practice", exact: true }).click();
  const text = page.getByRole("region", { name: "Text to type" });
  await expect(text).toHaveAttribute("aria-busy", "false");
  await expect(page.locator("[data-text] > span").first()).toBeVisible();
  const words = () => page.locator("[data-text] > span").allTextContents();
  const fills = () =>
    page
      .locator("[data-key]")
      .evaluateAll((keys) => keys.map((k) => `${k.getAttribute("data-key")} ${k.getAttribute("data-fill")}`));
  const had = { words: await words(), fills: await fills() };
  expect(had.words.length).toBeGreaterThan(50);
  expect(had.fills.filter((f) => /^[a-z] (0\.|1|[2-9])/.test(f)).length).toBeGreaterThan(20);

  await page.keyboard.press("Backquote");
  const panel = await startOver(page);
  await expect(panel.getByText("Practice stays")).toBeVisible();
  const read = page.waitForResponse((r) => r.url().includes("/api/practice/stats"));
  await panel.getByRole("button", { name: "Restart Learn" }).click();
  await read;
  await expect(panel).toHaveCount(0);
  await expect
    .poll(async () => (await page.request.get("/api/learn/stats").then((r) => r.json())).history.count)
    .toBe(0);
  await page.keyboard.press("Escape");
  await page.waitForTimeout(700); // a new text or an empty key would have come by now
  expect({ words: await words(), fills: await fills() }).toEqual(had);

  // Learn itself is at its start: six letters open, none of them typed
  await page.getByRole("button", { name: "Learn", exact: true }).click();
  await expect(page.locator("[data-board]")).toContainText("0 / 30");
});
