// What the specs and look.ts do on the page the same way.

import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { type BrowserContext, expect, type Page, type Request } from "@playwright/test";
import type { LearnResult, LearnStats, Pair, Portions } from "../src/core/api-types.ts";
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

/** still waits until no animation runs, but for the ones that repeat in place (the bumps of F and J) and the
 * other caret of a check, which goes on until the round is over. */
export const still = (page: Page) =>
  expect
    .poll(() =>
      page.evaluate(
        () =>
          document
            .getAnimations()
            .filter((a) => a.playState === "running" && a.effect?.getComputedTiming().iterations === 1)
            .filter((a) => !(a.effect as KeyframeEffect).target?.matches("[data-rival]")).length,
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

/** finishes makes the end of the next round the end of Learn: every letter open, the last one mastered. */
export async function finishes(page: Page) {
  await page.route("**/api/learn/results", async (route) => {
    const response = await route.fetch();
    const body: LearnResult = await response.json();
    await route.fulfill({ response, json: { ...body, finished: true } });
  });
  await page.route("**/api/learn/stats?*", async (route) => {
    const response = await route.fetch();
    const body: LearnStats = await response.json();
    for (const l of body.letters) l.open = l.done = true;
    body.unlocked = body.letters.length;
    await route.fulfill({ response, json: body });
  });
}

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

/** learnt is the accuracy of the last round of Learn, in the line under its text. */
export const learnt = (page: Page) => page.locator("[data-tempo=last] [data-accuracy]");

/** typeLearn types a round of Learn to its end: until it is sent to the server, which takes none over 400 wpm. */
export async function typeLearn(page: Page, { delay = 45, wrongAt = -1 } = {}) {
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

/** count is how far the round being typed is, under its text: "3 / 30", "12 s". */
export const count = (page: Page) => page.locator("[data-count]");

/** options is the row over Reinforce's text with what its rounds are made of. */
export const options = (page: Page) => page.locator(".options");

/** picked is the options in use: "top 200 words", "30 words", and the goal once there is one. */
export async function picked(page: Page) {
  const names = await options(page)
    .getByRole("radio", { checked: true })
    .evaluateAll((all) => all.map((el) => el.getAttribute("aria-label")));
  const goal = options(page).locator("[data-goal]");
  return (await goal.count()) ? [...names, `goal ${await goal.textContent()}`] : names;
}

/** pick puts these options in use: "top 500 words", "15 seconds", "goal 40". */
export async function pick(page: Page, ...names: string[]) {
  for (const name of names) {
    const goal = /^goal (\d+)$/.exec(name)?.[1];
    if (!goal) {
      await options(page).getByRole("radio", { name, exact: true }).click();
      await expect(options(page).getByRole("radio", { name, exact: true })).toBeChecked();
      continue;
    }
    const now = async () => Number(await options(page).locator("[data-goal]").textContent());
    for (let i = 0; i < 20 && (await now()) !== Number(goal); i++)
      await options(page)
        .getByRole("button", { name: (await now()) < Number(goal) ? "+" : "−", exact: true })
        .click();
    expect(await now()).toBe(Number(goal));
  }
}
