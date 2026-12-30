// The row over Reinforce's text, with the kind of round to choose and the word level and the speed goal that the rounds
// move: what the mouse and the keyboard change in it, how it steps back while a round is typed, and what a small window or another language does to it.

import { expect, type Page, test } from "@playwright/test";
import { en } from "../src/core/texts/en.ts";
import { pl } from "../src/core/texts/pl.ts";
import { ru } from "../src/core/texts/ru.ts";
import { layoutProblems } from "./layout.ts";
import {
  atLevel,
  count,
  demo,
  kinds,
  lastRound,
  letters,
  options,
  pick,
  settings,
  open as show,
  still,
  untyped,
} from "./page.ts";

/** open opens Reinforce on the demo's rounds. */
const open = (page: Page, kept: Record<string, unknown> = {}, data?: string) => show(page, "practice", kept, data);

const typed = (page: Page) => page.locator("[data-text] > span:not([data-m='0'])");
const text = async (page: Page) => (await letters(page).allTextContents()).join("");
const ready = (page: Page) => expect(page.locator("section[aria-busy=false]")).toBeVisible();
const radio = (page: Page, name: string) => options(page).getByRole("radio", { name, exact: true });
const goal = (page: Page) => options(page).locator("[data-goal]");
const press = async (page: Page, ...keys: string[]) => {
  for (const key of keys) await page.keyboard.press(key);
};

/** goesTo moves the focus from the text back over the controls to this one, as Shift+Tab does. */
async function goesTo(page: Page, name: string) {
  const at = () => page.evaluate(() => document.activeElement?.getAttribute("aria-label"));
  for (let i = 0; i < 20 && (await at()) !== name; i++) await press(page, "Shift+Tab");
  expect(await at()).toBe(name);
}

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
    [...document.querySelectorAll(".option, .options .now > span, [data-text-window], [data-pace], [data-board]")].map(
      (el) => {
        const { left, top, right, bottom } = el.getBoundingClientRect();
        return [left, top, right, bottom];
      },
    ),
  );

/** stays checks that all of them are where they were, to half a pixel. */
async function stays(page: Page, before: number[][], when?: string) {
  const now = await places(page);
  expect(now, when).toHaveLength(before.length);
  const moved = now.filter((box, i) => box.some((v, side) => Math.abs(v - (before[i]?.[side] ?? 0)) > 0.5));
  expect(moved, when).toEqual([]);
}

test("the row has two kinds of round to choose from, and says the level and the goal without a way to set them", async ({
  page,
}) => {
  await open(page, { level: 7, words: 60, sprint: 60, kind: "sprint" }); // as an older page kept them
  expect(await settings(page)).toEqual(["30 words", "500 most common words", "goal 30"]);
  await expect(options(page)).toMatchAriaSnapshot(`
    - radiogroup "Round":
      - radio "30 words" [checked]
      - radio "chase"
    - text: 500 most common words Goal 30 wpm
  `);
  await expect(options(page).getByRole("button")).toHaveCount(0);
  const before = await text(page);
  await pick(page, "chase");
  await expect.poll(() => text(page)).not.toBe(before);
  await expect(typed(page)).toHaveCount(0);
  await page.reload();
  await expect.poll(() => settings(page)).toEqual(["chase", "500 most common words", "goal 30"]);
});

test("Shift+Tab goes to the row, and the arrow keys change the kind of round and keep the focus", async ({ page }) => {
  await open(page);
  const before = await text(page);
  await goesTo(page, "30 words");
  // the ring is on the value, as on any other control
  await expect(options(page).locator(".option:has(:focus-visible)")).toHaveCSS("outline-style", "solid");
  await press(page, "ArrowRight");
  await expect(radio(page, "chase")).toBeFocused();
  await expect(radio(page, "chase")).toBeChecked();
  // a letter goes to the text, with no way back to take
  await expect.poll(() => text(page)).not.toBe(before);
  await page.waitForTimeout(700); // the text of the last pick is there
  await ready(page);
  await press(page, (await text(page))[0] ?? "");
  await expect(typed(page)).toHaveCount(1);
  await expect(page.locator("body")).toBeFocused();
});

test("a click leaves no focus on the row: the next letter is typed, and an arrow changes nothing", async ({ page }) => {
  await open(page);
  for (const name of ["chase", "30 words"] as const) {
    await radio(page, name).click();
    await expect(page.locator("body")).toBeFocused();
    await page.waitForTimeout(700); // the text that was picked is there
    await ready(page);
    await press(page, "Space");
    await expect(typed(page)).toHaveCount(0);
    await press(page, (await text(page))[0] ?? "");
    await expect(typed(page)).toHaveCount(1);
    await press(page, "ArrowRight", "ArrowDown"); // they belong to no value now
    await expect(radio(page, name)).toBeChecked();
    await press(page, "Tab"); // another round
    await expect(typed(page)).toHaveCount(0);
    await page.mouse.move(1, 1);
  }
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
  await expect(radio(page, "30 words")).toBeChecked();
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

test("the row steps back while a round is typed and comes back with the mouse and at the round's end, and nothing moves", async ({
  page,
}) => {
  await open(page, {}, atLevel(10)); // the round moves no level, so no card comes after it
  await still(page);
  const row = kinds(page);
  await expect(row).toHaveCSS("opacity", "1");
  const before = await places(page);
  await page.keyboard.type((await untyped(page)).slice(0, 6), { delay: 40 });
  await expect(row).toHaveCSS("opacity", "0.3");
  await stays(page, before);
  await page.waitForTimeout(600); // the hand has left the keys
  await page.mouse.move(300, 300);
  await expect(row).toHaveCSS("opacity", "1");
  await page.keyboard.type((await untyped(page)).slice(0, 6), { delay: 40 });
  await expect(row).toHaveCSS("opacity", "0.3");
  while (!(await lastRound(page).isVisible())) {
    await page.keyboard.type(await untyped(page), { delay: 40 });
    await page.waitForTimeout(100);
  }
  await expect(row).toHaveCSS("opacity", "1");
  await stays(page, before);
});

test("typed and left in turn, the row steps back and comes back twice a second at most", async ({ page }) => {
  await open(page);
  await page.evaluate(() => {
    const w = window as unknown as { turns: number[] };
    w.turns = [];
    const row = document.querySelector(".kinds");
    let last = row?.className;
    new MutationObserver(() => {
      if (row?.className !== last) w.turns.push(performance.now());
      last = row?.className;
    }).observe(row ?? document.body, { attributeFilter: ["class"] });
  });
  for (let i = 0; i < 40; i++) {
    await press(page, "x", "Shift+Tab"); // whatever the text says: a space would press the control
    await page.waitForTimeout(40);
  }
  const turns = await page.evaluate(() => (window as unknown as { turns: number[] }).turns);
  const gaps = turns.slice(1).map((t, i) => Math.round(t - (turns[i] ?? 0)));
  expect(turns.length).toBeGreaterThan(1);
  expect(Math.min(...gaps, 1000), gaps.join(" ")).toBeGreaterThan(400);
});

test("with reduced motion the row steps back at once", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page);
  await press(page, (await text(page))[0] ?? "");
  await expect(kinds(page)).toHaveClass(/\baway\b/);
  await expect(kinds(page)).toHaveCSS("opacity", "0.3", { timeout: 50 });
  const moving = await page.evaluate(
    () => document.getAnimations().filter((a) => Number(a.effect?.getComputedTiming().duration) > 0).length,
  );
  expect(moving).toBe(0);
});

test("a value picked in the middle of a round begins a new one", async ({ page }) => {
  await open(page);
  await page.keyboard.type((await untyped(page)).slice(0, 5), { delay: 40 });
  await page.waitForTimeout(600);
  await page.mouse.move(300, 300);
  await expect(kinds(page)).toHaveCSS("opacity", "1");
  await radio(page, "chase").click();
  await expect(typed(page)).toHaveCount(0);
  await ready(page);
  await press(page, (await text(page))[0] ?? "");
  await expect(count(page)).toHaveText(/^[01] s$/);
});

test("values picked one right after another change the text twice a second at most, and the last one counts", async ({
  page,
}) => {
  await open(page);
  await page.waitForTimeout(700);
  const begun: string[] = [];
  page.on("request", (r) => {
    if (r.url().endsWith("/portion") && r.postDataJSON().start) begun.push(r.postDataJSON().kind);
  });
  await page.evaluate(() => {
    const w = window as unknown as { turns: number[] };
    w.turns = [];
    let last = document.querySelector("[data-text]");
    const frame = (t: number) => {
      const now = document.querySelector("[data-text]");
      if (now !== last) w.turns.push(t);
      last = now;
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  });
  for (let i = 0; i < 52; i++) {
    await page.evaluate((n) => document.querySelectorAll<HTMLElement>(".option input")[n]?.click(), i % 2);
    await page.waitForTimeout(40);
  }
  await page.waitForTimeout(800);
  await ready(page);
  await expect(radio(page, "chase")).toBeChecked();
  expect(begun.at(-1)).toBe("chase");
  const turns = await page.evaluate(() => (window as unknown as { turns: number[] }).turns);
  const gaps = turns.slice(1).map((t, i) => Math.round(t - (turns[i] ?? 0)));
  expect(turns.length).toBeGreaterThan(2);
  expect(Math.min(...gaps), gaps.join(" ")).toBeGreaterThan(400);
});

test("with the keyboard hidden the row works as before, and the board comes and goes", async ({ page }) => {
  await open(page, { keyboard: { learn: true, practice: false } });
  await expect(page.locator(".board")).toBeHidden();
  await pick(page, "chase");
  await expect(page.locator(".board")).toBeHidden();
  await page.waitForTimeout(700);
  await ready(page);
  await press(page, (await text(page))[0] ?? "a");
  await expect(count(page)).toHaveText(/^\d s$/);
  await press(page, "Alt+k");
  await expect(page.locator(".board")).toBeVisible();
  await expect(radio(page, "chase")).toBeChecked();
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

test("the first letter after a pick brings the keys into a low window", async ({ page }) => {
  await page.setViewportSize({ width: 900, height: 420 });
  await open(page);
  await pick(page, "chase");
  await page.waitForTimeout(700);
  await ready(page);
  await press(page, (await text(page))[0] ?? "a");
  await page.waitForTimeout(700);
  await expect(typed(page)).toHaveCount(1);
  const keys = await page.locator('[data-key=" "]').boundingBox();
  expect((keys?.y ?? 999) + (keys?.height ?? 0)).toBeLessThanOrEqual(420);
});

test("the row is Reinforce's: another mode takes it away, and back there the same kind is in use", async ({ page }) => {
  await open(page);
  await pick(page, "chase");
  await press(page, "Alt+2");
  await expect(options(page)).toHaveCount(0);
  await page.waitForTimeout(600);
  await press(page, "Alt+3");
  await expect(options(page)).toBeVisible();
  await expect(radio(page, "chase")).toBeChecked();
});

test("whatever is picked, nothing on the page moves", async ({ page }) => {
  await open(page);
  for (const [width, height] of [
    [1366, 768],
    [500, 900],
    [333, 600],
  ] as const) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(700);
    const before = await places(page);
    await pick(page, "chase");
    await page.waitForTimeout(700);
    await stays(page, before, `${width}×${height}`);
    await pick(page, "30 words");
    await page.waitForTimeout(700);
    await stays(page, before, `${width}×${height}`);
  }
});

/** rowProblems is what of the row has no room: it stands between the header and the text, inside the window, and its words
 * do not run into each other. */
const rowProblems = (page: Page) =>
  page.evaluate(() => {
    const row = document.querySelector(".options");
    const box = (s: string) => document.querySelector(s)?.getBoundingClientRect() ?? new DOMRect();
    if (!row) return ["no row"];
    const out: string[] = [];
    const words = [...row.querySelectorAll(".option > span, .now > span")].map((el) => {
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
  { width: 840, height: 700 }, // the narrowest with the row in one line
  { width: 820, height: 600 },
  { width: 683, height: 384 },
];
for (const [lang, table] of Object.entries({ en, pl, ru }))
  test(`the row has room in every window, before a round and in it (${lang})`, async ({ page }) => {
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
  expect(await settings(page)).toEqual(["30 words", "top 2k words", "goal 30"]);
  // the round ends where its first words do
  await page.route("**/portion", (route) => (route.request().postDataJSON().start ? route.continue() : route.abort()));
  const sent = page.waitForRequest("**/api/practice/results");
  await page.keyboard.type((await untyped(page)).slice(0, 5), { delay: 40 });
  await expect(count(page)).toHaveText(/^[01] \/ 30$/);
  await page.keyboard.type(await untyped(page), { delay: 40 });
  await expect(lastRound(page)).toBeVisible();
  expect((await sent).postDataJSON()).toMatchObject({ level: 4, length: "words-30", difficulty: "", struck: false });
});
