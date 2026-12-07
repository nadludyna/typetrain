// Every screen and layer with a history in it, mid-round and in a pause too,
// at every window size, in both themes and every language, must pass the
// layout check (layout.ts).

import { execFileSync } from "node:child_process";
import { expect, type Page, test } from "@playwright/test";
import type { Portions } from "../src/core/api-types.ts";
import { en, type Key } from "../src/core/texts/en.ts";
import { pl } from "../src/core/texts/pl.ts";
import { ru } from "../src/core/texts/ru.ts";
import { layoutProblems } from "./layout.ts";

// a laptop, a small laptop, a desktop, a phone (which shows a round only once a key is pressed on it)
const LAPTOP = { width: 1366, height: 768 };
const SIZES = [
  LAPTOP,
  { width: 1280, height: 720 },
  { width: 1920, height: 1080 },
  { width: 390, height: 844 },
  { width: 683, height: 384 }, // a laptop at 200 % zoom
];
// a phone has a touch screen, and the page reads it so (the "phone" variant in app.css)
const touch = (size: { width: number }) => size.width === 390;
const THEMES = ["dark", "light"];
const LANGS = { en, pl, ru };
const FONTS = ["Geist Mono", "Space Grotesk"];
const SCREENS: ("welcome" | "learn" | "reinforce")[] = ["welcome", "learn", "reinforce"];

let demo = "";
let clean = ""; // Reinforce ends on a clean round: its stats show a clean streak at its record
test.beforeAll(() => {
  demo = execFileSync("go", ["-C", "..", "run", "./tools/demo"], { encoding: "utf8" });
  clean = execFileSync("go", ["-C", "..", "run", "./tools/demo", "-clean"], { encoding: "utf8" });
});

/** settled waits until every animation that ends has ended. */
async function settled(page: Page) {
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          document
            .getAnimations()
            // a looping animation (the key a screen waits for) never ends
            .filter((a) => a.playState === "running" && a.effect?.getComputedTiming().iterations !== Infinity).length,
      ),
    )
    .toBe(0);
  // and the zoom each screen is scaled to its room by (ui/fit.ts) stays the same for a few frames: what changed size
  // is scaled in the frame after, and a screen that keeps scaling itself, frame after frame, is broken even in the
  // frames it looks right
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
  const first = await page.evaluate(layoutProblems, FONTS);
  if (first.length) {
    const sizes = await page.evaluate(() => {
      const box = (el: Element | null) => el && JSON.stringify(el.getBoundingClientRect().toJSON());
      const region = document.querySelector("main section[aria-label]");
      return {
        zoom: region instanceof HTMLElement ? region.style.zoom : "",
        region: box(region),
        room: region?.parentElement?.clientHeight,
        footer: box(document.querySelector("footer")),
        fonts: [...document.fonts].filter((f) => f.status !== "loaded").map((f) => `${f.family} ${f.status}`),
      };
    });
    atFirst = `; at first ${JSON.stringify(first)}, ${JSON.stringify(sizes)}`;
  }
  // a screen scaled to its room settles within a few frames; one that stays off fails
  await expect
    .poll(() => page.evaluate(layoutProblems, FONTS), { message: `${state}${atFirst}`, timeout: 3000 })
    .toEqual([]);
}

for (const size of SIZES) {
  test.describe(`${size.width}×${size.height}`, () => {
    test.use({ viewport: size, isMobile: touch(size), hasTouch: touch(size) });
    for (const theme of THEMES) {
      for (const [lang, table] of Object.entries(LANGS)) {
        const t = (k: Key) => table[k] ?? en[k];
        test(`layout at ${size.width}×${size.height}, ${theme}, ${lang}`, async ({ page }) => {
          await page.addInitScript(
            (kept) => {
              for (const [k, v] of Object.entries(kept)) localStorage.setItem(`tt.${k}`, JSON.stringify(v));
            },
            { welcomed: true, theme, lang },
          );
          // a phone shows what the page needs until a key is pressed on it: a keyboard is connected, and the page comes
          const keyboard = async () => {
            if (!touch(size)) return;
            await check(page, "a phone with no keyboard");
            await page.keyboard.press("Shift");
          };
          await page.goto("/");
          await keyboard();
          await check(page, "a new visitor's Basics");
          await page.evaluate(() => localStorage.setItem("tt.screen", JSON.stringify("learn")));
          await page.reload();
          await keyboard();
          await check(page, "Learn's check-in");

          expect((await page.request.post("/api/import", { data: demo })).ok()).toBe(true);
          await page.evaluate(() => localStorage.setItem("tt.checkedIn", "true"));
          for (const screen of SCREENS) {
            await page.evaluate((s) => localStorage.setItem("tt.screen", JSON.stringify(s)), screen);
            await page.reload();
            await keyboard();
            await expect(page.getByRole("region", { name: /./ }).first()).toBeVisible();
            await check(page, screen);
            if (screen !== "welcome") {
              // mid-round and in a pause, where the row under the text changes its words
              const text = await page.$$eval("[data-text] > span[data-m]", (l) => l.map((e) => e.textContent).join(""));
              for (const ch of text.slice(0, 6)) await page.keyboard.press(ch === " " ? "Space" : ch);
              await check(page, `${screen}: typing`);
              await page.waitForTimeout(2600);
              await check(page, `${screen}: a pause`);
              await page.keyboard.press("Tab"); // the round starts again, as it was
              await page.keyboard.press("Backquote");
              const stats = page.getByRole("region", { name: `${t(`nav.${screen}`)} ${t("nav.stats")}` });
              await expect(stats).toBeVisible();
              await check(page, `${screen}: stats`);
              if (size.width >= LAPTOP.width && size.height >= LAPTOP.height) {
                // on a laptop the stats are one screen: nothing hides below
                // read until the stats are scaled to the room (ui/fit.ts follows their height a frame later)
                const hidden = () =>
                  stats.evaluate((el) =>
                    el.parentElement ? el.parentElement.scrollHeight - el.parentElement.clientHeight : 0,
                  );
                await expect.poll(hidden, { message: `${screen}: stats scroll by` }).toBeLessThanOrEqual(1);
              }
              await page.keyboard.press("Escape");
            }
            await page.keyboard.press("Escape");
            await expect(page.getByRole("dialog")).toBeVisible();
            await check(page, `${screen}: settings`);
            await page.keyboard.press("Escape");
            await expect(page.getByRole("dialog")).toHaveCount(0);
          }

          // the stats at the longest words their tiles have: the demo's "none yet" above, here "personal best"
          expect((await page.request.post("/api/import", { data: clean })).ok()).toBe(true);
          await page.evaluate(() => localStorage.setItem("tt.screen", JSON.stringify("reinforce")));
          await page.reload();
          await keyboard();
          await expect(page.getByRole("region", { name: /./ }).first()).toBeVisible();
          await page.keyboard.press("Backquote");
          await expect(page.getByRole("region", { name: `${t("nav.reinforce")} ${t("nav.stats")}` })).toBeVisible();
          await check(page, "reinforce: stats of a clean streak at its record");
        });
      }
    }
  });
}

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
    await page.addInitScript(
      (kept) => {
        for (const [k, v] of Object.entries(kept)) localStorage.setItem(`tt.${k}`, JSON.stringify(v));
      },
      { welcomed: true, checkedIn: true, screen: "reinforce" },
    );
    await page.route("**/api/reinforce/portion", async (route) => {
      const response = await route.fetch();
      const body: Portions = await response.json();
      let n = 0;
      for (const p of body.portions) p.words = p.words.map(() => words[n++ % words.length] ?? "");
      await route.fulfill({ response, json: body });
    });
    await page.goto("/");
    const text = page.getByRole("region", { name: "Text to type" });
    await expect(text).toHaveAttribute("aria-busy", "false");
    const shown = async () =>
      (await page.locator("[data-text] > span[data-m]:not(.invisible)").allTextContents()).join("").trim().split(" ");
    const holes = async () => (await page.evaluate(layoutProblems, FONTS)).filter((p) => p.startsWith("hole"));
    await settled(page);
    // through the first line of the text, a word at a time
    for (let typed = 0; typed < 6; typed++) {
      await expect.poll(holes, { message: `${typed} words typed` }).toEqual([]);
      const all = await shown();
      expect(words, "every word shown is whole").toEqual(expect.arrayContaining(all));
      for (const ch of `${all[typed] ?? ""} `) await page.keyboard.press(ch === " " ? "Space" : ch);
    }
    // the last key may have asked for more words: that answer is no longer waited for
    await page.unrouteAll({ behavior: "ignoreErrors" });
  });
}
