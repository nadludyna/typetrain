// What the specs and look.ts do on the page the same way.

import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { type BrowserContext, expect, type Page, type Request } from "@playwright/test";
import type { LearnResult, Pair, Portions } from "../src/core/api-types.ts";
import type { Step } from "../src/core/basics.ts";
import type { Game } from "../src/core/games.ts";
import { en } from "../src/core/texts/en.ts";

const repo = fileURLToPath(new URL("../..", import.meta.url));
let rounds = "";
/** demo is the file of rounds that tools/demo makes; made once in each worker. */
export function demo() {
  rounds ||= execFileSync("go", ["run", "./tools/demo"], { cwd: repo, encoding: "utf8" });
  return rounds;
}

/** bring imports rounds, the demo's if none are given. An open page shows them after a reload. */
export async function bring(page: Page, data: unknown = demo()) {
  expect((await page.request.post("/api/import", { data })).ok()).toBe(true);
}

/** remember writes what the browser keeps, by its keys without their "tt."; it runs in the page. */
const remember = (kept: Record<string, unknown>) => {
  for (const [k, v] of Object.entries(kept)) localStorage.setItem(`tt.${k}`, JSON.stringify(v));
};

/** keep sets what the browser keeps before the page loads, again at every load. */
export const keep = (page: Page | BrowserContext, kept: Record<string, unknown>) => page.addInitScript(remember, kept);

/** set changes what the browser keeps; the page reads it after a reload. */
export const set = (page: Page, kept: Record<string, unknown>) => page.evaluate(remember, kept);

/** open shows a screen past the questions of the first visits, with these settings and rounds: the demo's, or "" for none. */
export async function open(
  page: Page,
  screen: "basics" | "learn" | "practice",
  kept: Record<string, unknown> = {},
  data: string = demo(),
) {
  await page.goto("/");
  if (data) await bring(page, data);
  await set(page, { checkedIn: true, screen, ...kept });
  await page.reload();
  await expect(screen === "basics" ? page.locator(".board") : letters(page).first()).toBeVisible();
}

/** STEPS are the exercises of Basics, in order. */
export const STEPS: Step[] = ["hands", "wave", "ladder", "words"];

/** GAMES are the mini-games after them, by the keys that open them. */
export const GAMES: [string, Game][] = [
  ["1", "echo"],
  ["2", "rain"],
  ["3", "blind"],
];

/** AT_GAMES is what the browser keeps of a Basics left at the choice of games. */
export const AT_GAMES = { basics: { step: "games", round: 0, done: [] } };

/** choice is the heading over the mini-games to choose from, in the language of the page. */
export const choice = (page: Page, table: Record<"games.title", string> = en) =>
  page.getByRole("heading", { name: table["games.title"], exact: true });

/** howTo opens the page that says how to play a mini-game, from the choice of them, by its key. */
export async function howTo(page: Page, game: Game, table: Record<`games.name.${Game}` | "games.title", string> = en) {
  await expect(choice(page, table)).toBeVisible();
  await page.waitForTimeout(550); // the choice takes no key in its first half second
  await page.keyboard.press(GAMES.find(([, name]) => name === game)?.[0] ?? "");
  await expect(page.getByRole("heading", { name: table[`games.name.${game}`], exact: true })).toBeVisible();
  await expect(page.locator(".steps li")).toHaveCount(3);
}

/** startGame opens a mini-game and begins it with the space bar. */
export async function startGame(page: Page, game: Game, table?: Parameters<typeof howTo>[2]) {
  await howTo(page, game, table);
  await page.keyboard.press("Space");
  await expect(page.locator(".chain, .field, .ask")).toBeVisible();
}

/** exercise is the picture of a round of Basics: its keys, in the order to press them. */
export const exercise = (page: Page) => page.getByRole("region", { name: "Line to type" }).getByRole("img");

/** asked is the keys the round of Basics on the screen asks for. */
export const asked = async (page: Page) =>
  ((await exercise(page).getAttribute("aria-label")) ?? "")
    .split(" ")
    .map((key) => (key === "space" ? " " : key))
    .join("");

/** play types the round of Basics on the screen through, and gives its keys. */
export async function play(page: Page) {
  const keys = await asked(page);
  await page.keyboard.type(keys, { delay: 30 });
  return keys;
}

/** letters is the letters of the text, spaces too. */
export const letters = (page: Page) => page.locator("[data-text] > span[data-m]");

/** untyped is the text from the caret on. */
export const untyped = async (page: Page) =>
  (await page.locator("[data-text] > span[data-m='0']").allTextContents()).join("");

/** still waits until no animation runs, but for the ones that repeat in place (the bumps of F and J). */
export const still = (page: Page) =>
  expect
    .poll(() =>
      page.evaluate(
        () =>
          document
            .getAnimations()
            .filter((a) => a.playState === "running" && a.effect?.getComputedTiming().iterations === 1).length,
      ),
    )
    .toBe(0);

/** opensLetter makes the end of the next rounds open a letter, as the server says it when one is mastered. */
export const opensLetter = (page: Page, letter = "k") =>
  page.route("**/api/learn/results", async (route) => {
    const response = await route.fetch();
    const body: LearnResult = await response.json();
    body.newLetter = letter;
    await route.fulfill({ response, json: body });
  });

/** namePairs makes each new round of Practice bring more of these slow pairs, as the server says it. */
export const namePairs = (page: Page, pairs: () => Pair[]) =>
  page.route("**/api/practice/portion", async (route) => {
    if (!route.request().postDataJSON().start) return route.fallback();
    const response = await route.fetch();
    const body: Portions = await response.json();
    await route.fulfill({ response, json: { ...body, pairs: pairs() } });
  });

/** lastRound is the line under Reinforce's text with the numbers of the last round, until the next one is begun. */
export const lastRound = (page: Page) => page.locator("[data-pace=last]");

/** typeLearn types on in Learn, whose text has no end, until a round is sent to the server. */
export async function typeLearn(page: Page, { delay = 70, wrongAt = -1 } = {}) {
  let sent = false;
  const watch = (r: Request) => {
    sent ||= r.url().endsWith("/api/learn/results");
  };
  page.on("request", watch);
  for (let n = 0; n < 600 && !sent; n++) {
    const next = (await untyped(page))[0];
    if (next) await page.keyboard.press(n === wrongAt ? "x" : next === " " ? "Space" : next);
    await page.waitForTimeout(delay);
  }
  page.off("request", watch);
  expect(sent, "a round of Learn is over").toBe(true);
}

/** foot is a button of the footer. */
export const foot = (page: Page, name: "Save progress" | "Load progress" | "Reset") =>
  page.getByRole("contentinfo").getByRole("button", { name, exact: true });

/** loadFile gives the page a file as "Load progress" does. */
export const loadFile = (page: Page, content: string, name = "backup.json") =>
  page
    .locator("[data-progress] input[type=file]")
    .setInputFiles({ name, mimeType: "application/json", buffer: Buffer.from(content) });

/** openReset opens the reset in the footer: its ways and what each erases. */
export async function openReset(page: Page) {
  await foot(page, "Reset").click();
  return page.getByRole("dialog", { name: "Reset" });
}

/** bar is the space bar: it counts a round, and before the first key of one in Practice it opens the round's settings. */
export const bar = (page: Page) => page.locator('[data-key=" "]');

/** says is what the space bar says, without the name before it of what a press of it opens. */
export const says = (page: Page) => bar(page).locator(".says");

/** sheet is the settings of a round in Practice, on the back of the board. */
export const sheet = (page: Page, table: Record<"settings.open", string> = en) =>
  page.getByRole("region", { name: table["settings.open"], exact: true });

/** picked is the name of every setting in use, in the order of the rows. */
export const picked = (page: Page) =>
  sheet(page)
    .locator("[data-control]")
    .evaluateAll((all) => all.map((el) => el.getAttribute("aria-valuetext") ?? el.getAttribute("aria-label")));

/** pick opens the settings, puts these values in use ("top 500 words", "40 wpm", "15 seconds") and closes them. A word
 * level or a goal is higher than the one before it. */
export async function pick(page: Page, ...names: string[]) {
  await expect(bar(page)).toHaveAccessibleName(/Round settings$/);
  await bar(page).click();
  for (const name of names) {
    const length = sheet(page).getByRole("radio", { name, exact: true });
    if (/^\d+ (word|second)s$/.test(name)) {
      await length.click();
      await expect(length).toBeChecked();
      continue;
    }
    await sheet(page)
      .getByRole("heading", { name: name.endsWith("wpm") ? "Goal" : "Words" })
      .click();
    for (let i = 0; i < 20 && !(await picked(page)).includes(name); i++) await page.keyboard.press("ArrowRight");
    expect(await picked(page)).toContain(name);
  }
  await page.keyboard.press("Escape");
  await expect(sheet(page)).toHaveCount(0);
  await expect(bar(page)).toHaveAccessibleName(/Round settings$/);
}
