// The words of Reinforce are chosen while it is typed: a word for a stumble comes to the end of the text, and is seen to.

import { expect, type Page, test } from "@playwright/test";
import type { PortionRequest } from "../src/core/api-types.ts";
import { full } from "./full.ts";
import { atLevel, letters, open, text, untyped } from "./page.ts";

const MANY = atLevel(10); // of so many words some have any two letters
const DELAY = 60; // ms between presses
const FIRST = 12; // words a round opens with, and how many stand ahead later on (src/modes/live.ts)
const AHEAD = 8;

/** word types the next word and its space, with another letter at `wrong`. */
async function word(page: Page, wrong = -1) {
  const [next = ""] = (await untyped(page)).split(" ");
  const typed = [...next].map((c, i) => (i === wrong ? (c === "q" ? "x" : "q") : c)).join("");
  await page.keyboard.type(`${typed} `, { delay: DELAY });
  return next;
}

/** longWord types words until the next one has three letters or more. */
async function longWord(page: Page) {
  while (((await untyped(page)).split(" ")[0] ?? "").length < 3) await word(page);
}

/** places is every letter of the text and where it stands. */
const places = (page: Page) =>
  letters(page).evaluateAll((all) =>
    (all as HTMLElement[]).map((el) => `${el.textContent} ${el.offsetLeft} ${el.offsetTop}`),
  );

/** stumble asks for a word by a wrong second letter, and gives what was asked for and what came. */
async function stumble(page: Page) {
  const came = page.waitForResponse((r) => r.url().endsWith("/portion") && !!r.request().postDataJSON().with);
  const typed = await word(page, 1);
  const response = await came;
  const asked: PortionRequest = response.request().postDataJSON();
  expect(asked.with).toBe(typed.slice(0, 2));
  const [[chosen = ""] = []]: string[][] = (await response.json()).words;
  expect(chosen).toContain(asked.with);
  return { letters: asked.with, chosen };
}

const flying = (page: Page) => page.locator("[data-text-window] .flying");
/** lit is the letters to come that have a finger's colour. */
const lit = async (page: Page) => (await page.locator("[data-text] > span.aim[data-m='0']").allTextContents()).join("");

test("the letters of a stumble go to the end of the text, and a word comes there around them", async ({ page }) => {
  await open(page, "practice", {}, MANY);
  await longWord(page);
  const before = await places(page);
  const { letters: pair, chosen } = await stumble(page);
  await expect(flying(page)).toHaveText(pair);
  await expect(flying(page)).toHaveCount(0);
  expect((await untyped(page)).trim().split(" ").at(-1)).toBe(chosen);
  expect(await lit(page)).toBe(pair);
  // what stood on the page stands where it did, but for the letter typed wrong
  const now = await places(page);
  expect(before.filter((place, i) => place !== now[i])).toHaveLength(1);
});

test("with reduced motion the word for a stumble is there at once", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page, "practice", {}, MANY);
  await longWord(page);
  const { letters: pair } = await stumble(page);
  await expect.poll(() => lit(page)).toBe(pair);
  await expect(flying(page)).toHaveCount(0);
});

test("the word for a stumble keeps its colours while another mode is open, and Tab leaves it behind", async ({
  page,
}) => {
  await open(page, "practice", {}, MANY);
  await longWord(page);
  const { letters: pair } = await stumble(page);
  await page.waitForTimeout(500);
  await page.keyboard.press("Alt+2");
  await expect(page.locator("[data-letters]")).toBeVisible();
  await page.waitForTimeout(500); // modes change twice a second at most
  await page.keyboard.press("Alt+3");
  await expect.poll(() => lit(page)).toBe(pair);
  await word(page);
  await page.keyboard.press("Tab");
  await expect.poll(async () => (await untyped(page)).trim().split(" ").length).toBe(FIRST);
  await expect(text(page)).toHaveAttribute("aria-busy", "false");
  expect(await lit(page)).toBe("");
});

for (const [width, height] of [
  [1366, 768],
  [500, 900],
  [400, 720], // Chrome's narrowest window at 125 % zoom
  [767, 1000],
] as const)
  test(`the words come as others are typed, and a line ends only where the next word has no room, ${width}×${height}${full(width !== 1366 && width !== 500)}`, async ({
    page,
  }) => {
    test.slow(); // a whole round
    await page.setViewportSize({ width, height });
    await open(page, "practice", {}, "");
    const early = () =>
      page.evaluate(() => {
        const pane = document.querySelector("[data-text-window]") as HTMLElement;
        const all = [...document.querySelectorAll<HTMLElement>("[data-text] > span[data-m]")];
        const cell = all[0]?.getBoundingClientRect().width ?? 1;
        const style = getComputedStyle(pane);
        const room = pane.clientWidth - Number.parseFloat(style.paddingLeft) - Number.parseFloat(style.paddingRight);
        const lines: string[] = [];
        for (const [i, el] of all.entries()) {
          if (i === 0 || el.offsetTop > (all[i - 1]?.offsetTop ?? 0)) lines.push("");
          lines.push((lines.pop() ?? "") + el.textContent);
        }
        return lines.slice(1).filter((line, i) => {
          const joined = `${lines[i]?.trimEnd()} ${line.split(" ")[0]}`;
          return joined.length * cell <= room;
        });
      });
    for (let typed = 0; typed < 24; typed++) {
      await expect
        .poll(async () => (await untyped(page)).trim().split(" ").length, { message: `${typed} words typed` })
        .toBeGreaterThanOrEqual(Math.min(AHEAD, 25 - typed));
      expect(await early(), `${typed} words typed`).toEqual([]);
      await word(page, typed % 6 === 5 ? 0 : -1);
    }
  });
