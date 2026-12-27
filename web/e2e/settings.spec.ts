// The settings of Practice's round on the other side of the keys: how they open and close, what a key picks, and what a
// hand that types on, another layout or a small window does to them.

import { expect, type Page, test } from "@playwright/test";
import type { Portions } from "../src/core/api-types.ts";
import { layoutProblems } from "./layout.ts";
import { bar, demo, letters, pick, says, open as show } from "./page.ts";

/** open opens Practice on the demo's rounds. */
const open = (page: Page, kept: Record<string, unknown> = {}) => show(page, "practice", kept);

const typed = (page: Page) => page.locator("[data-text] > span:not([data-m='0'])");
const text = async (page: Page) => (await letters(page).allTextContents()).join("");
const board = (page: Page) => page.getByRole("region", { name: "Keyboard" });
const setting = (page: Page, name: string) => board(page).getByRole("button", { name, exact: true });

/** picked is the name of every setting in use, while they are on the keys. */
const picked = (page: Page) =>
  page.locator(".cap.picked").evaluateAll((all) => all.map((el) => el.getAttribute("aria-label")));

/** closed: the keys show their letters, and the space bar the settings in short. */
async function closed(page: Page) {
  await expect(page.locator(".cap.turned")).toHaveCount(0);
  await expect(page.locator('[data-key="q"] .legend')).toHaveText("q");
  await expect(bar(page)).toHaveAccessibleName(/Round settings$/);
}

test("Space turns the keys over to the settings, and a letter picks what is on its key", async ({ page }) => {
  await open(page);
  await expect(says(page)).toHaveText("goal 30 wpm top 200 words 30 words");
  const before = await text(page);
  await page.keyboard.press("Space");
  await expect
    .poll(() => picked(page))
    .toEqual(["top words: 200", "Speed goal: 30 wpm", "Round: 30 words", "Key light: on", "Mistakes: No limit"]);
  await expect(says(page)).toHaveText("done");
  for (const key of ["d", "s", ".", "n", "e", "c"]) await page.keyboard.press(key); // the last key of a row wins
  await expect
    .poll(() => picked(page))
    .toEqual(["top words: 1k", "Speed goal: 40 wpm", "Round: 15 seconds", "Mistakes: ≤2"]);
  await page.keyboard.press("Space");
  await closed(page);
  await expect(says(page)).toHaveText("goal 40 wpm top 1k words 15 s ≤2 mistakes");
  await expect(typed(page)).toHaveCount(0);
  await expect.poll(() => text(page)).not.toBe(before); // the words of the level picked
  const kept = async () => (await page.request.get("/api/practice/stats").then((r) => r.json())).goal;
  await expect.poll(kept).toBe(40); // the server's own; the browser has the rest
  await page.reload();
  await expect(says(page)).toHaveText("goal 40 wpm top 1k words 15 s ≤2 mistakes");
});

test("Space, Enter, Esc and the space bar turn the keys back, and Tab begins another round too", async ({ page }) => {
  await open(page);
  const before = await text(page);
  for (const key of ["Space", "Enter", "Escape", "click", "Tab"]) {
    await page.waitForTimeout(750); // a space sooner after another key opens nothing
    await page.keyboard.press("Space");
    await expect(setting(page, "top words: 200")).toBeVisible();
    if (key === "click") await bar(page).click();
    else {
      expect(await text(page), key).toBe(before);
      await page.keyboard.press(key);
    }
    await closed(page);
    await expect(typed(page), key).toHaveCount(0);
  }
  await expect.poll(() => text(page)).not.toBe(before);
});

test("a space that a hand types out of habit opens nothing, and in a round it is a letter", async ({ page }) => {
  await open(page);
  await page.keyboard.press("Tab");
  await page.keyboard.press("Space");
  await page.waitForTimeout(600);
  await closed(page);
  const word = (await text(page)).split(" ")[0] ?? "";
  await page.keyboard.type(word, { delay: 40 });
  await page.waitForTimeout(900); // however long after the letter before it
  await page.keyboard.press("Space");
  await expect(typed(page)).toHaveCount(word.length + 1);
  await expect(says(page)).toHaveText("1 / 30 words");
  await expect(page.locator(".cap.turned")).toHaveCount(0);
});

test("a setting on the space bar has the colour of its row on the keys, and no other row's", async ({ page }) => {
  await open(page);
  const hues = (of: string) =>
    page.locator(of).evaluateAll((all) => all.map((el) => getComputedStyle(el).getPropertyValue("--c")));
  const bar = await hues(".cap.across .set");
  expect(new Set(bar).size).toBe(3);
  await page.keyboard.press("Space");
  await expect(setting(page, "top words: 200")).toBeVisible();
  const [goal, level, length] = await Promise.all(
    ["Speed goal: 30 wpm", "top words: 200", "Round: 30 words"].map((name) =>
      setting(page, name).evaluate((el) => getComputedStyle(el).getPropertyValue("--c")),
    ),
  );
  expect([goal, level, length]).toEqual(bar);
});

test("the mouse picks as the keys do, and leaves the space to the page", async ({ page }) => {
  await open(page);
  await bar(page).click();
  await setting(page, "top words: 500").click();
  await expect(setting(page, "top words: 500")).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Space"); // not a second press of the key clicked
  await closed(page);
  await expect(says(page)).toHaveText("goal 30 wpm top 500 words 30 words");
});

test("the arrows walk over the settings, and Enter and Space on one pick it and leave the board open", async ({
  page,
}) => {
  await open(page);
  await page.keyboard.press("Space");
  await expect(setting(page, "top words: 200")).toBeVisible();
  await page.keyboard.press("Shift+Tab");
  await setting(page, "top words: 200").focus();
  for (const key of ["ArrowRight", "ArrowDown", "ArrowRight"]) await page.keyboard.press(key);
  await expect(setting(page, "Speed goal: 50 wpm")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(setting(page, "Speed goal: 50 wpm")).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("Space");
  await expect(setting(page, "Speed goal: 40 wpm")).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Escape");
  await closed(page);
});

test("a setting is picked by the place of its key: in another layout too, and with Caps Lock on", async ({ page }) => {
  await open(page);
  await page.keyboard.press("Space");
  await expect(setting(page, "top words: 200")).toBeVisible();
  const press = (key: string, code: string) =>
    page.evaluate(
      ([key, code]) =>
        window.dispatchEvent(new KeyboardEvent("keydown", { key, code, bubbles: true, cancelable: true })),
      [key, code],
    );
  await press("ц", "KeyW");
  await press("Ы", "KeyS");
  await press("ю", "Period");
  await expect.poll(() => picked(page)).toContain("top words: 500");
  expect(await picked(page)).toEqual([
    "top words: 500",
    "Speed goal: 40 wpm",
    "Round: 30 words",
    "Key light: on",
    "Mistakes: ≤2",
  ]);
});

test("the goals that do not fit on their row are on its next page, which opens where the goal in use is", async ({
  page,
}) => {
  await open(page);
  await page.keyboard.press("Space");
  await expect(setting(page, "Speed goal: 110 wpm")).toBeVisible();
  await expect(setting(page, "Speed goal: 120 wpm")).toHaveCount(0);
  await page.keyboard.press(";");
  await expect(setting(page, "Speed goal: lower")).toBeVisible();
  await expect(page.locator(".cap.picked")).toHaveCount(4); // the goal in use is on the page before
  await page.keyboard.press("s");
  await expect(setting(page, "Speed goal: 120 wpm")).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Space");
  await closed(page);
  await page.keyboard.press("Space");
  await expect(setting(page, "Speed goal: 120 wpm")).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("a");
  await expect(setting(page, "Speed goal: 30 wpm")).toHaveAttribute("aria-pressed", "false");
});

test("the next goal opens next once every key keeps the pace, and the next level says how near it is", async ({
  page,
}) => {
  const data = JSON.parse(demo());
  for (const round of data.rounds) round.wpm = 52;
  await show(page, "practice", {}, JSON.stringify(data));
  await page.keyboard.press("Space");
  // the first goal over the speed of the last rounds, however many of the goals below it are passed over
  const next = setting(page, "Speed goal: 60 wpm");
  await expect(next).toHaveClass(/ahead/);
  await next.focus(); // a tip comes with the focus
  await expect(next).toHaveAccessibleDescription("Your letters reach the goal. Go for 60 wpm?");
  const level = setting(page, "top words: 500");
  await expect(level).toHaveClass(/ahead/);
  await level.focus();
  await expect(level).toHaveAccessibleDescription(
    /^\d+ more rounds? at goal speed and 96% accuracy opens? the top 500 words\.$/,
  );
  // the same words for the eyes, under the mouse
  await level.hover();
  await expect(page.getByRole("tooltip")).toHaveText(/at goal speed and 96% accuracy opens? the top 500 words\.$/);
});

test("with the keyboard hidden its key under the text opens the settings, and the board comes and goes", async ({
  page,
}) => {
  await open(page, { keyboard: { learn: true, practice: false } });
  const key = page.locator("[data-text-block]").getByRole("button", { name: /Round settings$/ });
  await expect(page.locator(".board")).toBeHidden();
  await expect(key).toContainText("goal 30 wpm · top 200 words · 30 words");
  await key.click();
  await setting(page, "Round: 60 seconds").click();
  await page.keyboard.press("Escape");
  await expect(page.locator(".board")).toBeHidden();
  await expect(key).toContainText("goal 30 wpm · top 200 words · 60 s");
  await page.waitForTimeout(750);
  await page.keyboard.press("Space");
  await expect(setting(page, "Round: 60 seconds")).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Space");
  await expect(page.locator(".board")).toBeHidden();
  // in a round the count takes its place
  await page.keyboard.press((await text(page))[0] ?? "a");
  await expect(key).toHaveCount(0);
  await expect(page.locator("[data-count]")).toHaveText(/^\d\d s$/);
  await expect(page.locator("[data-count]")).toBeVisible();
});

test("the stats, the guide and another mode take the place of the settings, and do not bring them back", async ({
  page,
}) => {
  await open(page);
  for (const [key, there] of [
    ["Backquote", page.getByRole("region", { name: "Reinforce Stats" })],
    ["guide", page.getByRole("region", { name: "What's what" })],
  ] as const) {
    await page.waitForTimeout(750);
    await page.keyboard.press("Space");
    await expect(setting(page, "top words: 200")).toBeVisible();
    if (key === "guide") await page.getByRole("button", { name: "What's what" }).click();
    else await page.keyboard.press(key);
    await expect(there).toBeVisible();
    await expect(page.locator(".cap.turned")).toHaveCount(0);
    await page.keyboard.press("Escape");
    await expect(there).toHaveCount(0);
    await closed(page);
  }
  await page.waitForTimeout(750);
  await page.keyboard.press("Space");
  await expect(setting(page, "top words: 200")).toBeVisible();
  await page.keyboard.press("Alt+2");
  await expect(says(page)).toHaveText(/accuracy\. P opens at 95%/); // Learn's: what its round is for
  await expect(page.locator(".cap.turned")).toHaveCount(0);
  await page.keyboard.press("Alt+3");
  await closed(page);
});

test("a click on the space bar does what it says, also a second one before the keys have turned", async ({ page }) => {
  await open(page);
  await page.waitForTimeout(700);
  await bar(page).evaluate((key: HTMLElement) => {
    key.click();
    key.click();
  });
  await expect(setting(page, "top words: 200")).toBeVisible();
});

test("a double click on the space bar counts as one", async ({ page }) => {
  await open(page);
  await page.waitForTimeout(700);
  await bar(page).dblclick();
  await page.waitForTimeout(700); // the keys would have turned back by now
  await expect(setting(page, "top words: 200")).toBeVisible();
  await bar(page).dblclick();
  await page.waitForTimeout(700);
  await closed(page);
});

test("the keys hammered between letters and settings change twice a second at most", async ({ page }) => {
  await open(page);
  await page.waitForTimeout(700);
  await page.evaluate(() => {
    const w = window as unknown as { turns: number[] };
    w.turns = [];
    let last = "";
    const frame = (t: number) => {
      const now = document.querySelector('[data-key="q"]')?.textContent ?? "";
      if (last && now !== last) w.turns.push(t);
      last = now;
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  });
  let said = "";
  for (let i = 0; i < 41; i++) {
    said = await bar(page).evaluate((key: HTMLElement) => {
      const label = key.textContent?.trim() ?? "";
      key.click();
      return label;
    });
    await page.waitForTimeout(40);
  }
  await expect(says(page)).toHaveText(said === "done" ? "goal 30 wpm top 200 words 30 words" : "done"); // the last click did what its key said
  const turns = await page.evaluate(() => (window as unknown as { turns: number[] }).turns);
  const gaps = turns.slice(1).map((t, i) => Math.round(t - (turns[i] ?? 0)));
  expect(turns.length).toBeGreaterThan(1);
  expect(Math.min(...gaps), gaps.join(" ")).toBeGreaterThan(400);
});

test("with reduced motion the keys are the settings at once", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page);
  await page.waitForTimeout(700);
  await page.keyboard.press("Space");
  await expect(setting(page, "top words: 200")).toBeVisible();
  const moving = await page.evaluate(
    () => document.getAnimations().filter((a) => Number(a.effect?.getComputedTiming().duration) > 0).length,
  );
  expect(moving).toBe(0);
});

/** cutWords is the words on the keys, and on the small ones under the text, that have no room on them. */
const cutWords = (page: Page) =>
  page.evaluate(() => {
    const out: string[] = [];
    for (const el of document.querySelectorAll(
      ":is(.board, [data-text-block]) :is(.legend, .caption, button .face span)",
    )) {
      if (!el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
      const range = document.createRange();
      range.selectNodeContents(el);
      const words = range.getBoundingClientRect();
      const face = el.closest(".face")?.getBoundingClientRect();
      if (!face || !words.width) continue;
      if (
        words.left < face.left + 2 ||
        words.right > face.right - 2 ||
        words.top < face.top ||
        words.bottom > face.bottom
      )
        out.push(`cut: ${el.textContent}`);
    }
    return out;
  });

const SIZES = [
  { width: 1366, height: 768 },
  { width: 1920, height: 1080 },
  { width: 1366, height: 480 },
  { width: 1024, height: 768 },
  { width: 960, height: 540 },
  { width: 820, height: 600 },
  { width: 683, height: 384 },
];
for (const [lang, shown] of [
  ["en", "Keyboard"],
  ["pl", "Klawiatura"],
  ["ru", "Клавиатура"],
] as const)
  test(`the settings and the words of the space bar have room in every window (${lang})`, async ({ page }) => {
    test.slow(); // many windows, one after another
    await open(page, { lang, level: 4, difficulty: "expert" }); // the longest words
    const said = async (state: string) => {
      await page.waitForTimeout(750); // the keys have turned over, or the board has changed its size
      const cut = await cutWords(page);
      expect([...cut, ...(await page.evaluate(layoutProblems))], state).toEqual([]);
    };
    for (const size of SIZES) {
      await page.setViewportSize(size);
      const at = `${size.width}×${size.height}`;
      await said(`${at}, before a round`);
      await page.keyboard.press("Space");
      await expect(page.locator(".cap.picked")).toHaveCount(5);
      await said(`${at}, the settings`);
      await page.keyboard.press(";");
      await said(`${at}, the settings, the faster goals`);
      await page.keyboard.press("Escape");
      await page.keyboard.press("Alt+k");
      await expect(page.getByRole("region", { name: shown })).toBeHidden();
      await said(`${at}, the keyboard hidden`);
      await page.keyboard.press("Alt+k");
      await expect(page.getByRole("region", { name: shown })).toBeVisible();
    }
  });

test("the mistake that ended a round is named on the space bar, also in the longest word there is", async ({
  page,
}) => {
  const word = "counterintelligence";
  await page.route("**/api/practice/portion", async (route) => {
    const response = await route.fetch();
    const body: Portions = await response.json();
    await route.fulfill({ response, json: { ...body, words: [[word, ...(body.words[0] ?? [])]] } });
  });
  for (const [lang, inside, after] of [
    ["en", `Mistake limit: x for c in ${word}`, `Mistake limit: extra x after ${word}`],
    ["pl", `Limit błędów: x zamiast c w ${word}`, `Limit błędów: zbędne x po ${word}`],
    ["ru", `Лимит ошибок: x вместо c в ${word}`, `Лимит ошибок: лишняя x после ${word}`],
  ] as const) {
    // on the space bar, and with the keyboard hidden on the small key under the text, in the narrowest window
    for (const shown of [true, false]) {
      await page.setViewportSize(shown ? { width: 1366, height: 820 } : { width: 320, height: 640 });
      await open(page, { lang, difficulty: "master", keyboard: { learn: true, practice: shown } });
      const words = shown ? says(page) : page.locator("[data-text-block] button[aria-keyshortcuts=Space]");
      for (const [first, said] of [
        ["", inside],
        [word, after],
      ] as const) {
        await page.keyboard.type(`${first}x`, { delay: 15 });
        await expect(words).toHaveText(said);
        expect(await cutWords(page), `${said}, the keyboard ${shown ? "shown" : "hidden"}`).toEqual([]);
        await page.waitForTimeout(800); // the hands are still: the next letter begins the next round
      }
    }
  }
});

test("the settings' small key has room for its words in the narrowest window", async ({ page }) => {
  for (const lang of ["en", "pl", "ru"]) {
    await open(page, { lang, level: 6, difficulty: "expert", keyboard: { learn: true, practice: false } });
    for (const width of [320, 340, 360, 390]) {
      await page.setViewportSize({ width, height: 640 });
      await page.waitForTimeout(150);
      const over = await page
        .locator("[data-text-block] button[aria-keyshortcuts=Space] .face")
        .evaluate(
          (el) => (el.firstElementChild?.getBoundingClientRect().height ?? 0) - el.getBoundingClientRect().height,
        );
      expect.soft(over, `${lang}, ${width} px`).toBeLessThanOrEqual(0);
    }
  }
});

test("a picked setting holds for the round that follows it", async ({ page }) => {
  await open(page);
  const sent: { sprint?: number; difficulty?: string; level?: number }[] = [];
  await page.route("**/api/practice/results", async (route) => {
    sent.push(route.request().postDataJSON());
    await route.continue();
  });
  await pick(page, "top words: 2k", "Mistakes: 0");
  await expect.poll(async () => (await text(page)).length).toBeGreaterThan(20);
  await page.waitForTimeout(500);
  await page.keyboard.press((await text(page))[0] === "x" ? "z" : "x");
  await expect(page.locator("[data-last-round]")).toBeVisible();
  expect(sent).toHaveLength(1);
  expect(sent[0]).toMatchObject({ difficulty: "master", level: 4, struck: true });
});
