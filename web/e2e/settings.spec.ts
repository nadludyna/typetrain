// The row over Reinforce's text with what its rounds are made of: what the mouse and the keyboard change in it, how it
// steps back while a round is typed, and what a small window or another language does to it.

import { expect, type Page, test } from "@playwright/test";
import { en } from "../src/core/texts/en.ts";
import { pl } from "../src/core/texts/pl.ts";
import { ru } from "../src/core/texts/ru.ts";
import { full } from "./full.ts";
import { layoutProblems } from "./layout.ts";
import { count, demo, lastRound, letters, options, pick, picked, open as show, still, untyped } from "./page.ts";

/** open opens Reinforce on the demo's rounds. */
const open = (page: Page, kept: Record<string, unknown> = {}, data?: string) => show(page, "practice", kept, data);

const typed = (page: Page) => page.locator("[data-text] > span:not([data-m='0'])");
const text = async (page: Page) => (await letters(page).allTextContents()).join("");
const ready = (page: Page) => expect(page.locator("section[aria-busy=false]")).toBeVisible();
const radio = (page: Page, name: string) => options(page).getByRole("radio", { name, exact: true });
const goal = (page: Page) => options(page).locator("[data-goal]");
const step = (page: Page, name: "−" | "+") => options(page).getByRole("button", { name, exact: true });
const press = async (page: Page, ...keys: string[]) => {
  for (const key of keys) await page.keyboard.press(key);
};

/** goesTo moves the focus from the text back over the controls to this one, as Shift+Tab does. */
async function goesTo(page: Page, name: string) {
  const at = () => page.evaluate(() => document.activeElement?.getAttribute("aria-label"));
  for (let i = 0; i < 20 && (await at()) !== name; i++) await press(page, "Shift+Tab");
  expect(await at()).toBe(name);
}

/** firstRounds is the demo's first n rounds of Reinforce. */
function firstRounds(n: number) {
  const data = JSON.parse(demo());
  data.rounds = data.rounds.filter((r: { mode: string }) => r.mode === "practice").slice(0, n);
  expect(data.rounds).toHaveLength(n);
  return JSON.stringify(data);
}

/** places is where the parts of the screen are: the values of the row, the text, the line under it and the keys. */
const places = (page: Page) =>
  page.evaluate(() =>
    [
      ...document.querySelectorAll(
        ".option, .options .unit, .options button, [data-text-window], [data-pace], [data-key]",
      ),
    ].map((el) => {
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

test("every value is in sight with the ones in use marked, and a click puts another one in use, for good", async ({
  page,
}) => {
  await open(page);
  const levels = options(page).getByRole("radiogroup", { name: "Words" }).getByRole("radio");
  const lengths = options(page).getByRole("radiogroup", { name: "Round" }).getByRole("radio");
  await expect(levels).toHaveCount(10);
  await expect(lengths).toHaveCount(7);
  expect(await picked(page)).toEqual(["top 200 words", "30 words", "goal 30"]);
  /** marked is the values that look like no other one. */
  const marked = () =>
    options(page)
      .locator(".option")
      .evaluateAll((all) =>
        all.filter((el) => getComputedStyle(el).backgroundColor !== "rgba(0, 0, 0, 0)").map((el) => el.textContent),
      );
  expect(await marked()).toEqual(["200", "30"]);
  const before = await text(page);
  await pick(page, "top 1k words", "15 seconds", "goal 50");
  const now = ["top 1k words", "15 seconds", "goal 50"];
  expect(await picked(page)).toEqual(now);
  expect(await marked()).toEqual(["1k", "15"]);
  await expect.poll(() => text(page)).not.toBe(before); // the words of the level picked
  await expect(typed(page)).toHaveCount(0);
  const kept = async () => (await page.request.get("/api/practice/stats").then((r) => r.json())).goal;
  await expect.poll(kept).toBe(50); // the server's own; the browser has the rest
  await page.reload();
  await expect.poll(() => picked(page)).toEqual(now);
});

test("a screen reader has a name for every value and group, and hears the goal it was set to", async ({ page }) => {
  await open(page);
  await expect(options(page)).toMatchAriaSnapshot(`
    - radiogroup "Words":
      - radio "top 200 words" [checked]
      - radio "top 500 words"
    - radiogroup "Round":
      - radio "15 words"
      - radio "30 words" [checked]
      - radio "60 words"
      - radio "15 seconds"
      - radio "30 seconds"
      - radio "60 seconds"
    - group "Goal":
      - button "−" [disabled]
      - text: "30"
      - button "+"
  `);
  // one that a round changes is said with the round's numbers, not here too
  await expect(goal(page)).toHaveAttribute("aria-live", "off");
  await options(page).getByRole("button", { name: "+" }).focus();
  await expect(goal(page)).toHaveAttribute("aria-live", "polite");
});

test("Shift+Tab goes to the row, Tab goes on in it, and the arrow keys change a value and keep the focus", async ({
  page,
}) => {
  await open(page);
  await pick(page, "goal 40"); // both buttons can be pressed
  const before = await text(page);
  await goesTo(page, "top 200 words");
  // the ring is on the value, as on any other control
  await expect(options(page).locator(".option:has(:focus-visible)")).toHaveCSS("outline-style", "solid");
  await press(page, "ArrowRight", "ArrowRight");
  await expect(radio(page, "top 1k words")).toBeFocused();
  await press(page, "Tab");
  await expect(radio(page, "30 words")).toBeFocused();
  await press(page, "ArrowRight", "ArrowRight");
  await expect(radio(page, "15 seconds")).toBeFocused();
  await press(page, "ArrowLeft");
  await expect(radio(page, "60 words")).toBeFocused();
  await press(page, "Tab");
  await expect(step(page, "−")).toBeFocused();
  await press(page, "Tab", "Enter", "Space");
  await expect(step(page, "+")).toBeFocused();
  expect(await picked(page)).toEqual(["top 1k words", "60 words", "goal 60"]);
  // a letter goes to the text, with no way back to take
  await expect.poll(() => text(page)).not.toBe(before);
  await page.waitForTimeout(700); // the text of the last pick is there
  await ready(page);
  await press(page, (await text(page))[0] ?? "");
  await expect(typed(page)).toHaveCount(1);
  await expect(page.locator("body")).toBeFocused();
  await press(page, "Space"); // not a second press of the button
  await expect(goal(page)).toHaveText("60");
});

test("a click leaves no focus on the row: the next letter is typed, and a space is not a second click", async ({
  page,
}) => {
  await open(page);
  for (const [i, control] of [radio(page, "top 500 words"), radio(page, "60 words"), step(page, "+")].entries()) {
    await control.click();
    await expect(page.locator("body")).toBeFocused();
    await page.waitForTimeout(700); // the text that was picked is there
    await ready(page);
    await press(page, "Space");
    await expect(typed(page)).toHaveCount(0);
    const at = ["top 500 words", i ? "60 words" : "30 words", i === 2 ? "goal 40" : "goal 30"];
    expect(await picked(page)).toEqual(at);
    await press(page, (await text(page))[0] ?? "");
    await expect(typed(page)).toHaveCount(1);
    await press(page, "ArrowRight", "ArrowDown"); // they belong to no value now
    expect(await picked(page)).toEqual(at);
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
  await expect(options(page).getByRole("group", { name: "Goal" })).toHaveCount(0);
  await open(page, { words: 15 }, firstRounds(2));
  await expect(options(page).getByRole("group", { name: "Goal" })).toHaveCount(0);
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
  await expect(options(page).getByRole("group", { name: "Goal" })).toBeVisible();
  const { goal: set } = await page.request.get("/api/practice/stats").then((r) => r.json());
  await expect(goal(page)).toHaveText(`${set}`);
  expect(await parts()).toEqual(before);
});

test("the goal goes from the lowest to the highest and no further, and clicked fast the server ends with the one shown", async ({
  page,
}) => {
  await open(page);
  const stats = () => page.request.get("/api/practice/stats").then((r) => r.json());
  const { goals } = await stats();
  await expect(goal(page)).toHaveText(`${goals[0]}`);
  await expect(step(page, "−")).toBeDisabled();
  await expect(step(page, "+")).toBeEnabled();
  for (const [i, to] of goals.slice(1).entries()) {
    await step(page, "+").click();
    await expect(goal(page)).toHaveText(`${to}`);
    if (!i) await expect(step(page, "−")).toBeEnabled();
  }
  await expect(step(page, "+")).toBeDisabled();
  await expect.poll(async () => (await stats()).goal).toBe(goals.at(-1));
  await step(page, "−").click();
  await expect(goal(page)).toHaveText(`${goals.at(-2)}`);
  await expect(step(page, "+")).toBeEnabled();
  await expect.poll(async () => (await stats()).goal).toBe(goals.at(-2));
});

test("Enter held on a step of the goal counts once", async ({ page }) => {
  await open(page);
  await goesTo(page, "+");
  for (let i = 0; i < 10; i++) await page.keyboard.down("Enter");
  await page.keyboard.up("Enter");
  await expect(goal(page)).toHaveText("40");
  await page.waitForTimeout(300);
  await expect(goal(page)).toHaveText("40");
});

test("at the end of the goals the focus stays on the row: the next Tab goes on from there", async ({ page }) => {
  await open(page);
  await pick(page, "goal 40");
  await goesTo(page, "−");
  await press(page, "Enter");
  await expect(goal(page)).toHaveText("30");
  await page.waitForTimeout(300);
  await expect(step(page, "−")).toBeFocused();
  await press(page, "Tab");
  await expect(step(page, "+")).toBeFocused();
});

test("the row steps back while a round is typed and comes back with the mouse and at the round's end, and nothing moves", async ({
  page,
}) => {
  await open(page, { words: 15 });
  await still(page);
  const row = options(page);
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
    const row = document.querySelector(".options");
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
  await expect(options(page)).toHaveClass(/\baway\b/);
  await expect(options(page)).toHaveCSS("opacity", "0.3", { timeout: 50 });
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
  await expect(options(page)).toHaveCSS("opacity", "1");
  await radio(page, "15 words").click();
  await expect(typed(page)).toHaveCount(0);
  await ready(page);
  await press(page, (await text(page))[0] ?? "");
  await expect(count(page)).toHaveText("0 / 15");
});

test("values picked one right after another change the text twice a second at most, and the last one counts", async ({
  page,
}) => {
  await open(page);
  await page.waitForTimeout(700);
  const levels: number[] = [];
  page.on("request", (r) => {
    if (r.url().endsWith("/portion") && r.postDataJSON().start) levels.push(r.postDataJSON().level);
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
  for (let i = 0; i < 50; i++) {
    await page.evaluate((n) => document.querySelectorAll<HTMLElement>(".option input")[n]?.click(), i % 5);
    await page.waitForTimeout(40);
  }
  expect(await picked(page)).toContain("top 3k words");
  await page.waitForTimeout(800);
  await ready(page);
  expect(levels.at(-1)).toBe(5);
  const turns = await page.evaluate(() => (window as unknown as { turns: number[] }).turns);
  const gaps = turns.slice(1).map((t, i) => Math.round(t - (turns[i] ?? 0)));
  expect(turns.length).toBeGreaterThan(2);
  expect(Math.min(...gaps), gaps.join(" ")).toBeGreaterThan(400);
});

test("with the keyboard hidden the row works as before, and the board comes and goes", async ({ page }) => {
  await open(page, { keyboard: { learn: true, practice: false } });
  await expect(page.locator(".board")).toBeHidden();
  await pick(page, "60 seconds", "goal 40");
  expect(await picked(page)).toEqual(["top 200 words", "60 seconds", "goal 40"]);
  await expect(page.locator(".board")).toBeHidden();
  await page.waitForTimeout(700);
  await ready(page);
  await press(page, (await text(page))[0] ?? "a");
  await expect(count(page)).toHaveText(/^\d\d s$/);
  await expect(count(page)).toBeVisible();
  await press(page, "Alt+k");
  await expect(page.locator(".board")).toBeVisible();
  expect(await picked(page)).toEqual(["top 200 words", "60 seconds", "goal 40"]);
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
  await pick(page, "top 500 words", "60 words");
  await page.waitForTimeout(700);
  await ready(page);
  await press(page, (await text(page))[0] ?? "a");
  await page.waitForTimeout(700);
  await expect(typed(page)).toHaveCount(1);
  const keys = await page.locator('[data-key=" "]').boundingBox();
  expect((keys?.y ?? 999) + (keys?.height ?? 0)).toBeLessThanOrEqual(420);
});

test("the row is Reinforce's: another mode takes it away, and back there the same values are in use", async ({
  page,
}) => {
  await open(page);
  await pick(page, "top 500 words", "15 words", "goal 40");
  await press(page, "Alt+2");
  await expect(options(page)).toHaveCount(0);
  await page.waitForTimeout(600);
  await press(page, "Alt+3");
  await expect(options(page)).toBeVisible();
  expect(await picked(page)).toEqual(["top 500 words", "15 words", "goal 40"]);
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
    await pick(page, "top 25k words", "60 seconds", "goal 110");
    await page.waitForTimeout(700);
    await stays(page, before, `${width}×${height}`);
    await pick(page, "top 200 words", "30 words", "goal 30");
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
    const words = [...row.querySelectorAll(".option > span, .unit, button, [data-goal]")].map((el) => {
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
  test(`the row has room in every window, before a round and in it (${lang})${full(lang !== "ru")}`, async ({
    page,
  }) => {
    test.slow(); // many windows, one after another
    await open(page, { lang, level: 10, words: 60 }); // the longest words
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
    await open(page, { lang, level: 10, words: 60 });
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

test("a picked setting holds for the round that follows it", async ({ page }) => {
  await open(page);
  // the round ends where its first words do
  await page.route("**/portion", (route) => (route.request().postDataJSON().start ? route.continue() : route.abort()));
  const sent: unknown[] = [];
  await page.route("**/api/practice/results", async (route) => {
    sent.push(route.request().postDataJSON());
    await route.continue();
  });
  await pick(page, "top 2k words", "60 words");
  await expect(page.locator("section[aria-busy=false]")).toBeVisible();
  await page.waitForTimeout(500);
  await page.keyboard.type((await untyped(page)).slice(0, 5), { delay: 40 });
  await expect(count(page)).toHaveText(/^[01] \/ 60$/);
  await page.keyboard.type(await untyped(page), { delay: 40 });
  await expect(lastRound(page)).toBeVisible();
  expect(sent).toHaveLength(1);
  expect(sent[0]).toMatchObject({ level: 4, length: "words-60", difficulty: "", struck: false });
});
