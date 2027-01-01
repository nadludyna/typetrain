// What the specs and look.ts do on the page the same way.

import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { type BrowserContext, expect, type Page, type Request } from "@playwright/test";
import type { LearnResult, LearnStats } from "../src/core/api-types.ts";
import type { Step } from "../src/core/basics.ts";
import { en } from "../src/core/texts/en.ts";

const repo = fileURLToPath(new URL("../..", import.meta.url));
let rounds = "";
/** demo is the file of rounds that tools/demo makes; made once in each worker. */
export function demo() {
  rounds ||= execFileSync("go", ["run", "./tools/demo"], { cwd: repo, encoding: "utf8" });
  return rounds;
}

/** atLevel is the demo's rounds with the last of Reinforce typed at this word level, so the next one is too. */
export function atLevel(level: number) {
  const data = JSON.parse(demo());
  data.rounds.findLast((r: { mode: string }) => r.mode === "practice").level = level;
  return JSON.stringify(data);
}

/** bring imports rounds, the demo's if none are given. An open page shows them after a reload. */
export async function bring(page: Page, data: unknown = demo()) {
  expect((await page.request.post("/api/import", { data })).ok()).toBe(true);
}

/** remember writes what the browser keeps, by its keys without their "tt."; it runs in the page. */
const remember = (kept: Record<string, unknown>) => {
  const stage = kept.screen && kept.screen !== "progress" ? { stage: kept.screen, intro: "" } : {};
  for (const [k, v] of Object.entries({ ...stage, ...kept })) localStorage.setItem(`tt.${k}`, JSON.stringify(v));
};

/** keep sets what the browser keeps before the page loads, again at every load. */
export const keep = (page: Page | BrowserContext, kept: Record<string, unknown>) => page.addInitScript(remember, kept);

/** set changes what the browser keeps; the page reads it after a reload. */
export const set = (page: Page, kept: Record<string, unknown>) => page.evaluate(remember, kept);

/** open shows a screen past the questions of the first visits, with these settings and rounds: the demo's, or "" for none. */
export async function open(
  page: Page,
  screen: "basics" | "learn" | "practice" | "progress",
  kept: Record<string, unknown> = {},
  data: string = demo(),
) {
  await page.goto("/");
  if (data) await bring(page, data);
  await set(page, { checkedIn: true, screen, ...kept });
  await page.reload();
  const shown = { basics: ".board", progress: ".progress, .none" };
  await expect(
    screen === "basics" || screen === "progress" ? page.locator(shown[screen]) : letters(page).first(),
  ).toBeVisible();
}

/** here is that the path in the header says the typist is at this stage. */
export const here = (page: Page, stage: "Basics" | "Learn" | "Reinforce") =>
  expect(page.getByRole("list", { name: en["page.modes"] }).locator("[aria-current=step]")).toHaveText(stage);

/** visit opens the page anew at a stage: the page itself has no way to switch to one. */
export async function visit(page: Page, stage: "basics" | "learn" | "practice") {
  await set(page, { checkedIn: true, screen: stage });
  await page.reload();
  await expect(stage === "basics" ? page.locator(".lesson") : letters(page).first()).toBeVisible();
}

/** toProgress opens Progress from the header, and back leaves it for the stage it was opened at. */
export async function toProgress(page: Page) {
  await page.getByRole("button", { name: en["nav.progress"], exact: true }).click();
  await expect(page.locator("main :is(.progress, h2 + button)")).toBeVisible();
}
export async function back(page: Page) {
  await page.waitForTimeout(500); // the screen changes twice a second at most
  await page.getByRole("button", { name: en["nav.back"], exact: true }).click();
  await expect(page.locator("main :is(.progress, h2 + button)")).toHaveCount(0);
}

/** STEPS are the exercises of Basics, in order. */
export const STEPS: Step[] = ["hands", "ladder", "keys"];

/** atEnd is what the browser keeps at the end of a lap of Basics, with the pace of every lap so far. */
export const atEnd = (...laps: number[]) => ({ basics: { step: "end", round: 0, done: STEPS, laps } });
/** AT_END is the end of a lap fast enough for words. */
export const AT_END = atEnd(41, 66);

/** end is the heading at the end of Basics: the pace of the lap. */
export const end = (page: Page) =>
  page.getByRole("heading", { name: new RegExp(en["basics.end.pace"].replace("{n}", "^\\d+")) });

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

/** start ends the intro before a stage, which has to be there. */
export async function start(page: Page) {
  const go = page.locator(".intro").getByRole("button", { name: en.go });
  await expect(go).toBeVisible();
  await page.waitForTimeout(550); // Enter means something only after a moment
  await page.keyboard.press("Enter");
  await expect(go).toHaveCount(0);
}

/** letters is the letters of the text, spaces too. */
export const letters = (page: Page) => page.locator("[data-text] > span[data-m]");

/** untyped is the text from the caret on. */
export const untyped = async (page: Page) =>
  (await page.locator("[data-text] > span[data-m='0']").allTextContents()).join("");

/** still waits until no animation runs, but for the ones that repeat in place (the bumps of F and J). */
export const still = (page: Page) =>
  expect
    .poll(
      () =>
        page.evaluate(
          () =>
            document
              .getAnimations()
              .filter((a) => a.playState === "running" && a.effect?.getComputedTiming().iterations === 1).length,
        ),
      { timeout: 9000 }, // the pictures before a stage play for six seconds
    )
    .toBe(0);

/** finishes makes the end of the next round the end of Learn: every letter open, the last one mastered. */
export async function finishes(page: Page) {
  await page.route("**/api/learn/results", async (route) => {
    const response = await route.fetch();
    const body: LearnResult = await response.json();
    await route.fulfill({ response, json: { ...body, finished: true } });
  });
  await page.route("**/api/learn/stats", async (route) => {
    const response = await route.fetch();
    const body: LearnStats = await response.json();
    for (const l of body.letters) l.open = l.done = true;
    body.unlocked = body.letters.length;
    await route.fulfill({ response, json: body });
  });
}

/** result is the end of a round, in the place of its text until the typist goes on. */
export const result = (page: Page) => page.locator("[data-result]");

/** text is the round on the screen; it is busy while its words or its save are on their way. */
export const text = (page: Page) => page.locator("section[data-text-block]");

/** goOn begins the next round from the result of the last one: with Enter, once the hands were still. */
export async function goOn(page: Page) {
  await expect(result(page)).toBeVisible();
  await page.waitForTimeout(550);
  await page.keyboard.press("Enter");
  await expect(result(page)).toHaveCount(0);
  await expect(text(page)).toHaveAttribute("aria-busy", "false");
}

/** typeRound types a round to its end, with the words that come and those that come back: until its result, or a card. */
export async function typeRound(page: Page, delay = 40) {
  const over = page.getByRole("status");
  for (let tries = 0; tries < 60 && !(await over.count()); tries++) {
    await page.keyboard.type(await untyped(page), { delay });
    await page.waitForTimeout(100); // the next words, or the round's end, come
  }
  await expect(over).toBeVisible();
}

/** wordsEnd lets only a round's first words come: the round ends where they do, which is sooner. */
export const wordsEnd = (page: Page) =>
  page.route("**/portion", (route) => (route.request().postDataJSON().start ? route.continue() : route.abort()));

/** typeLearn types a round of Learn to its end: until it is sent to the server. */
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

/** foot is the button of the footer: the reset. */
export const foot = (page: Page) => page.locator("[data-reset] > button");

/** openReset opens the reset in the footer: its buttons and the cancel. */
export async function openReset(page: Page) {
  await foot(page).click();
  return page.getByRole("dialog", { name: "Reset" });
}

/** count is how far the round being typed is, under its text: "3 / 25". */
export const count = (page: Page) => page.locator("[data-count]");

/** options is the row over Reinforce's text: the level and the way to the next one. */
export const options = (page: Page) => page.locator("[data-standing]");

/** settings is what the row says of the level: "Level 1", "200 most common words". */
export const settings = (page: Page) =>
  options(page).locator(".here > :not([role=progressbar], .track)").allTextContents();
