// The row over Reinforce's text, with the word level and the speed goal that the rounds move, and what a small window or
// another language does to it.

import { expect, type Page, test } from "@playwright/test";
import { en } from "../src/core/texts/en.ts";
import { pl } from "../src/core/texts/pl.ts";
import { ru } from "../src/core/texts/ru.ts";
import { full } from "./full.ts";
import { layoutProblems } from "./layout.ts";
import { atLevel, count, demo, lastRound, letters, options, settings, open as show, still, untyped } from "./page.ts";

/** open opens Reinforce on the demo's rounds. */
const open = (page: Page, kept: Record<string, unknown> = {}, data?: string) => show(page, "practice", kept, data);

const typed = (page: Page) => page.locator("[data-text] > span:not([data-m='0'])");
const text = async (page: Page) => (await letters(page).allTextContents()).join("");
const goal = (page: Page) => options(page).locator("[data-goal]");
const press = async (page: Page, ...keys: string[]) => {
  for (const key of keys) await page.keyboard.press(key);
};

/** firstRounds is the demo's first n rounds of Reinforce, at the last word level: the next round moves it no further. */
function firstRounds(n: number) {
  const data = JSON.parse(demo());
  data.rounds = data.rounds.filter((r: { mode: string }) => r.mode === "practice").slice(0, n);
  expect(data.rounds).toHaveLength(n);
  for (const r of data.rounds) r.level = 10;
  return JSON.stringify(data);
}

/** places is where the parts of the screen are: the parts of the row, the text, the line under it and the board. */
const places = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll(".options > span, [data-text-window], [data-pace], [data-board]")].map((el) => {
      const { left, top, right, bottom } = el.getBoundingClientRect();
      return [left, top, right, bottom];
    }),
  );

/** stays checks that all of them are where they were, to half a pixel. */
async function stays(page: Page, before: number[][], when?: string) {
  const now = await places(page);
  expect(now, when).toHaveLength(before.length);
  const moved = now.filter((box, i) => box.some((v, side) => Math.abs(v - (before[i]?.[side] ?? 0)) > 0.5));
  expect(moved, when).toEqual([]);
}

test("the row says the level and the goal, and has nothing to press", async ({ page }) => {
  await open(page, { level: 7, words: 60, kind: "chase" }); // as an older page kept them
  expect(await settings(page)).toEqual(["500 most common words", "goal 30"]);
  await expect(options(page)).toHaveText("500 most common words goal 30 wpm");
  await expect(options(page).locator("button, input, a, [tabindex]")).toHaveCount(0);
});

test("nothing of the row moves or fades while a round is typed", async ({ page }) => {
  await open(page);
  await still(page);
  const before = await places(page);
  await page.keyboard.type((await untyped(page)).slice(0, 6), { delay: 40 });
  await page.waitForTimeout(600);
  await expect(options(page)).toHaveCSS("opacity", "1");
  await stays(page, before);
});

test("the space bar opens nothing: before a round it does nothing, and in a round it is a letter", async ({ page }) => {
  await open(page);
  const space = page.locator('[data-key=" "]');
  await expect(space).toHaveRole("img");
  const before = await text(page);
  const at = await places(page);
  await press(page, "Space");
  await space.click();
  await page.waitForTimeout(600);
  expect(await text(page)).toBe(before);
  await stays(page, at);
  await expect(typed(page)).toHaveCount(0);
  await expect(page.locator("body")).toBeFocused();
  const word = before.split(" ")[0] ?? "";
  await page.keyboard.type(word, { delay: 40 });
  await page.waitForTimeout(900); // however long after the letter before it
  await press(page, "Space");
  await expect(typed(page)).toHaveCount(word.length + 1);
  await expect(count(page)).toHaveText("1 / 30");
});

test("the goal is there only when the first rounds have measured it, and nothing else on the page moves for it", async ({
  page,
}) => {
  await open(page, {}, "");
  await expect(goal(page)).toHaveCount(0);
  await open(page, {}, firstRounds(2));
  await expect(goal(page)).toHaveCount(0);
  const parts = () =>
    page
      .locator("[data-text-window], [data-pace], [data-board]")
      .evaluateAll((all) => all.map((el) => el.getBoundingClientRect().toJSON()));
  const before = await parts();
  // the third round is the last one that measures
  while (!(await lastRound(page).isVisible())) {
    await page.keyboard.type(await untyped(page), { delay: 40 });
    await page.waitForTimeout(100);
  }
  await expect(goal(page)).toBeVisible();
  const { goal: set } = await page.request.get("/api/practice/stats").then((r) => r.json());
  await expect(goal(page)).toHaveText(`${set}`);
  expect(await parts()).toEqual(before);
});

test("Enter held on a button counts once, and hammered it changes no key and no word more than twice a second", async ({
  page,
}) => {
  await open(page);
  await page.waitForTimeout(700);
  const hide = page.getByRole("button", { name: /the keyboard$/ });
  /** changes is when the button got another name while Enter was held on it, or tapped, in ms. */
  const changes = async (tapped: boolean) => {
    await page.waitForTimeout(600);
    await press(page, "Shift+Tab");
    await hide.focus();
    await hide.evaluate((el) => {
      const w = window as unknown as { at: number[]; watch?: MutationObserver };
      w.watch?.disconnect();
      w.at = [];
      let last = el.ariaLabel;
      w.watch = new MutationObserver(() => {
        if (el.ariaLabel !== last) w.at.push(performance.now());
        last = el.ariaLabel;
      });
      w.watch.observe(el, { attributeFilter: ["aria-label"] });
    });
    for (let i = 0; i < 31; i++) {
      await page.keyboard.down("Enter");
      if (tapped) await page.keyboard.up("Enter");
      await page.waitForTimeout(30);
    }
    if (!tapped) await page.keyboard.up("Enter");
    await page.waitForTimeout(600); // the last change has come
    return page.evaluate(() => (window as unknown as { at: number[] }).at);
  };
  expect(await changes(false), "held").toHaveLength(1);
  const at = await changes(true);
  expect(at.length, "tapped").toBeGreaterThan(1);
  expect(Math.min(...at.slice(1).map((t, i) => t - (at[i] ?? 0))), "tapped").toBeGreaterThan(400);
});

/** rowProblems is what of the row has no room: it stands between the header and the text, inside the window, and its words
 * do not run into each other. */
const rowProblems = (page: Page) =>
  page.evaluate(() => {
    const row = document.querySelector(".options");
    const box = (s: string) => document.querySelector(s)?.getBoundingClientRect() ?? new DOMRect();
    if (!row) return ["no row"];
    const out: string[] = [];
    const words = [...row.querySelectorAll(":scope > span")].map((el) => {
      const range = document.createRange();
      range.selectNodeContents(el);
      return { name: el.textContent, r: range.getBoundingClientRect() };
    });
    const [top, text] = [box("header").bottom, box("[data-text-window]").top];
    for (const [i, { name, r }] of words.entries()) {
      if (r.left < 0 || r.right > innerWidth) out.push(`out of the window: ${name}`);
      if (r.top < top - 1) out.push(`under the header by ${Math.round(top - r.top)} px: ${name}`);
      if (r.bottom > text + 1) out.push(`over the text by ${Math.round(r.bottom - text)} px: ${name}`);
      for (const b of words.slice(i + 1))
        if (
          Math.min(r.right, b.r.right) - Math.max(r.left, b.r.left) > 0 &&
          Math.min(r.bottom, b.r.bottom) - Math.max(r.top, b.r.top) > 1
        )
          out.push(`run into each other: ${name} and ${b.name}`);
    }
    return out;
  });

const SIZES = [
  { width: 1366, height: 768 },
  { width: 1920, height: 1080 },
  { width: 1366, height: 480 },
  { width: 1024, height: 768 },
  { width: 960, height: 540 },
  { width: 840, height: 700 },
  { width: 820, height: 600 },
  { width: 683, height: 384 },
];
for (const [lang, table] of Object.entries({ en, pl, ru }))
  test(`the row has room in every window, before a round and in it (${lang})${full(lang !== "ru")}`, async ({
    page,
  }) => {
    test.slow(); // many windows, one after another
    await open(page, { lang }, atLevel(10)); // the longest words
    const said = async (state: string) => {
      await page.waitForTimeout(750); // the board has changed its size
      const row = await rowProblems(page);
      expect.soft([...row, ...(await page.evaluate(layoutProblems))], state).toEqual([]);
    };
    const keyboard = page.getByRole("region", { name: table["page.keyboard"] });
    for (const size of SIZES) {
      await page.setViewportSize(size);
      const at = `${size.width}×${size.height}`;
      await said(`${at}, before a round`);
      await press(page, "Alt+k");
      await expect(keyboard).toBeHidden();
      await said(`${at}, the keyboard hidden`);
      await press(page, "Alt+k");
      await expect(keyboard).toBeVisible();
      await press(page, (await text(page))[0] ?? "");
      await expect(typed(page)).toHaveCount(1);
      await said(`${at}, in a round`);
      await press(page, "Tab");
      await expect(typed(page)).toHaveCount(0);
      await page.evaluate(() => scrollTo(0, 0));
    }
  });

for (const lang of ["en", "pl", "ru"])
  test(`the row has room in the narrowest windows (${lang})`, async ({ page }) => {
    await open(page, { lang }, atLevel(10));
    // a window of 1280, 1366, 1536 and 1920 px at 400 %, and a tall one
    for (const [width, height] of [
      [320, 270],
      [342, 270],
      [384, 270],
      [480, 270],
      [333, 600],
    ] as const) {
      await page.setViewportSize({ width, height });
      await page.waitForTimeout(150);
      expect.soft(await rowProblems(page), `${width}×${height}`).toEqual([]);
    }
  });

test("a round is of the level and the length the row says", async ({ page }) => {
  await open(page, {}, atLevel(4));
  expect(await settings(page)).toEqual(["top 2k words", "goal 30"]);
  // the round ends where its first words do
  await page.route("**/portion", (route) => (route.request().postDataJSON().start ? route.continue() : route.abort()));
  const sent = page.waitForRequest("**/api/practice/results");
  await page.keyboard.type((await untyped(page)).slice(0, 5), { delay: 40 });
  await expect(count(page)).toHaveText(/^[01] \/ 30$/);
  await page.keyboard.type(await untyped(page), { delay: 40 });
  await expect(lastRound(page)).toBeVisible();
  expect((await sent).postDataJSON()).toMatchObject({ level: 4, length: "words-30", difficulty: "", struck: false });
});
