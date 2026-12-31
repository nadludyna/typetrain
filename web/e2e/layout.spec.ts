// Every screen and layer with a history in it, mid-round and in a pause too,
// at every window size, in both themes and every language, must pass the
// layout check (layout.ts).

import { expect, type Locator, type Page, test } from "@playwright/test";
import type { Portions } from "../src/core/api-types.ts";
import { en, type Key } from "../src/core/texts/en.ts";
import { pl } from "../src/core/texts/pl.ts";
import { ru } from "../src/core/texts/ru.ts";
import { full } from "./full.ts";
import { layoutProblems } from "./layout.ts";
import {
  AT_END,
  atLevel,
  bring,
  end,
  keep,
  letters,
  open,
  options,
  STEPS,
  set,
  still,
  typeLearn,
  typeRound,
  untyped,
  wordsEnd,
} from "./page.ts";

// a laptop, a small laptop, a desktop, and the least room
const LAPTOP = { width: 1366, height: 768 };
const SIZES = [
  LAPTOP,
  { width: 1280, height: 720 },
  { width: 1920, height: 1080 },
  { width: 683, height: 384 }, // a laptop at 200 % zoom
  { width: 500, height: 900 }, // as narrow as Chrome's window gets
];
const THEMES = ["dark", "light"];
const LANGS = { en, pl, ru };
const SCREENS: ("basics" | "learn" | "practice")[] = ["basics", "learn", "practice"];

/** settled waits until every animation that ends has ended, and the keyboard has its size. */
async function settled(page: Page) {
  await still(page);
  // the keyboard's zoom stays the same for a few frames. It follows its place in the frame after (ui/fit.ts), and one
  // that goes on changing, frame after frame, is broken even in the frames it looks right
  await expect
    .poll(
      () =>
        page.evaluate(async () => {
          const zooms = () => [...document.querySelectorAll<HTMLElement>("[style*='zoom']")].map((el) => el.style.zoom);
          const first = zooms().join();
          for (let i = 0; i < 6; i++) {
            await new Promise((r) => requestAnimationFrame(r));
            if (zooms().join() !== first) return false;
          }
          return true;
        }),
      { message: "the zoom settles", timeout: 3000 },
    )
    .toBe(true);
}

async function check(page: Page, state: string) {
  await settled(page);
  // what the page looked like when it was off, should it not settle by itself: in the failure's message, which
  // every reporter prints (CI's github reporter shows no console output)
  let atFirst = "";
  const first = await page.evaluate(layoutProblems);
  if (first.length) {
    const sizes = await page.evaluate(() => {
      const box = (el: Element | null) => el && JSON.stringify(el.getBoundingClientRect().toJSON());
      const region = document.querySelector("main section[aria-label]");
      return {
        zoom: region instanceof HTMLElement ? region.style.zoom : "",
        region: box(region),
        room: region?.parentElement?.clientHeight,
        fonts: [...document.fonts].filter((f) => f.status !== "loaded").map((f) => `${f.family} ${f.status}`),
      };
    });
    atFirst = `; at first ${JSON.stringify(first)}, ${JSON.stringify(sizes)}`;
  }
  // the keyboard is scaled a frame after its place has changed: what is off for good fails
  await expect.poll(() => page.evaluate(layoutProblems), { message: `${state}${atFirst}`, timeout: 3000 }).toEqual([]);
}

for (const size of SIZES) {
  test.describe(`${size.width}×${size.height}`, () => {
    test.use({ viewport: size });
    // the theme moves nothing, so the languages take the two in turn, and each language has both over the sizes
    for (const [n, lang] of Object.keys(LANGS).entries()) {
      const theme = THEMES[(SIZES.indexOf(size) + n) % THEMES.length] ?? "dark";
      // Russian has the longest words
      test(`layout at ${size.width}×${size.height}, ${theme}, ${lang}${full(lang !== "ru")}`, async ({ page }) => {
        await keep(page, { theme, lang });
        await page.goto("/");
        await check(page, "the first visit's question");

        await bring(page);
        for (const screen of SCREENS) {
          await set(page, { checkedIn: true, screen });
          await page.reload();
          await expect(page.getByRole("region", { name: /./ }).first()).toBeVisible();
          await check(page, screen);
          if (screen !== "basics") {
            // mid-round and in a pause, where the row under the text changes its words
            await page.keyboard.type((await untyped(page)).slice(0, 25), { delay: 60 });
            await check(page, `${screen}: typing`);
            await page.waitForTimeout(2600);
            await check(page, `${screen}: a pause`);
            await page.reload(); // the round starts again
            await expect(letters(page).first()).toBeVisible();
            // the level is part of the screen
            if (screen === "practice") await expect(options(page).locator("[data-level]")).toBeVisible();
            await page.keyboard.press("Alt+k");
            await expect(page.locator(".board")).toBeHidden();
            await check(page, `${screen}: the keyboard hidden`);
            await page.keyboard.press("Alt+k");
            await expect(page.locator(".board")).toBeVisible();
            if (size.width >= 1280 && size.height >= 720) {
              // on a laptop, a small one too, the page does not scroll. Read until the keyboard is scaled to its place
              const hidden = () => page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
              await expect.poll(hidden, { message: `${screen}: the page scrolls by` }).toBeLessThanOrEqual(1);
            }
          }
        }
        await page.locator("[data-reset] button").click();
        await expect(page.locator("#reset")).toBeVisible();
        await check(page, "the reset");
      });
    }

    test(`the end of a round is whole at ${size.width}×${size.height} in every language${full(size !== LAPTOP && size.width !== 500)}`, async ({
      page,
    }) => {
      /** through every language, by the header's button */
      const inAll = async (state: string, where: Locator, says: Key) => {
        for (const table of [pl, ru, en]) {
          await page.getByRole("button", { name: /: (en|pl|ru), / }).click();
          await expect(where).toContainText(table[says]);
          await check(page, `${state}, ${table["nav.learn"]}`);
        }
      };
      // with words that had a mistake, and the longest names of what comes next
      await open(page, "learn", {}, "");
      await typeLearn(page, { wrongAt: 2, delay: 40 });
      await typeRound(page);
      await inAll("a round of Learn done", page.getByRole("heading", { level: 1 }), "nav.learn");
      await wordsEnd(page);
      await open(page, "practice", {}, atLevel(9));
      await typeRound(page);
      await inAll("a round of Reinforce done", page.getByRole("heading", { level: 1 }), "nav.practice");
    });
  });
}

// The page's longest words in little room: as narrow as Chrome's window gets, the same at 150 % zoom, and a low window,
// which is a zoomed one.
for (const size of [
  { width: 500, height: 900 },
  { width: 333, height: 600 },
  { width: 640, height: 360 },
]) {
  test(`the first question and Basics are whole at ${size.width}×${size.height} in every language${full(size.width !== 333)}`, async ({
    page,
  }) => {
    await page.setViewportSize(size);
    for (const [lang, table] of Object.entries(LANGS)) {
      const t = (k: Key) => table[k];
      await keep(page, { lang });
      await page.goto("/");
      await expect(page.getByRole("heading", { name: t("checkin.title") })).toBeVisible();
      await check(page, `${lang}: the first question`);
      await page.keyboard.press("1");
      for (const step of STEPS) {
        await expect(page.getByRole("heading", { name: t(`basics.name.${step}`), exact: true })).toBeVisible();
        await check(page, `${lang}: ${step} in Basics`);
        await page.keyboard.press("ArrowRight");
      }
      await set(page, AT_END);
      await page.reload();
      await expect(end(page, table)).toBeVisible();
      await check(page, `${lang}: the end of Basics`);
      await page.evaluate(() => localStorage.clear());
    }
  });
}

// Another browser, or another version of this one, draws the same letters a little wider: a line that has only just room
// here takes a second one there, and pushes what is under it out of the window.
test("the first question and the first lesson are whole where letters come out a little wider", async ({ page }) => {
  await page.setViewportSize({ width: 640, height: 360 });
  for (const [lang, table] of Object.entries(LANGS)) {
    await keep(page, { lang });
    await page.goto("/");
    await expect(page.getByRole("heading", { name: table["checkin.title"] })).toBeVisible();
    await page.evaluate(() => {
      const wider = new CSSStyleSheet();
      wider.replaceSync("* { letter-spacing: 0.2px }");
      document.adoptedStyleSheets = [...document.adoptedStyleSheets, wider];
    });
    await check(page, `${lang}: the first question`);
    await page.keyboard.press("1");
    await expect(page.getByRole("heading", { name: table["basics.name.hands"], exact: true })).toBeVisible();
    await check(page, `${lang}: the first step of Basics`);
    await page.evaluate(() => localStorage.clear());
  }
});

// A larger font in the browser's settings makes the page bigger, so the same window is narrower and lower for it.
test("the first question is whole with a larger font in the browser", async ({ page }) => {
  const client = await page.context().newCDPSession(page);
  await client.send("Page.setFontSizes", { fontSizes: { standard: 24 } });
  for (const [lang, table] of Object.entries(LANGS)) {
    const t = (k: Key) => table[k];
    await keep(page, { lang });
    for (const size of [
      { width: 800, height: 700 },
      { width: 1000, height: 700 },
    ]) {
      await page.setViewportSize(size);
      await page.goto("/");
      await expect(page.getByRole("heading", { name: t("checkin.title") })).toBeVisible();
      await check(page, `${lang}: the first question at ${size.width}×${size.height}`);
    }
  }
});

// The words of a round come by chance, short or long: the text window shows its three lines either way, and every
// word shown is whole. Short is three letters, the shortest Learn's first letters make on average: a round of
// two-letter words is two lines in all, and has no words for a third.
const WORDS = {
  short: ["sea", "sad", "lad", "see", "fed", "add"],
  long: ["understanding", "international", "circumstances", "responsibility"],
};
for (const [kind, words] of Object.entries(WORDS)) {
  test(`every line of the text has words when the words are ${kind}`, async ({ page }) => {
    await page.setViewportSize(LAPTOP);
    await keep(page, { checkedIn: true, screen: "practice" });
    await page.route("**/api/practice/portion", async (route) => {
      const response = await route.fetch();
      const body: Portions = await response.json();
      let n = 0;
      body.words = body.words.map((some) => some.map(() => words[n++ % words.length] ?? ""));
      await route.fulfill({ response, json: body });
    });
    await page.goto("/");
    const text = page.getByRole("region", { name: "Text to type" });
    await expect(text).toHaveAttribute("aria-busy", "false");
    const shown = async () => (await letters(page).allTextContents()).join("").trim().split(" ");
    const holes = async () => (await page.evaluate(layoutProblems)).filter((p) => p.startsWith("hole"));
    await settled(page);
    // through the first line of the text, a word at a time
    for (let typed = 0; typed < 6; typed++) {
      await expect.poll(holes, { message: `${typed} words typed` }).toEqual([]);
      const all = await shown();
      expect(words, "every word shown is whole").toEqual(expect.arrayContaining(all));
      await page.keyboard.type(`${all[typed] ?? ""} `);
    }
    // the last key may have asked for more words: that answer is no longer waited for
    await page.unrouteAll({ behavior: "ignoreErrors" });
  });
}
