// What a person does on the site, typed in a real browser. Every test is a
// new browser, so a new guest with no rounds.

import { execFileSync } from "node:child_process";
import { expect, type Page, test } from "@playwright/test";
import type { LearnResult, LearnStats, Portions, PracticeResult } from "../src/core/api-types.ts";
import { en, type Key } from "../src/core/texts/en.ts";
import { pl } from "../src/core/texts/pl.ts";
import { ru } from "../src/core/texts/ru.ts";

const DELAY = 70; // ms between presses: about 170 wpm, under the server's 400

/** named is the name a screen reader hears for a part of the page, in whatever language the page is in. */
const named = (key: Key) => new RegExp(`^(${[en, pl, ru].map((t) => t[key]).join("|")})$`);

/** The first visit's question, and what each step of Basics says. */
const QUESTION = en["checkin.title"];
const STEP = [
  en["welcome.step.0"],
  en["welcome.step.1"],
  en["welcome.step.2"],
  en["welcome.step.3"],
  en["welcome.step.4"],
] as const;

/** untyped is the visible text from the caret on. */
async function untyped(page: Page) {
  return page.locator("[data-text] > span[data-m='0']").allTextContents();
}

/** typeRound types what is shown until the round is over (its counter starts again or a card shows). */
async function typeRound(page: Page, wrongAt = -1) {
  let n = 0;
  for (let tries = 0; tries < 40; tries++) {
    const chars = await untyped(page);
    if (!chars.length) break;
    for (const c of chars) {
      await page.keyboard.press(n === wrongAt ? "x" : c === " " ? "Space" : c, { delay: 0 });
      n++;
      await page.waitForTimeout(DELAY);
    }
    if (
      (await page.getByRole("status").count()) ||
      (await page.getByRole("region", { name: named("name.result") }).count()) ||
      (await page.locator("[data-last-round]").count())
    )
      break;
    if ((await counter(page)).startsWith("0 /")) break;
  }
  return n;
}

const counter = async (page: Page) =>
  ((await page.locator("section[aria-busy] [data-count]").textContent()) ?? "").replace(/\s+/g, " ").trim();

/** answered: the first visit's question is behind the typist, as it is for anyone but a first visitor. */
async function answered(page: Page) {
  await page.addInitScript(() => localStorage.setItem("tt.checkedIn", "true"));
}

async function toLearn(page: Page) {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: QUESTION })).toBeVisible();
  await page.keyboard.press("1"); // the first visit's question: not yet, so Basics, and Learn from its first letters
  await expect(page.getByRole("heading", { name: STEP[0] })).toBeVisible();
  await page.getByRole("button", { name: "Learn", exact: true }).click();
  await expect(page.getByRole("region", { name: "Text to type" })).toHaveAttribute("aria-busy", "false");
}

/** toPractice opens Practice. */
async function toPractice(page: Page) {
  await answered(page);
  await page.goto("/");
  await page.getByRole("button", { name: "Practice" }).click();
  await expect(page.getByRole("region", { name: "Text to type" })).toHaveAttribute("aria-busy", "false");
}

/** spinTo steps a picker with the arrow keys until it shows the wanted value. */
async function spinTo(page: Page, name: string, value: string) {
  const picker = page.getByRole("spinbutton", { name });
  await picker.focus();
  for (const key of ["ArrowDown", "ArrowUp"]) {
    for (let i = 0; i < 12 && (await picker.getAttribute("aria-valuetext")) !== value; i++) await picker.press(key);
  }
  await expect(picker).toHaveAttribute("aria-valuetext", value);
}

test("the first visit's question gives way to a mode picked at the top, by click or alt and its number", async ({
  browser,
}) => {
  for (const pick of ["click", "alt"] as const) {
    const context = await browser.newContext();
    const page = await context.newPage();
    await page.goto("/");
    const question = page.getByRole("heading", { name: QUESTION });
    await expect(question).toBeVisible();
    const modes = page.getByRole("navigation", { name: "Modes" });
    if (pick === "click") await modes.getByRole("button", { name: "Practice", exact: true }).click();
    else await page.keyboard.press("Alt+3");
    await expect(modes.getByRole("button", { name: "Practice", exact: true })).toHaveAttribute("aria-current", "page");
    await expect(question).toHaveCount(0);
    await expect(page.getByRole("region", { name: "Text to type" })).toHaveAttribute("aria-busy", "false");
    // no answer was given: Learn keeps its first letters, and the question is not asked again
    await page.reload();
    await expect(page.getByRole("region", { name: "Text to type" })).toHaveAttribute("aria-busy", "false");
    await expect(question).toHaveCount(0);
    expect((await page.request.get("/api/learn/stats").then((r) => r.json())).unlocked).toBe(6);
    await context.close();
  }
});

test("the first visit asks first, before any mode: not yet goes to Basics, a little to Learn, yes to Practice; once", async ({
  browser,
}) => {
  const modes = (p: Page) => p.getByRole("navigation", { name: "Modes" });
  for (const [key, mode, landed] of [
    ["1", "Basics", STEP[0]],
    ["2", "Learn", ""],
    ["3", "Practice", ""],
  ] as const) {
    const context = await browser.newContext();
    const page = await context.newPage();
    await page.goto("/");
    await expect(page.getByRole("heading", { name: QUESTION })).toBeVisible();
    await page.keyboard.press(key);
    await expect(modes(page).getByRole("button", { name: mode, exact: true })).toHaveAttribute("aria-current", "page");
    if (landed) await expect(page.getByRole("heading", { name: landed })).toBeVisible();
    else await expect(page.getByRole("region", { name: "Text to type" })).toHaveAttribute("aria-busy", "false");
    // answered once: a reload, and Learn opened by hand, ask nothing
    await page.reload();
    await modes(page).getByRole("button", { name: "Learn", exact: true }).click();
    await expect(page.getByRole("region", { name: "Text to type" })).toHaveAttribute("aria-busy", "false");
    await expect(page.getByRole("heading", { name: QUESTION })).toHaveCount(0);
    // Learn starts where the answer put it: past its first letters for a typist who types a little or blind already
    const stats = await page.request.get("/api/learn/stats").then((r) => r.json());
    expect(stats.unlocked).toBe(key === "1" ? 6 : 10);
    await context.close();
  }
});

test("the first visit's board shows every letter, and under an answer the letters it starts with", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: QUESTION })).toBeVisible();
  const lit = page.locator("[data-key][data-lit]");
  await expect(lit).toHaveCount(26);
  await page.getByRole("button", { name: "Not yet" }).hover();
  await expect(lit).toHaveCount(2);
  await page.getByRole("button", { name: "A little" }).hover();
  await expect(lit).toHaveCount(10);
  await page.mouse.move(0, 0);
  await expect(lit).toHaveCount(26);
  // and by keyboard
  await page.getByRole("button", { name: "Not yet" }).focus();
  await expect(lit).toHaveCount(2);
});

test("the first visit takes one answer: a second one while the first is on its way opens nothing", async ({ page }) => {
  let release = () => {};
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  let answers = 0;
  await page.route("**/api/learn/checkin", async (route) => {
    answers++;
    await held;
    await route.continue();
  });
  await page.goto("/");
  await expect(page.getByRole("heading", { name: QUESTION })).toBeVisible();
  await page.keyboard.press("1");
  await expect(page.locator("[data-key][data-lit]")).toHaveCount(2); // the board shows the answer that was taken
  await page.keyboard.press("3");
  release();
  await expect(page.getByRole("heading", { name: STEP[0] })).toBeVisible();
  await page.waitForTimeout(300);
  await expect(page.getByRole("heading", { name: STEP[0] })).toBeVisible();
  expect(answers).toBe(1);
});

test("Basics: hammered arrow keys change the text twice a second at most, and it ends on the step picked last", async ({
  page,
}) => {
  await answered(page); // not the first visit: its question is answered
  await page.goto("/");
  await expect(page.getByRole("heading", { name: STEP[0] })).toBeVisible();
  await page.evaluate(() => {
    const times: number[] = [];
    let line = document.querySelector("main p[aria-label]");
    const look = () => {
      const now = document.querySelector("main p[aria-label]");
      if (now !== line) times.push(performance.now());
      line = now;
      requestAnimationFrame(look);
    };
    look();
    Object.assign(window, { times });
  });
  for (let n = 0; n < 24; n++) {
    await page.keyboard.press(n % 2 ? "ArrowLeft" : "ArrowRight");
    await page.waitForTimeout(60);
  }
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("heading", { name: STEP[2] })).toBeVisible();
  const times = await page.evaluate(() => (window as unknown as { times: number[] }).times);
  const gaps = times.slice(1).map((t, i) => t - (times[i] ?? 0));
  expect(gaps.length).toBeGreaterThan(1);
  expect(Math.min(...gaps), `ms between two texts: ${gaps.map(Math.round)}`).toBeGreaterThan(400);
});

test("in forced colours, which remove every background, the keys have an edge and the one to press is filled", async ({
  page,
}) => {
  await page.emulateMedia({ forcedColors: "active" });
  await answered(page); // not the first visit: its question is answered
  await page.goto("/");
  await expect(page.getByRole("heading", { name: STEP[0] })).toBeVisible();
  const face = (key: string) =>
    page.locator(`[data-key="${key}"] > .face`).evaluate((el) => {
      const { outlineStyle, backgroundColor } = getComputedStyle(el);
      return { outlineStyle, backgroundColor };
    });
  await expect.poll(async () => (await face("f")).backgroundColor).not.toBe((await face("j")).backgroundColor);
  for (const key of ["f", "j", "q", " "]) expect((await face(key)).outlineStyle, `the edge of ${key}`).toBe("solid");
});

test("Basics: five lines a step, then the next opens by itself; arrows go back and on; it ends in Learn", async ({
  page,
}) => {
  await page.goto("/");
  const step = (name: string) => expect(page.getByRole("heading", { name })).toBeVisible();
  await step(QUESTION);
  await page.keyboard.press("1"); // not yet: Basics
  await step(STEP[0]);
  await page.keyboard.press("j"); // wrong: F comes first
  await step(STEP[0]);
  const shown = page.locator("main p[aria-label]");
  await expect(shown).toHaveAttribute("aria-label", "fj");
  // five lines of the same keys, each a fresh one, then the second step
  for (let n = 0; n < 5; n++) {
    const line = (await shown.getAttribute("aria-label")) ?? "";
    expect(line).toMatch(/^[fj ]+$/);
    for (const ch of line) await page.keyboard.press(ch === " " ? "Space" : ch);
    if (n < 4) await expect(shown).not.toHaveAttribute("aria-label", line);
  }
  await step(STEP[1]);
  await expect(shown).toHaveAttribute("aria-label", "asdf jkl;");
  await page.keyboard.press("ArrowLeft");
  await step(STEP[0]);
  await page.keyboard.press("ArrowRight");
  await step(STEP[1]);
  await page.getByRole("button", { name: STEP[4] }).click();
  await expect(shown).toHaveAttribute("aria-label", "sad lad fed led all fall sale deal");
  // the click leaves no focus on the step: Space is typed into the line, and does not open the step again
  for (const key of ["s", "a", "d", "Space"]) await page.keyboard.press(key);
  await expect(shown.locator("span.text-ink")).toHaveCount(4);
  // Enter is next to the ; of the lines: a slip onto it leaves the step as it is
  await page.keyboard.press("Enter");
  await page.waitForTimeout(600);
  await expect(shown.locator("span.text-ink")).toHaveCount(4);
  await page.keyboard.press("ArrowRight");
  await step("You know the basics");
  await page.waitForTimeout(600); // the card takes no key in its first half second
  await page.keyboard.press("ArrowLeft"); // back to the last step, and on again
  await step(STEP[4]);
  await page.keyboard.press("ArrowRight");
  await step("You know the basics");
  await page.getByRole("button", { name: STEP[4] }).click(); // the steps are still there to click
  await step(STEP[4]);
  await page.keyboard.press("ArrowRight");
  await step("You know the basics");
  await page.waitForTimeout(600);
  await page.keyboard.press("Enter");
  // Learn, with no question: it was asked on the first visit
  await expect(
    page.getByRole("navigation", { name: "Modes" }).getByRole("button", { name: "Learn", exact: true }),
  ).toHaveAttribute("aria-current", "page");
  await expect(page.locator("[data-text]")).toBeVisible();
  await expect(page.getByRole("heading", { name: QUESTION })).toHaveCount(0);
});

const HOW: Key[] = ["welcome.step.0", "welcome.step.1", "welcome.step.2", "welcome.step.3", "welcome.step.4"];

for (const lang of ["en", "ru"]) {
  test(`Basics: every step says how on the screen, and its line fits the frame and stands at one height, ${lang}`, async ({
    page,
  }) => {
    await page.addInitScript((l) => localStorage.setItem("tt.lang", JSON.stringify(l)), lang);
    await answered(page); // not the first visit: its question is answered
    await page.goto("/");
    const section = page.getByRole("region", { name: named("name.line") });
    const line = section.locator("p[aria-label]");
    const tops = new Set<number>();
    for (let step = 0; step < 5; step++) {
      await expect(line).toBeVisible();
      // a step comes in moving up: measured once it has landed
      await page.evaluate(() =>
        Promise.all(
          document
            .getAnimations()
            .filter((a) => a.effect?.getComputedTiming().iterations !== Number.POSITIVE_INFINITY)
            // an animation cut short by the next one rejects; it has stopped moving all the same
            .map((a) => a.finished.catch(() => undefined)),
        ).then(() => undefined),
      );
      // how to do the step, read on the screen, not only by a screen reader
      const how = await section.getByText((lang === "en" ? en : ru)[HOW[step] ?? "welcome.step.0"]).boundingBox();
      expect(how?.height ?? 0, `step ${step + 1} says how`).toBeGreaterThan(16);
      const [frame, box] = [await section.boundingBox(), await line.boundingBox()];
      expect(box?.x, `step ${step + 1} starts in the frame`).toBeGreaterThanOrEqual(frame?.x ?? 0);
      expect((box?.x ?? 0) + (box?.width ?? 0), `step ${step + 1} ends in the frame`).toBeLessThanOrEqual(
        (frame?.x ?? 0) + (frame?.width ?? 0),
      );
      tops.add(Math.round((box?.y ?? 0) + (box?.height ?? 0) / 2));
      await page.keyboard.press("ArrowRight");
    }
    // a smaller line is centred to a fraction of a pixel: one pixel is not a jump
    expect(Math.max(...tops) - Math.min(...tops), `the line's height in each step: ${[...tops]}`).toBeLessThanOrEqual(
      1,
    );
  });
}

test("Basics: a step lights its line's keys from the start, and step one's bumps pulse until the first key", async ({
  page,
}) => {
  await answered(page); // not the first visit: its question is answered
  await page.goto("/");
  await expect(page.getByRole("heading", { name: STEP[0] })).toBeVisible();
  const lit = page.locator("[data-key][data-lit]");
  await expect(lit).toHaveCount(2); // f and j, before any key
  const pulsing = page.locator(".bump.pulse");
  await expect(pulsing).toHaveCount(2);
  await page.keyboard.press("f");
  await expect(pulsing).toHaveCount(0);
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("heading", { name: STEP[1] })).toBeVisible();
  await expect(lit).toHaveCount(8); // a s d f j k l ;
  // the line changes, the board does not: a step's keys are the same for all its lines
  const shown = page.locator("main p[aria-label]");
  const open = () => lit.evaluateAll((keys) => keys.map((k) => k.getAttribute("data-key")).join(""));
  const keys = await open();
  for (let n = 0; n < 2; n++) {
    const line = (await shown.getAttribute("aria-label")) ?? "";
    for (const ch of line) await page.keyboard.press(ch === " " ? "Space" : ch);
    await expect(shown).not.toHaveAttribute("aria-label", line);
    expect(await open()).toBe(keys);
  }
  await expect(pulsing).toHaveCount(0);
  await page.keyboard.press("ArrowLeft");
  await expect(lit).toHaveCount(2);
});

test("Basics: a key during the tick after a line goes on at once, and is not lost", async ({ page }) => {
  await answered(page); // not the first visit: its question is answered
  await page.goto("/");
  await expect(page.getByRole("heading", { name: STEP[0] })).toBeVisible();
  const shown = page.locator("main p[aria-label]");
  const tick = page.locator("[data-tick]");
  for (const ch of "fj") await page.keyboard.press(ch);
  await expect(tick).toHaveClass(/opacity-100/); // the line is done
  await page.keyboard.press("f"); // typed on at once, as a fast typist does
  // no wait for the tick's timer: the next line is there, and the f counts on it if it starts with f
  expect(await tick.getAttribute("class")).toMatch(/opacity-0/);
  const line = (await shown.getAttribute("aria-label")) ?? "";
  const typed = await page.locator("main p[aria-label] > span.text-ink").count();
  expect(typed).toBe(line.startsWith("f") ? 1 : 0);
});

test("Basics: the caret of the modes stands at the letter to type, at a space and after the last letter", async ({
  page,
}) => {
  await answered(page); // not the first visit: its question is answered
  await page.goto("/");
  await page.getByRole("button", { name: STEP[3] }).click();
  const shown = page.locator("main p[aria-label]");
  const line = (await shown.getAttribute("aria-label")) ?? "";
  // how far the caret's cell is from the cell of the character to type, the end of the line after the last one
  const off = () =>
    page.evaluate(async () => {
      await new Promise((r) => setTimeout(r, 150)); // the glide is over
      const caret = document.querySelector("[data-caret]")?.getBoundingClientRect();
      const letters = [...document.querySelectorAll("main p[aria-label] > span")];
      const at = letters.findIndex((l) => !l.classList.contains("text-ink"));
      const box = letters.at(at)?.getBoundingClientRect();
      return caret && box ? Math.abs(caret.x - (at < 0 ? box.right : box.x)) : Number.NaN;
    });
  expect(await off()).toBeLessThan(1);
  for (const ch of line) {
    await page.keyboard.press(ch === " " ? "Space" : ch);
    expect(await off(), `after ${ch}`).toBeLessThan(1);
  }
  await expect(page.locator("[data-caret]")).toHaveCount(1);
});

test("Basics: the line of every step has the text size of the other modes", async ({ page }) => {
  await toPractice(page);
  const size = (q: string) =>
    page
      .locator(q)
      .first()
      .evaluate((el) => getComputedStyle(el).fontSize);
  const practice = await size("[data-text]");
  await page.getByRole("button", { name: "Basics", exact: true }).click();
  for (let step = 1; step <= 5; step++) {
    await expect(page.locator("main p[aria-label]")).toHaveCount(1);
    expect(await size("main p[aria-label]"), `step ${step}`).toBe(practice);
    await page.keyboard.press("ArrowRight");
  }
});

test("Basics: a wrong key strikes the letter to type through, and the caret waits before it", async ({ page }) => {
  await answered(page); // not the first visit: its question is answered
  await page.goto("/");
  const first = page.locator("main p[aria-label] > span").first();
  await page.keyboard.press("k");
  await expect(first).toHaveCSS("text-decoration-line", "line-through");
  await page.keyboard.press("f");
  await expect(first).toHaveCSS("text-decoration-line", "none");
});

test("Basics: a step's tab is ticked only when its five lines are typed through", async ({ page }) => {
  await answered(page); // not the first visit: its question is answered
  await page.goto("/");
  await expect(page.getByRole("heading", { name: STEP[0] })).toBeVisible();
  const shown = page.locator("main p[aria-label]");
  const tab = page.getByRole("button", { name: STEP[0] });
  const typeLine = async () => {
    const line = (await shown.getAttribute("aria-label")) ?? "";
    for (const ch of line) await page.keyboard.press(ch === " " ? "Space" : ch);
    await expect(shown).not.toHaveAttribute("aria-label", line); // past the tick: the next line is up
  };
  await typeLine(); // one line of five, then on to the next step by hand
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("heading", { name: STEP[1] })).toBeVisible();
  await expect(tab).not.toHaveAccessibleName(/5 of 5 lines$/);
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByRole("heading", { name: STEP[0] })).toBeVisible();
  for (let n = 0; n < 5; n++) await typeLine();
  await expect(page.getByRole("heading", { name: STEP[1] })).toBeVisible();
  await expect(tab).toHaveAccessibleName(/5 of 5 lines$/);
});

test("Basics: the space bar counts the lines of a step and moves on with every letter; the step's name says it too", async ({
  page,
}) => {
  await answered(page); // not the first visit: its question is answered
  await page.goto("/");
  await expect(page.getByRole("heading", { name: STEP[0] })).toBeVisible();
  const shown = page.locator("main p[aria-label]");
  const step = page.getByRole("button", { name: STEP[0] });
  const space = page.getByRole("region", { name: "Keyboard" }).locator("[data-key=' ']");
  const done = async () => Number(await space.getAttribute("data-fill"));
  await expect(step).toHaveAccessibleName(`1. ${STEP[0]} 0 of 5 lines`);
  await expect(space).toHaveText("0 / 5");
  expect(await done()).toBe(0);
  await page.keyboard.press("f");
  await expect.poll(done).toBe(0.1);
  await page.keyboard.press("j");
  await expect(shown).not.toHaveAttribute("aria-label", "fj"); // the next line is up
  await expect(step).toHaveAccessibleName(`1. ${STEP[0]} 1 of 5 lines`);
  await expect(space).toHaveText("1 / 5");
  expect(await done()).toBe(0.2);
});

test("Basics: the fingers of the open keys are named above the board", async ({ page }) => {
  await answered(page); // not the first visit: its question is answered
  await page.goto("/");
  await expect(page.getByRole("heading", { name: STEP[0] })).toBeVisible();
  const names = page.getByRole("region", { name: "Keyboard" }).locator(".name:visible");
  await expect(names).toHaveText(["index", "index"]);
  await page.keyboard.press("ArrowRight");
  await expect(names).toHaveText(["pinky", "ring", "middle", "index", "index", "middle", "ring", "pinky"]);
});

test("Basics is left for Learn in one step, by Esc or by the last key of the row", async ({ page }) => {
  await answered(page); // not the first visit: its question is answered
  await page.goto("/");
  const learn = page.getByRole("navigation", { name: "Modes" }).getByRole("button", { name: "Learn", exact: true });
  for (const way of ["key", "mouse"] as const) {
    await page.getByRole("button", { name: "Basics" }).click();
    await expect(page.getByRole("heading", { name: STEP[0] })).toBeVisible();
    if (way === "key") await page.keyboard.press("Escape");
    else await page.getByRole("button", { name: "Skip to Learn" }).click();
    await expect(learn).toHaveAttribute("aria-current", "page");
  }
});

test("a round's result fits a phone's width, in Russian", async ({ page }) => {
  test.slow(); // a whole round at a human pace, beside the other tests
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    for (const [k, v] of Object.entries({ lang: "ru", screen: "practice", checkedIn: true }))
      localStorage.setItem(`tt.${k}`, JSON.stringify(v));
  });
  await page.goto("/");
  await expect(page.getByRole("region", { name: named("name.text") })).toHaveAttribute("aria-busy", "false");
  await typeRound(page);
  await expect(page.locator("[data-last-round]")).toBeVisible();
  await page.keyboard.press("Enter");
  const result = page.getByRole("region", { name: named("name.result") });
  await expect(result).toBeVisible();
  // the rows come up into their places: measured where they stand, not on the way
  await result.evaluate((s) => Promise.all(s.getAnimations({ subtree: true }).map((a) => a.finished)));
  const out = await result.evaluate((section) => {
    const frame = section.getBoundingClientRect();
    return [...section.querySelectorAll("b, span")]
      .filter((e) => {
        const r = e.getBoundingClientRect();
        return (
          r.width > 0 &&
          (r.left < frame.left - 1 || r.right > frame.right + 1 || r.top < frame.top - 1 || r.bottom > frame.bottom + 1)
        );
      })
      .map((e) => e.textContent?.trim().slice(0, 20) || String(e.getAttribute("class")).slice(0, 60));
  });
  expect(out, "nothing of the result sticks out of it").toEqual([]);
});

test("a Learn round is typed and saved, its numbers over the next one until that one's first key", async ({ page }) => {
  test.slow(); // a whole round at a human pace, beside the other tests
  await toLearn(page);
  await expect(page.getByRole("region", { name: "Keyboard" })).toBeVisible();
  await typeRound(page, 3);
  // the next round stands at once, with the keyboard, the round's speed and accuracy over it in the count's place,
  // numbers alone; the footer names the way on
  const line = page.locator("[data-last-round]");
  await expect(line).toHaveText(/^\d+wpm.*\d+%/);
  await expect(page.getByRole("contentinfo").locator("kbd").filter({ hasText: /^tab$/ })).toHaveCount(1);
  const stats = await page.request.get("/api/learn/stats").then((r) => r.json());
  expect(stats.history.count).toBe(1);
  await expect(page.getByRole("region", { name: "Keyboard" })).toBeVisible();
  // the next round's first letter is its first letter, and the count takes the numbers' place
  await page.keyboard.press((await untyped(page))[0] ?? "a");
  await expect(page.locator("[data-text] > span[data-m='1']")).toHaveCount(1);
  await expect(line).toHaveCount(0);
  await expect.poll(() => counter(page)).toBe("0 / 30");
});

test("a round whose save the connection drops is saved when the browser is online again", async ({ page, context }) => {
  test.slow(); // a whole round at a human pace, beside the other tests
  await toLearn(page);
  // online up to the last two words, then the connection drops for the end of the round
  for (let pass = 0; pass < 40 && !(await counter(page)).startsWith("28 /"); pass++) {
    for (const c of await untyped(page)) {
      await page.keyboard.press(c === " " ? "Space" : c, { delay: 0 });
      await page.waitForTimeout(DELAY);
      if ((await counter(page)).startsWith("28 /")) break;
    }
  }
  await context.setOffline(true);
  await typeRound(page);
  await expect(
    page.getByText("The network wandered off — this round waits here and goes once it's back."),
  ).toBeVisible();
  await context.setOffline(false);
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();
  const stats = await page.request.get("/api/learn/stats").then((r) => r.json());
  expect(stats.history.count).toBe(1);
});

test("a round the server is too busy for waits in the browser and goes later, said in the page's words", async ({
  page,
}) => {
  test.slow(); // a whole round at a human pace, beside the other tests
  let busy = true;
  await page.route("**/api/learn/results", (route) =>
    busy
      ? route.fulfill({ status: 429, json: { error: "too many requests: try again in a moment" } })
      : route.continue(),
  );
  await toLearn(page);
  await typeRound(page);
  await expect(
    page.getByText("The network wandered off — this round waits here and goes once it's back."),
  ).toBeVisible();
  await expect(page.getByText(/too many requests/)).toHaveCount(0);
  busy = false;
  await page.evaluate(() => window.dispatchEvent(new Event("online")));
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();
  const stats = await page.request.get("/api/learn/stats").then((r) => r.json());
  expect(stats.history.count).toBe(1);
});

test("a saved round whose stats then do not come is not called lost", async ({ page }) => {
  test.slow(); // a whole round at a human pace, beside the other tests
  let saved = false;
  await page.route("**/api/learn/results", async (route) => {
    await route.continue();
    saved = true;
  });
  await page.route("**/api/learn/stats", (route) =>
    saved ? route.fulfill({ status: 500, json: { error: "internal error" } }) : route.continue(),
  );
  await toLearn(page);
  await typeRound(page);
  await expect(page.getByText("The server is daydreaming — try again in a moment.")).toBeVisible();
  await expect(page.getByText(/this round waits here|isn't saved/)).toHaveCount(0);
  const stats = await page.request.get("/api/learn/stats").then((r) => r.json());
  expect(stats.history.count).toBe(1);
});

test("Practice's first rounds coming hard offer Learn, at once after the third; Enter goes there", async ({ page }) => {
  test.slow(); // a whole round at a human pace, beside the other tests
  await answered(page); // not the first visit: its question is answered
  await page.goto("/");
  // two slow rounds the typist has behind them already
  const keys = Array.from({ length: 9 }, (_, i) => ({ char: "sad"[i % 3], errors: 0, ms: 200 }));
  for (const wpm of [12, 14]) {
    const data = { keys, wpm, accuracy: 96, length: "words-30", perSecond: [5, 5, 5], level: 1 };
    expect((await page.request.post("/api/practice/results", { data })).ok()).toBe(true);
  }
  await page.getByRole("button", { name: "Practice" }).click();
  await expect(page.getByRole("region", { name: "Text to type" })).toHaveAttribute("aria-busy", "false");
  await typeRound(page);
  await expect(page.getByRole("heading", { name: "Learn may suit you better" })).toBeVisible();
  // the middle of the three, as the server judges: one fast round among slow ones is not a fast typist
  await expect(page.getByText("14 wpm, 96% accuracy so far.")).toBeVisible();
  await page.waitForTimeout(600); // the card takes no key in its first half second
  await page.keyboard.press("Enter");
  await expect(page.getByRole("navigation", { name: "Modes" }).getByRole("button", { name: "Learn" })).toHaveAttribute(
    "aria-current",
    "page",
  );
});

test("a round's result says its numbers without arrows against the round before", async ({ page }) => {
  test.slow(); // a whole round at a human pace, beside the other tests
  await answered(page); // not the first visit: its question is answered
  await page.goto("/");
  // a round behind the typist, so there is one before to set this one against
  const keys = Array.from({ length: 9 }, (_, i) => ({ char: "sad"[i % 3], errors: 0, ms: 200 }));
  const data = { keys, wpm: 40, accuracy: 90, length: "words-30", perSecond: [5, 5, 5], level: 1 };
  expect((await page.request.post("/api/practice/results", { data })).ok()).toBe(true);
  await page.getByRole("button", { name: "Practice" }).click();
  await expect(page.getByRole("region", { name: "Text to type" })).toHaveAttribute("aria-busy", "false");
  await typeRound(page);
  const line = page.locator("[data-last-round]");
  await expect(line).toBeVisible();
  await expect(line).not.toContainText(/[▲▼]/);
  await page.keyboard.press("Enter");
  const result = page.getByRole("region", { name: "Result" });
  await expect(result.getByText("speed", { exact: true })).toBeVisible();
  await expect(result).not.toContainText(/[▲▼]/);
});

test("Practice: a round's result stays until Tab, whatever else is pressed; Enter opens it in the round's place", async ({
  page,
}) => {
  test.slow(); // a whole round at a human pace, beside the other tests
  await answered(page); // not the first visit: its question is answered
  await page.goto("/");
  await page.getByRole("button", { name: "Practice" }).click();
  await expect(page.getByRole("region", { name: "Text to type" })).toHaveAttribute("aria-busy", "false");
  const text = page.locator("[data-text-block]");
  const typed = page.locator("[data-text] > span[data-m='1']");
  const line = page.locator("[data-last-round]");
  await typeRound(page);
  // first the round's numbers over the next round, alone; the footer names the way on and the way to the rest
  const result = page.getByRole("region", { name: "Result" });
  await expect(line.locator("kbd")).toHaveCount(0);
  const footer = page.getByRole("contentinfo").locator("[data-keys] kbd");
  await expect(footer.first()).toHaveText("tab");
  await expect(footer.nth(1)).toHaveText("enter");
  await expect(result).toHaveCount(0);
  // a letter or a space pressed on from the round types nothing and leaves the line, which names the way on
  const first = (await untyped(page))[0] ?? "a";
  await page.keyboard.press(first);
  await page.keyboard.press("Space");
  await expect(line).toBeVisible();
  await expect(typed).toHaveCount(0);
  const place = await text.boundingBox();
  await page.keyboard.press("Enter");
  // a screen of its own: the round is not seen under it, and keeps its place for the next round
  // a first round measures where the typist is, the goal is set from it: no goal to reach yet, said as an event
  await expect(result.getByText("measuring your speed: 1 of 3")).toBeVisible();
  await expect(result.getByText("goal reached")).toHaveCount(0);
  await expect(result.locator("svg line[stroke-dasharray]")).toHaveCount(0); // and no goal's line on the chart
  await expect(result.locator("svg path")).toHaveCount(2); // the round as a line, and the field under it
  await expect(page.locator("kbd:visible").filter({ hasText: /^tab$/ })).toHaveCount(1); // the screen names the way on, once
  await expect(result.locator("kbd")).toHaveCount(0); // in the footer, as every screen's keys are
  await expect(text).toBeHidden();
  expect(await text.boundingBox()).toEqual(place);
  // on a Russian layout too, a letter leaves it standing
  await pressOnRussian(page, first);
  await expect(result).toBeVisible();
  // Tab puts the result away, and the next round, already there, begins with its first letter
  await page.keyboard.press("Tab");
  await expect(result).toBeHidden();
  await expect(line).toHaveCount(0);
  await expect.poll(() => counter(page)).toBe("0 / 30");
  // the new round's own tab is a new round, not the way on from a result
  await expect(page.getByRole("contentinfo").locator("[data-keys]")).toHaveText(/^tab\s*new round$/);
  await page.keyboard.press((await untyped(page))[0] ?? "a");
  await expect(typed).toHaveCount(1);
});

test("on a pause a key that types nothing wakes the round, and the page does not blink", async ({ page }) => {
  await toLearn(page);
  const chars = await untyped(page);
  for (const c of chars.slice(0, chars.indexOf(" ") + 1)) await page.keyboard.press(c === " " ? "Space" : c);
  test.slow(); // the long pause comes after 8 s of nothing
  const paused = page.getByText("Still there? Your round is safe — press any key.");
  await expect(paused).toBeVisible({ timeout: 12_000 });
  await page.keyboard.press("Space"); // at a word's start a space types nothing
  // the notice goes and stays gone, as after any key; the page around stays, as nothing was typed
  await expect(paused).toBeHidden();
  await page.waitForTimeout(700);
  await expect(paused).toBeHidden();
  await expect(page.locator(".calm.away")).toHaveCount(0);
  await expect(page.locator("[data-text] > span[data-m='1']")).toHaveCount(chars.indexOf(" ") + 1);
});

// the Russian layout over QWERTY's letters: what each key gives when the system is set to it
const RU: Record<string, string> = Object.fromEntries(
  [..."qwertyuiopasdfghjklzxcvbnm"].map((c, i) => [c, "йцукенгшщзфывапролдячсмить"[i] ?? ""]),
);
/** pressOnRussian presses the key of the Latin letter c as a Russian layout gives it: another letter, the same key. */
async function pressOnRussian(page: Page, c: string) {
  await page.evaluate(
    ([key, code]) => window.dispatchEvent(new KeyboardEvent("keydown", { key, code, bubbles: true, cancelable: true })),
    [c === " " ? " " : (RU[c] ?? c), c === " " ? "Space" : `Key${c.toUpperCase()}`],
  );
}

test("on a non-Latin layout a key types the Latin letter on it, with no warning, in the modes and in Basics", async ({
  page,
}) => {
  await toLearn(page);
  for (const c of (await untyped(page)).slice(0, 3)) await pressOnRussian(page, c);
  await expect(page.locator("[data-text] > span[data-m='1']")).toHaveCount(3);
  await expect(page.getByText("Wrong keyboard layout")).toHaveCount(0);

  await page.getByRole("button", { name: "Basics" }).click();
  const line = (await page.locator("main p[aria-label]").getAttribute("aria-label")) ?? "";
  for (const c of line) await pressOnRussian(page, c);
  await expect(page.locator("[data-tick]")).toHaveClass(/opacity-100/); // the line is done
  // a letter AltGr gives (ą on a Polish layout) is not the key's letter: it types nothing
  await page.evaluate(() =>
    window.dispatchEvent(
      new KeyboardEvent("keydown", { key: "ą", code: "KeyA", ctrlKey: true, altKey: true, bubbles: true }),
    ),
  );
  await expect(page.getByText("Wrong keyboard layout")).toHaveCount(0);
});

test("a wrong letter is marked, the caret moves on and Backspace takes it back", async ({ page }) => {
  await toLearn(page);
  const first = (await untyped(page))[0] ?? "";
  const wrong = first === "x" ? "q" : "x";
  await page.keyboard.press(wrong);
  const marked = page.locator("[data-text] > span[data-m='2']");
  await expect(marked).toHaveCount(1);
  await page.keyboard.press("Backspace");
  await expect(marked).toHaveCount(0);
});

/** caretToInk is how far the caret's bar is from the ink of the letters on both sides of it, in px of the screen, read
 * from the font's shapes once the glide is over; null beside a space or at a line's end. */
const caretToInk = (page: Page) =>
  page.evaluate(async () => {
    await new Promise((r) => setTimeout(r, 120));
    const caret = document.querySelector("[data-caret]");
    const letters = [...document.querySelectorAll<HTMLElement>("[data-text] > span[data-m]")];
    const i = letters.findIndex((s) => s.dataset.m === "0");
    const [before, next] = [letters[i - 1], letters[i]];
    const pen = document.createElement("canvas").getContext("2d");
    if (!caret || !next || !pen || !next.textContent?.trim()) return null;
    const zoom = caret.currentCSSZoom ?? 1;
    const bar = getComputedStyle(caret, "::before");
    const left = caret.getBoundingClientRect().x + Number.parseFloat(bar.left) * zoom;
    const ink = (el: HTMLElement) => {
      const style = getComputedStyle(el);
      // measured large: at the text's size the browser rounds the ink's edges to whole pixels
      pen.font = `${style.fontWeight} 1000px ${style.fontFamily}`;
      const m = pen.measureText(el.textContent ?? "");
      const scale = (Number.parseFloat(style.fontSize) / 1000) * zoom;
      const x = el.getBoundingClientRect().x;
      return { left: x - m.actualBoundingBoxLeft * scale, right: x + m.actualBoundingBoxRight * scale };
    };
    const typed = before?.textContent?.trim() && before.offsetTop === next.offsetTop ? ink(before).right : -1e6;
    return { before: left - typed, after: ink(next).left - left - Number.parseFloat(bar.width) * zoom };
  });

for (const [size, rounding] of [
  [{ width: 1366, height: 768 }, 0],
  // the page is drawn 1.15 times bigger: a letter is no whole number of pixels wide, and the caret goes to a whole one
  [{ width: 1700, height: 900 }, 0.5],
] as const) {
  test(`the caret stands between two letters and covers neither, ${size.width}×${size.height}`, async ({ page }) => {
    await page.setViewportSize(size);
    await toPractice(page);
    let seen = 0;
    let last = "";
    for (const c of (await untyped(page)).slice(0, 34)) {
      const gap = await caretToInk(page);
      if (gap) {
        seen++;
        // only the font's widest letter, w, leaves less room than the caret takes, and is drawn over it
        const least = (letter = "") => (letter === "w" ? -0.5 : 0) - rounding;
        expect(gap.before, `clear of the ${last} typed`).toBeGreaterThan(least(last));
        expect(gap.after, `clear of the ${c} to type`).toBeGreaterThan(least(c));
      }
      await page.keyboard.press(c === " " ? "Space" : c);
      last = c;
    }
    expect(seen).toBeGreaterThan(20);
  });
}

test("Learn has the caret of every mode, and the letter to type in its finger's colour", async ({ page }) => {
  await toPractice(page);
  const caret = () =>
    page.locator("[data-caret]").evaluate((el) => {
      const s = getComputedStyle(el, "::before");
      return { color: s.backgroundColor, width: s.width, height: s.height };
    });
  const practice = await caret();
  await page.getByRole("button", { name: "Learn", exact: true }).click();
  await expect(page.getByRole("region", { name: "Text to type" })).toHaveAttribute("aria-busy", "false");
  const fingers: { color: string; light: string }[] = Object.values(
    (await (await page.request.get("/api/layout")).json()).fingers,
  );
  const colors = await page.evaluate(
    (all) => {
      const el = document.createElement("i");
      return all.map((c) => {
        el.style.color = c;
        return el.style.color;
      });
    },
    fingers.map((f) => f.color),
  );
  for (const c of (await untyped(page)).slice(0, 12)) {
    expect(await caret(), "one size and colour in both modes").toEqual(practice);
    const coloured = page.locator("[data-text] > span[style*='color']");
    await expect(coloured).toHaveCount(1);
    await expect(coloured).toHaveText(c);
    await expect(coloured).toHaveAttribute("data-m", "0");
    if (c !== " ") expect(colors).toContain(await coloured.evaluate((el) => el.style.color));
    await page.keyboard.press(c === " " ? "Space" : c);
  }
});

test("letters typed past a word, wrong ones and skipped ones move no letter of the text", async ({ page }) => {
  await toPractice(page);
  const places = () =>
    page.$$eval("[data-text] > span[data-m]", (all) =>
      all.slice(0, 80).map((el) => {
        const s = getComputedStyle(el);
        return [(el as HTMLElement).offsetLeft, (el as HTMLElement).offsetTop, s.fontWeight, s.fontSize].join(" ");
      }),
    );
  const before = await places();
  const letters = await untyped(page);
  const space = letters.indexOf(" ");
  for (const c of letters.slice(0, space)) await page.keyboard.press(c);
  for (const c of "xyzxyz") await page.keyboard.press(c); // past the word's end
  await expect(page.locator("[data-text] > span:not([data-m])")).toHaveText("xyzxyz");
  expect(await places(), "with letters typed past the word").toEqual(before);
  await page.keyboard.press("Space");
  await page.keyboard.press(letters[space + 1] === "x" ? "z" : "x"); // a wrong letter
  await page.keyboard.press("Space"); // the rest of the word is skipped
  // both are struck through: a mistake is seen without its colour
  for (const mark of ["2", "3"])
    for (const el of await page.locator(`[data-text] > span[data-m='${mark}']`).all())
      await expect(el).toHaveCSS("text-decoration-line", "line-through");
  expect(await places(), "with a wrong letter and a word skipped").toEqual(before);
});

test("while you type only the text and its count stay: Practice's rail and switches go, Learn's rail dims but its letter in work", async ({
  page,
}) => {
  const opacity = (sel: string) =>
    page
      .locator(sel)
      .first()
      .evaluate((el) => Number(getComputedStyle(el).opacity));
  await page.goto("/");
  await expect(page.getByRole("heading", { name: QUESTION })).toBeVisible();
  await page.keyboard.press("3"); // the first visit's question: yes, so Practice
  await expect(page.getByRole("region", { name: "Text to type" })).toHaveAttribute("aria-busy", "false");
  // one row over the text: the count on the text's left edge, the round's switches at its right. Read once the screen
  // has come in
  await page.waitForFunction(
    () =>
      !document
        .getAnimations()
        .some(
          (a) => a.playState === "running" && a.effect?.getComputedTiming().iterations !== Number.POSITIVE_INFINITY,
        ),
  );
  const count = await page.locator("[data-count]").boundingBox();
  const text = await page.locator("[data-text-window]").boundingBox(); // the window the text shows in
  expect(count && text && Math.abs(count.x - text.x)).toBeLessThan(2);
  expect(count && text && count.y + count.height <= text.y).toBe(true);
  const goal = page.getByRole("spinbutton", { name: "Speed goal" });
  const switches = await page.locator("[data-under]").boundingBox();
  expect(switches && text && Math.abs(switches.x + switches.width - (text.x + text.width))).toBeLessThan(2);
  expect(switches && text && switches.y + switches.height <= text.y).toBe(true);
  expect(switches && count && Math.abs(switches.y + switches.height / 2 - (count.y + count.height / 2))).toBeLessThan(
    3,
  );
  await page.mouse.move(1, 1);
  for (const c of (await untyped(page)).slice(0, 4)) await page.keyboard.press(c === " " ? "Space" : c);
  await expect.poll(() => opacity("[data-mode-line] .rail")).toBe(0);
  await expect
    .poll(() => goal.evaluate((el) => Number(getComputedStyle(el.closest("[data-under]") ?? el).opacity)))
    .toBe(0);
  expect(await opacity("[data-count]")).toBe(1);

  await page.getByRole("button", { name: "Learn", exact: true }).click();
  await expect(page.getByRole("region", { name: "Text to type" })).toHaveAttribute("aria-busy", "false");
  await page.mouse.move(1, 1);
  for (const c of (await untyped(page)).slice(0, 4)) await page.keyboard.press(c === " " ? "Space" : c);
  await expect.poll(() => opacity("[data-mode-line] .st:not(.ringed)")).toBeLessThan(0.5);
  expect(await opacity("[data-mode-line] .st.ringed")).toBe(1);
});

test("Practice's rail has a dot a round on the way to the next level, which says what opens it", async ({ page }) => {
  await answered(page); // not the first visit: its question is answered
  await page.goto("/");
  await page.getByRole("button", { name: "Practice" }).click();
  // the next level's tip says what opens it
  const next = page.getByRole("button", { name: "500", exact: true });
  await next.hover();
  const said = page.locator("#tip");
  await expect(said).toHaveText(/^(\d+) more rounds? at your goal speed opens? the top 500 words$/);
  const left = Number(/^\d+/.exec((await said.textContent()) ?? "")?.[0]);
  // the line from 200 to 500 has a dot for each round but the last, which is the station; none filled yet
  const dots = page.locator("[data-dot]");
  await expect(dots).toHaveCount(left - 1);
  await expect(page.locator("[data-dot].filled")).toHaveCount(0);
  const middle = (box: { x: number; width: number } | null) => (box ? box.x + box.width / 2 : 0);
  const from = middle(await page.getByText("200", { exact: true }).boundingBox());
  const to = middle(await next.boundingBox());
  for (const box of await dots.evaluateAll((els) => els.map((e) => e.getBoundingClientRect().toJSON())))
    expect(middle(box) > from && middle(box) < to).toBe(true);
  // under the rail the same in words, read before a round without a hover
  await expect(page.locator("[data-mode-line] [data-rail-note]")).toHaveText((await said.textContent()) ?? "");
});

test("Learn: a click on an open letter makes the rounds lean on it, and a click on it again gives the choice back", async ({
  page,
}) => {
  await toLearn(page);
  const letters = page.locator("[data-mode-line]");
  const round = (focus: string) =>
    page.waitForResponse((r) => {
      const body = r.url().endsWith("/api/learn/portion") ? r.request().postDataJSON() : null;
      return body?.start === true && body.focus === focus;
    });
  const picked = round("a");
  await letters.getByRole("button", { name: "a", exact: true }).click();
  expect((await (await picked).json()).portions[0].focus).toBe("a");
  await expect(letters.getByRole("button", { name: "a", exact: true })).toHaveAttribute("aria-pressed", "true");
  // the pick is shown as a fill under the letter, not as an underline (an underline marks a link)
  await page.mouse.move(0, 0);
  const label = letters.getByRole("button", { name: "a", exact: true }).locator("> span");
  await expect(label).toHaveClass(/picked/);
  expect(await label.evaluate((el) => getComputedStyle(el).textDecorationLine)).toBe("none");
  // the pick is kept: the next visit leans on the same letter
  const again = round("a");
  await page.reload();
  await again;
  await expect(letters.getByRole("button", { name: "a", exact: true })).toHaveAttribute("aria-pressed", "true");
  const back = round("");
  await letters.getByRole("button", { name: "a", exact: true }).click();
  await back;
  await expect(letters.getByRole("button", { name: "a", exact: true })).toHaveAttribute("aria-pressed", "false");
  // a letter that is not open yet is no switch
  await expect(letters.getByRole("button", { name: "q", exact: true })).toHaveCount(0);
});

test("an open key wears its finger's colour, and its letter reads on it, on both pages and as the next key", async ({
  page,
}) => {
  await toLearn(page);
  // each key's face and legend as the screen shows them, at rest and as the next key: a colour drawn on a canvas reads back
  // as sRGB, whatever the CSS says
  const read = () =>
    page.locator("[data-lit]").evaluateAll((els) => {
      const ctx = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
      if (!ctx) return [];
      const rgb = (css: string) => {
        ctx.clearRect(0, 0, 1, 1);
        ctx.fillStyle = css;
        ctx.fillRect(0, 0, 1, 1);
        return [...ctx.getImageData(0, 0, 1, 1).data.slice(0, 3)];
      };
      return els.map((el) => {
        const css = getComputedStyle(el);
        const v = (name: string) => rgb(css.getPropertyValue(name).trim());
        return {
          key: el.getAttribute("data-key"),
          face: v("--top"),
          ink: v("--ink"),
          nowFace: v("--top-now"),
          nowInk: v("--ink-now"),
        };
      });
    });
  const lin = (c: number) => (c / 255 <= 0.04045 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4);
  const lum = (c: number[]) => 0.2126 * lin(c[0] ?? 0) + 0.7152 * lin(c[1] ?? 0) + 0.0722 * lin(c[2] ?? 0);
  const ratio = (a: number[], b: number[]) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05);
  // OKLCH's chroma: how much colour, apart from how light
  const chroma = (c: number[]) => {
    const [r, g, b] = [lin(c[0] ?? 0), lin(c[1] ?? 0), lin(c[2] ?? 0)];
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
    const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
    const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    return Math.hypot(
      1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
      0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
    );
  };
  for (const theme of ["dark", "light"]) {
    if (theme === "light") await page.getByRole("button", { name: "Switch theme" }).click();
    if (theme === "light") await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    const keys = await read();
    expect(keys.length).toBeGreaterThan(0);
    for (const k of keys) {
      // the finger's colour on the key itself, not a grey with a coloured letter
      expect.soft(chroma(k.face), `${theme}: ${k.key}'s colour`).toBeGreaterThan(0.05);
      expect.soft(ratio(k.face, k.ink), `${theme}: ${k.key} on its key`).toBeGreaterThanOrEqual(4.5);
      // any open key may be the next one: it must read then too, not only when the round happens to start with it
      expect.soft(ratio(k.nowFace, k.nowInk), `${theme}: ${k.key} as the next key`).toBeGreaterThanOrEqual(4.5);
    }
  }
});

test("the modes' tips name the keys that open them, and the keyboard's button the key that hides it", async ({
  page,
}) => {
  await toLearn(page);
  const nav = page.getByRole("navigation", { name: "Modes" });
  const tipped = page.locator("#tip");
  for (const [mode, n] of [
    ["Basics", 1],
    ["Learn", 2],
    ["Practice", 3],
  ] as const) {
    await nav.getByRole("button", { name: mode, exact: true }).hover();
    await expect(tipped.locator("kbd")).toHaveText(["alt", String(n)]);
    await page.mouse.move(1, 1);
  }
  await page.getByRole("banner").getByRole("button", { name: "Keyboard" }).hover();
  await expect(tipped.locator("kbd")).toHaveText(["alt", "k"]);
});

test("Learn's rail shows how far every open letter is mastered over it, and rings the letter in work, filling to the mark", async ({
  page,
}) => {
  await answered(page); // not the first visit: its question is answered
  await page.goto("/");
  const demo = execFileSync("go", ["-C", "..", "run", "./tools/demo"], { encoding: "utf8" });
  expect((await page.request.post("/api/import", { data: demo })).ok()).toBe(true);
  await page.evaluate(() => localStorage.setItem("tt.checkedIn", "true"));
  await page.reload();
  await page.getByRole("button", { name: "Learn", exact: true }).click();
  const letters = page.locator("[data-mode-line]");
  const s = await page.request.get("/api/learn/stats").then((r) => r.json());
  const open: { char: string; level: number; count: number; open: boolean }[] = s.letters.filter(
    (l: { open: boolean }) => l.open,
  );
  // a number over every open letter typed, none over the others
  await expect(letters.locator(".pct")).toHaveCount(open.filter((l) => l.count > 0).length);
  for (const l of open.slice(0, 3))
    await expect(letters.getByRole("button", { name: l.char, exact: true }).locator(".pct")).toHaveText(
      `${Math.round(l.level)}%`,
    );
  // one ring on the rail: the letter the rounds lean on, short of the mark, filled as far as it has come from where
  // the ring starts
  const ring = letters.locator("[data-fill]");
  await expect(ring).toHaveCount(1);
  const char = (await letters.locator("button:has([data-fill]) span").first().textContent()) ?? "";
  const letter = open.find((l) => l.char === char);
  const level = Math.round(letter?.level ?? 0);
  expect(level, `${char} is short of the mark`).toBeLessThan(s.mastery);
  const fill = Math.min(1, Math.max(0, (level - s.ringFrom) / (s.mastery - s.ringFrom)));
  await expect(ring).toHaveAttribute("data-fill", fill.toFixed(2));
  // under the rail, the ringed letter in words, with the mark it is filling toward
  await expect(page.locator("[data-mode-line] [data-rail-note]")).toContainText(`${char}: `);
  await expect(page.locator("[data-mode-line] [data-rail-note]")).toContainText(`${s.mastery}%`);
  await letters.getByRole("button", { name: "s", exact: true }).hover();
  await expect(page.locator("#tip")).toContainText(/\d+% mastered/);
});

test("Basics ends with the letters Learn starts with, however many are open by now", async ({ page }) => {
  await answered(page); // not the first visit: its question is answered
  await page.goto("/");
  const demo = execFileSync("go", ["-C", "..", "run", "./tools/demo"], { encoding: "utf8" });
  expect((await page.request.post("/api/import", { data: demo })).ok()).toBe(true);
  await page.reload();
  for (let i = 0; i < 5; i++) await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("heading", { name: "You know the basics" })).toBeVisible();
  await expect(page.getByText("Learn starts with these 6 letters", { exact: false })).toBeVisible();
  await expect(page.locator("[data-key][data-lit]")).toHaveCount(6);
  // a card takes the keys, but a mode still opens by alt and its number
  await page.keyboard.press("Alt+3");
  await expect(page.getByRole("button", { name: "Practice", exact: true })).toHaveAttribute("aria-current", "page");
});

test("the open mode stands on a segment of its own, and only it, by click and by key", async ({ page }) => {
  await answered(page); // not the first visit: its question is answered
  await page.goto("/");
  const nav = page.locator("header nav");
  // the modes drawn on a fill of their own, the mouse away from them
  const filled = () =>
    nav.evaluate((el) =>
      [...el.querySelectorAll("button")]
        .filter((b) => getComputedStyle(b).backgroundColor !== "rgba(0, 0, 0, 0)")
        .map((b) => b.getAttribute("aria-label")),
    );
  await page.mouse.move(0, 400);
  await expect.poll(filled).toEqual(["Basics"]);
  for (const name of ["Learn", "Practice", "Basics"]) {
    await nav.getByRole("button", { name }).click();
    await page.mouse.move(0, 400);
    await expect(nav.getByRole("button", { name })).toHaveAttribute("aria-current", "page");
    await expect.poll(filled).toEqual([name]);
  }
  await page.keyboard.press("Alt+3");
  await expect.poll(filled).toEqual(["Practice"]);
});

test("the text and the rail stand in the same places on every screen, with the keyboard and without it", async ({
  page,
}) => {
  await toLearn(page);
  // where they rest: a screen comes in sliding up its last pixels, and the keyboard slides as it comes and goes
  const still = () =>
    page.evaluate(
      () =>
        document
          .getAnimations()
          .filter((a) => a.playState === "running" && a.effect?.getComputedTiming().iterations !== Infinity).length,
    );
  const places = () =>
    page.evaluate(() => {
      const y = (q: string) => Math.round(document.querySelector(q)?.getBoundingClientRect().top ?? -1);
      return { text: y("[data-text]"), rail: y("[data-under-board]") };
    });
  await expect.poll(still).toBe(0);
  const learn = await places();
  // Practice hides its keyboard by default: the keyboard's place stays, empty, and nothing moves into it
  await page.keyboard.press("Alt+3");
  await expect(page.getByRole("spinbutton", { name: "Speed goal" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Text to type" })).toHaveAttribute("aria-busy", "false");
  await expect.poll(still).toBe(0);
  expect(await places()).toEqual(learn);
  // its keyboard shown comes into that place, and nothing else moves
  await page.keyboard.press("Alt+k");
  await expect(page.getByRole("region", { name: "Keyboard" })).toBeVisible();
  await expect.poll(still).toBe(0);
  expect(await places()).toEqual(learn);
  const over = await page.evaluate(() => {
    const keys = document.querySelector("section[aria-label='Keyboard']")?.getBoundingClientRect();
    const line = document.querySelector("[data-mode-line]")?.getBoundingClientRect();
    return keys && line ? keys.top - line.bottom : -1;
  });
  expect(over, "the rail stands between the text and the keyboard").toBeGreaterThan(0);
  // Basics' rail of steps on the same line
  await page.keyboard.press("Alt+1");
  await expect(page.getByRole("heading", { name: STEP[0] })).toBeVisible();
  await expect.poll(still).toBe(0);
  expect((await places()).rail).toBe(learn.rail);
});

test("a new letter's card shows the letter, its finger and where it reaches from, without sentences", async ({
  page,
}) => {
  test.slow(); // a whole round at a human pace, beside the other tests
  await page.route("**/api/learn/results", async (route) => {
    const response = await route.fetch();
    const body: LearnResult = await response.json();
    body.newLetter = "e";
    await route.fulfill({ response, json: body });
  });
  await toLearn(page);
  await typeRound(page);
  const card = page.getByRole("status");
  await expect(card).toBeVisible();
  await expect(card.getByRole("heading", { name: "New letter: e" })).toBeVisible();
  await expect(card.getByText("Left middle finger")).toBeVisible();
  // the board shows the reach: the home key ringed, the letter's key lit, a fingertip between them
  const board = page.getByRole("region", { name: "Keyboard" });
  await expect(board.locator(".home [data-key=d]")).toHaveCount(1);
  await expect(board.locator("[data-key=e].now")).toHaveCount(1);
  await expect(board.locator(".hand")).toBeVisible();
  // a screen reader gets the same in words, and they take no room on the screen
  const reach = card.getByText("Reach up from D.");
  await expect(reach).toHaveCount(1);
  expect((await reach.boundingBox())?.width).toBeLessThanOrEqual(1);
});

test("typing on through a new letter's card closes nothing; the letter does, once the typing stops", async ({
  page,
}) => {
  test.slow(); // a whole round at a human pace, beside the other tests
  await page.route("**/api/learn/results", async (route) => {
    const response = await route.fetch();
    const body: LearnResult = await response.json();
    body.newLetter = "e";
    await route.fulfill({ response, json: body });
  });
  await toLearn(page);
  await typeRound(page);
  const card = page.getByRole("status");
  await expect(card).toBeVisible();
  // a fast typist goes on for a second and a half, the new letter and spaces among the keys
  for (const c of "see the sea see the sea") {
    await page.keyboard.press(c === " " ? "Space" : c);
    await page.waitForTimeout(DELAY);
  }
  await expect(card).toBeVisible();
  // the space of a slow typist, out of habit after the last word
  await page.waitForTimeout(700);
  await page.keyboard.press("Space");
  await page.waitForTimeout(600);
  await expect(card).toBeVisible();
  // a shortcut of the round under the card does nothing here
  await page.keyboard.press("Alt+k");
  await expect(page.getByRole("banner").getByRole("button", { name: "Keyboard" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  // Tab is the key for a new round, pressed out of habit too: it goes to the card's button, not into the header, and a
  // letter typed after it takes the focus away again, so the next Space is not a press of the button
  await page.keyboard.press("Tab");
  await expect(card.getByRole("button")).toBeFocused();
  await page.keyboard.press("s");
  await page.keyboard.press("Space");
  await page.waitForTimeout(600);
  await expect(card).toBeVisible();
  await page.keyboard.press("e");
  await expect(card).toHaveCount(0);
  // the key that closed the card is not typed into the round
  await expect(page.getByRole("region", { name: "Text to type" })).toHaveAttribute("aria-busy", "false");
  await expect(page.locator("[data-text] > span[data-m='1'], [data-text] > span[data-m='2']")).toHaveCount(0);
});

test("a new letter's card holds its words on a phone, in Polish: none spill out of their place", async ({ page }) => {
  test.slow(); // a whole round at a human pace, beside the other tests
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    for (const [k, v] of Object.entries({ lang: "pl", screen: "learn", checkedIn: true }))
      localStorage.setItem(`tt.${k}`, JSON.stringify(v));
  });
  await page.route("**/api/learn/results", async (route) => {
    const response = await route.fetch();
    const body: LearnResult = await response.json();
    body.newLetter = "k";
    await route.fulfill({ response, json: body });
  });
  await answered(page); // not the first visit: its question is answered
  await page.goto("/");
  await expect(page.getByRole("region", { name: named("name.text") })).toHaveAttribute("aria-busy", "false");
  await typeRound(page);
  const card = page.getByRole("status");
  await expect(card).toBeVisible();
  // no block of the card is too small for its words: they would spill over what stands under it. Polled: while the
  // card comes in (the letter grows out of the rail) a block can overflow for a moment; a real spill stays
  const over = () =>
    card.evaluate((el) =>
      [...el.querySelectorAll("div")]
        .filter(
          (e) => e.scrollHeight > e.clientHeight + 1 && e.clientHeight > 0 && getComputedStyle(e).display !== "inline",
        )
        .map((e) => `${e.className.slice(0, 30)}: ${e.scrollHeight} in ${e.clientHeight}`),
    );
  await expect.poll(over).toEqual([]);
});

test("the board and a card's rows are in the same places on a new letter's card and at Learn's end", async ({
  page,
}) => {
  test.slow(); // a whole round at a human pace, beside the other tests
  // the round opens the last letter: its card comes, then Learn's end
  await page.route("**/api/learn/results", async (route) => {
    const response = await route.fetch();
    const body: LearnResult = await response.json();
    body.newLetter = "k";
    await route.fulfill({ response, json: body });
  });
  await toLearn(page);
  const top = () =>
    page.getByRole("region", { name: "Keyboard" }).evaluate((el) => Math.round(el.getBoundingClientRect().top));
  // the screen comes in moving up: measured once it has landed
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .map((a) => (a.effect?.getComputedTiming().iterations === Infinity ? null : a.finished.catch(() => null))),
    ),
  );
  const typing = await top();
  // a card's three rows: the headline, the note, the actions
  const rows = () =>
    page
      .getByRole("status")
      .evaluate((el) => [...el.children].map((row) => Math.round(row.getBoundingClientRect().top)));
  await page.route("**/api/learn/stats", async (route) => {
    const response = await route.fetch();
    const body: LearnStats = await response.json();
    for (const l of body.letters) l.open = true;
    body.unlocked = body.letters.length;
    await route.fulfill({ response, json: body });
  });
  await typeRound(page);
  await expect(page.getByRole("status")).toBeVisible();
  await expect.poll(top, { message: "a new letter's card" }).toBe(typing);
  const letter = await rows();
  expect(letter).toHaveLength(3);
  await page.waitForTimeout(600); // the card takes no key in its first half second: it waits to be seen
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: "All 26 letters are yours" })).toBeVisible();
  await expect.poll(top, { message: "Learn's end" }).toBe(typing);
  expect(await rows(), "the rows of both cards").toEqual(letter);
});

test("after a round, while a card holds the next one, the board's numbers are the saved ones, counted once", async ({
  page,
}) => {
  test.slow(); // a whole round at a human pace, beside the other tests
  await page.route("**/api/learn/results", async (route) => {
    const response = await route.fetch();
    const body: LearnResult = await response.json();
    body.skilled = true; // a card that holds the next round back
    await route.fulfill({ response, json: body });
  });
  await toLearn(page);
  await typeRound(page);
  await expect(page.getByRole("heading", { name: "You already type well" })).toBeVisible();
  const stats: LearnStats = await page.request.get("/api/learn/stats").then((r) => r.json());
  const saved = stats.letters.filter((l) => l.open && l.count > 0).map((l) => `${l.char} ${Math.floor(l.level)}%`);
  const shown = () =>
    page
      .locator("[data-key]:has(.num)")
      .evaluateAll((keys) =>
        keys.map((k) => `${k.getAttribute("data-key")} ${k.querySelector(".num")?.textContent}`).sort(),
      );
  await expect.poll(shown).toEqual(saved.sort());
});

test("Learn's stats give a letter's mastery once, on the rail: the keyboard prints no percent", async ({ page }) => {
  test.slow(); // a whole round at a human pace, beside the other tests
  await toLearn(page);
  await typeRound(page);
  await page.keyboard.press("Backquote");
  const stats = page.getByRole("region", { name: "Learn Stats" });
  await expect(stats.locator(".rail .pct").first()).toBeVisible();
  await expect(stats.locator("[data-value]")).toHaveCount(0);
  // the progress data stands in the footer's corner while the stats are open
  await expect(page.getByRole("contentinfo").getByRole("button", { name: "export" })).toBeVisible();
});

test("a typist who types already is told once, and Enter takes them to Practice", async ({ page }) => {
  test.slow(); // a whole round at a human pace, beside the other tests
  await page.route("**/api/learn/results", async (route) => {
    const response = await route.fetch();
    const body: LearnResult = await response.json();
    body.skilled = true;
    await route.fulfill({ response, json: body });
  });
  await toLearn(page);
  const top = () =>
    page.getByRole("region", { name: "Keyboard" }).evaluate((el) => Math.round(el.getBoundingClientRect().top));
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .map((a) => (a.effect?.getComputedTiming().iterations === Infinity ? null : a.finished.catch(() => null))),
    ),
  );
  const typing = await top();
  await typeRound(page);
  await expect(page.getByRole("heading", { name: "You already type well" })).toBeVisible();
  await expect.poll(top, { message: "the card keeps the keyboard where it stood" }).toBe(typing);
  // said once: the page keeps that it was said
  expect(await page.evaluate(() => localStorage.getItem("tt.offered"))).toBe("true");
  await page.waitForTimeout(600); // the card takes no key in its first half second
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("navigation", { name: "Modes" }).getByRole("button", { name: "Practice" }),
  ).toHaveAttribute("aria-current", "page");
});

test("Tab starts the round again", async ({ page }) => {
  await toLearn(page);
  const before = (await untyped(page)).join("");
  await page.keyboard.press(before[0] ?? "a");
  await page.keyboard.press("Tab");
  await expect(page.locator("[data-text] > span[data-m='1']")).toHaveCount(0);
});

test("the footer names the keys of the page that no button names, as hints, not buttons", async ({ page }) => {
  await toLearn(page);
  const footer = page.getByRole("contentinfo");
  await expect(footer.locator("[data-keys]")).toHaveText(/^tab\s*new round$/);
  await expect(footer.getByText("Settings")).toHaveCount(0); // there are none: Esc opens nothing
  // the hints are not buttons; the page's own buttons stand in the header, the stats with their key beside them
  await expect(footer.getByRole("button")).toHaveCount(0);
  await expect(page.getByRole("banner").getByRole("button", { name: /stats/i })).toContainText("~");
});

test("the keyboard is drawn sharp in a big window, where the screen is scaled up", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.addInitScript(() => {
    for (const [k, v] of Object.entries({ screen: "learn", checkedIn: true }))
      localStorage.setItem(`tt.${k}`, JSON.stringify(v));
  });
  await page.goto("/");
  await expect(page.getByRole("region", { name: "Text to type" })).toHaveAttribute("aria-busy", "false");
  const still = () =>
    page.evaluate(
      () =>
        document
          .getAnimations()
          .filter((a) => a.playState === "running" && a.effect?.getComputedTiming().iterations !== Infinity).length,
    );
  await expect.poll(still).toBe(0);
  const key = page.locator("section[aria-label='Keyboard'] [data-key='p']");
  const drawn = await key.screenshot();
  // A part the browser keeps as a picture of its own (will-change) is scaled as a picture when the screen grows
  // to the window, and blurs. Drawn anew, without that, it must look the same.
  await page.evaluate(async () => {
    for (const el of document.querySelectorAll<HTMLElement>("main *")) el.style.willChange = "auto";
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
  });
  expect((await key.screenshot()).equals(drawn), "a key").toBe(true);
});

test("in Russian a screen reader hears the page's parts named in Russian", async ({ page }) => {
  await page.addInitScript(() => {
    for (const [k, v] of Object.entries({ lang: "ru", screen: "learn", checkedIn: true }))
      localStorage.setItem(`tt.${k}`, JSON.stringify(v));
  });
  await page.goto("/");
  await expect(page.locator("[data-text] > span[data-m]").first()).toBeVisible();
  // names that are still English words; the site's own name and GitHub's are the same in every language
  const english = () =>
    page.evaluate(() =>
      [...document.querySelectorAll("[aria-label]")]
        .map((el) => el.getAttribute("aria-label") ?? "")
        .filter((name) => /[a-z]{3,}/i.test(name.replace(/typeTrain|GitHub/g, ""))),
    );
  expect(await english(), "the typing screen").toEqual([]);
  await page.keyboard.press("Backquote");
  await expect(page.locator("[data-keys]")).toContainText("esc");
  expect(await english(), "the stats").toEqual([]);
  await page.keyboard.press("Escape");
  await page.keyboard.press("Alt+1");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  expect(await english(), "Basics").toEqual([]);
});

test("the footer names the page's own keys, the same in a round and at Learn's first question, and none on a card", async ({
  page,
}) => {
  test.slow(); // a whole round at a human pace, beside the other tests
  await page.route("**/api/learn/results", async (route) => {
    const response = await route.fetch();
    const body: LearnResult = await response.json();
    body.newLetter = "k";
    await route.fulfill({ response, json: body });
  });
  await page.goto("/");
  await expect(page.getByRole("heading", { name: QUESTION })).toBeVisible();
  // the question names its own keys, by its answers: the footer names none
  const hints = page.getByRole("contentinfo").locator("[data-keys] kbd");
  await expect(hints).toHaveCount(0);
  await page.keyboard.press("2"); // a little: Learn
  await expect(page.getByRole("region", { name: "Text to type" })).toHaveAttribute("aria-busy", "false");
  // a round's own key: tab, a new round
  await expect(hints).toHaveText(["tab"]);
  await typeRound(page);
  // a card takes every key and names its own
  await expect(page.getByRole("status")).toBeVisible();
  await expect(hints).toHaveCount(0);
});

test("while you type the header and the footer step back", async ({ page }) => {
  await toLearn(page);
  // what the eye gets of an element: its own opacity times all its parents'
  const seen = (role: "banner" | "contentinfo", text: string) =>
    page
      .getByRole(role)
      .getByText(text)
      .first()
      .evaluate((el) => {
        let o = 1;
        for (let at: Element | null = el; at; at = at.parentElement) o *= Number(getComputedStyle(at).opacity);
        return o;
      });
  await page.mouse.move(1, 1); // out of the way: the mouse brings the page back
  for (const c of (await untyped(page)).slice(0, 5)) {
    await page.keyboard.press(c === " " ? "Space" : c);
    await page.waitForTimeout(DELAY);
  }
  await expect.poll(() => seen("banner", "Stats")).toBe(0);
  await expect.poll(() => seen("contentinfo", "new round")).toBe(0);
});

test("the text shows three lines and the caret one line tall", async ({ page }) => {
  await toPractice(page);
  const { lines, caret, line } = await page.evaluate(() => {
    const text = document.querySelector("[data-text-window]") as HTMLElement;
    const letter = document.querySelector("[data-text] > span[data-m]") as HTMLElement;
    const lineH = parseFloat(getComputedStyle(letter).lineHeight);
    const caretEl = document.querySelector("[data-caret]") as HTMLElement;
    return { lines: text.clientHeight / lineH, caret: caretEl.offsetHeight, line: lineH };
  });
  expect(Math.round(lines)).toBe(3);
  expect(caret).toBeLessThanOrEqual(line);
});

test("there is no caret while the server gives no text, and there is one once it does", async ({ page }) => {
  await answered(page);
  await page.addInitScript(() => localStorage.setItem("tt.screen", '"practice"'));
  await page.route("**/api/practice/portion", (route) => route.abort());
  await page.goto("/");
  await expect(page.getByText("The server is daydreaming")).toBeVisible();
  await expect(page.locator("[data-caret]")).toHaveCount(0);
  await page.unroute("**/api/practice/portion");
  await page.keyboard.press("Tab");
  await expect(page.locator("[data-caret]")).toHaveCount(1);
});

test("in every frame there is one caret, lit, on the line of its letter and at most a glide behind it", async ({
  page,
}) => {
  await toPractice(page);
  await page.waitForTimeout(400); // the mode has faded in
  // the page itself notes every frame: asked from here, the short moment something is wrong is missed
  await page.evaluate(() => {
    const faults: string[] = [];
    let behind = 0; // since when the caret is over a letter behind
    let frames = 0;
    const note = () => {
      frames++;
      const carets = document.querySelectorAll("[data-caret]");
      const [caret] = carets;
      const view = document.querySelector("[data-text-window]")?.getBoundingClientRect();
      const letter = document.querySelector("[data-text] > span[data-m='0']")?.getBoundingClientRect();
      if (carets.length !== 1 || !caret) faults.push(`${carets.length} carets`);
      else if (view && letter) {
        let opacity = 1;
        for (let el: Element | null = caret; el; el = el.parentElement) opacity *= Number(getComputedStyle(el).opacity);
        if (opacity < 1) faults.push(`opacity ${opacity}`);
        const at = caret.getBoundingClientRect();
        if (at.top < view.top - 1 || at.bottom > view.bottom + 1) faults.push("outside the lines shown");
        if (Math.abs(at.top + at.height / 2 - letter.top - letter.height / 2) > 6) faults.push("on another line");
        const now = performance.now();
        if (Math.abs(at.x - letter.x) < at.width * 1.05) behind = now;
        else if (now - behind > 150) faults.push(`behind for ${Math.round(now - behind)} ms`);
      }
      document.documentElement.dataset.caretFaults = `${frames}: ${[...new Set(faults)].join(", ")}`;
      requestAnimationFrame(note);
    };
    behind = performance.now();
    note();
  });
  const faults = async () => page.evaluate(() => document.documentElement.dataset.caretFaults ?? "");
  await page.waitForTimeout(1200); // at rest it does not blink
  expect(await faults()).toMatch(/^\d+: $/);
  // over the first three lines, which the text scrolls for, with a word taken back in each
  for (const [i, c] of (await untyped(page)).slice(0, 90).entries()) {
    await page.keyboard.press(c === " " ? "Space" : c);
    if (i % 30 === 20) {
      await page.keyboard.press("Control+Backspace");
      const word = (await untyped(page)).join("");
      for (const again of word.slice(0, word.indexOf(" "))) await page.keyboard.press(again);
      for (const _ of word.slice(0, word.indexOf(" "))) await page.waitForTimeout(DELAY);
      break;
    }
    await page.waitForTimeout(DELAY);
  }
  for (const c of (await untyped(page)).slice(0, 75)) {
    await page.keyboard.press(c === " " ? "Space" : c);
    await page.waitForTimeout(DELAY);
  }
  expect(await faults(), "while typing").toMatch(/^\d+: $/);
  await page.keyboard.press("Tab"); // a new round
  await page.waitForTimeout(400);
  expect(await faults(), "as a new round comes").toMatch(/^\d+: $/);
});

test("Practice: a word level is picked, and a difficulty ends the round at its mistake limit", async ({ page }) => {
  await answered(page); // not the first visit: its question is answered
  await page.goto("/");
  await page.getByRole("button", { name: "Practice" }).click();
  // each choice starts a new round (a picker may step through others on its way): go on only once the last one
  // started is on the page
  let latest = "";
  page.on("response", (r) => {
    if (!r.url().endsWith("/api/practice/portion") || r.request().postDataJSON()?.start !== true) return;
    r.json().then(
      (body: Portions) => {
        latest = body.portions[0]?.words.join(" ") ?? "";
      },
      () => {},
    );
  });
  const onPage = async () => {
    await expect(page.getByRole("region", { name: "Text to type" })).toHaveAttribute("aria-busy", "false");
    await expect.poll(async () => latest !== "" && (await untyped(page)).join("").startsWith(latest)).toBe(true);
  };
  const miss = async () => {
    const c = (await untyped(page))[0] ?? "";
    await page.keyboard.press(c === "x" ? "q" : "x");
    await page.waitForTimeout(DELAY);
  };
  const difficulty = page.getByRole("group", { name: "Difficulty" });
  const pickDifficulty = (name: string) => difficulty.getByRole("button", { name, exact: true }).click();
  const result = page.getByRole("region", { name: "Result" });

  // a word level is a station of the rail
  await page.locator("[data-mode-line]").getByRole("button", { name: "500", exact: true }).click();
  // the difficulty is a switch under the text, and names its rule on itself
  await onPage();
  await expect(difficulty.getByRole("button", { pressed: true })).toHaveText("No limit");
  await pickDifficulty("Expert");
  await expect(difficulty.getByRole("button", { pressed: true })).toHaveText("Expert");
  // what the difficulty means is said by the page's own tooltip, when the pointer rests on it
  await page.mouse.move(0, 0);
  await difficulty.getByRole("button", { name: "Expert", exact: true }).hover();
  await expect(page.getByRole("tooltip")).toHaveText(/Mistake limit: 3/);
  await page.mouse.move(0, 0);
  await onPage();
  // under the limit the round goes on
  await miss();
  await miss();
  await expect(result).toHaveCount(0);
  // Master: the first mistake ends the round, says so, and saves it as a round its difficulty ended
  // the switches stand only until a round's first key: Tab starts the round again, and they are back
  await page.keyboard.press("Tab");
  await pickDifficulty("Master");
  await onPage();
  await miss();
  await expect(page.locator("[data-last-round]").getByText("Oops, mistake limit. One more go?")).toBeVisible();
  await expect
    .poll(async () => (await page.request.get("/api/practice/stats").then((r) => r.json())).history.rounds[0])
    .toMatchObject({ difficulty: "master", struck: true, level: 2 });
});

test("Practice: a sprint ends when its time is up", async ({ page }) => {
  test.slow(); // a whole round at a human pace, beside the other tests
  await answered(page); // not the first visit: its question is answered
  await page.goto("/");
  await page.getByRole("button", { name: "Practice" }).click();
  await page.getByRole("group", { name: "Round" }).getByRole("button", { name: "Sprint" }).click();
  await expect.poll(() => counter(page)).toMatch(/^15\b/);
  // typing stops short of the end: a key pressed as the result shows would put it away and start the next round
  while (Number.parseInt(await counter(page), 10) > 2) {
    await page.keyboard.press((await untyped(page))[0] ?? "a");
    await page.waitForTimeout(250);
  }
  await expect(page.locator("[data-last-round]")).toBeVisible();
});

test("Practice: a sprint's length is a choice, kept, and the round runs that long", async ({ page }) => {
  await answered(page); // not the first visit: its question is answered
  await page.goto("/");
  await page.getByRole("button", { name: "Practice" }).click();
  await page.getByRole("group", { name: "Round" }).getByRole("button", { name: "Sprint" }).click();
  await expect.poll(() => counter(page)).toMatch(/^15 s/);
  await spinTo(page, "Sprint length", "30 s");
  await expect(page.getByRole("region", { name: "Text to type" })).toHaveAttribute("aria-busy", "false");
  // the first letter starts the clock at the length picked, and the choice gives way to the countdown
  await page.keyboard.press((await untyped(page))[0] ?? "a");
  await expect(page.getByRole("spinbutton", { name: "Sprint length" })).toHaveCount(0);
  await expect.poll(() => counter(page)).toMatch(/^(30|29) s$/);
  await page.reload();
  await expect(page.getByRole("spinbutton", { name: "Sprint length" })).toHaveAttribute("aria-valuetext", "30 s");
});

test("Practice: a sprint's seconds are written in the page's language", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("tt.lang", JSON.stringify("ru")));
  await answered(page); // not the first visit: its question is answered
  await page.goto("/");
  await page.getByRole("button", { name: "Отработка" }).click();
  await page.getByRole("button", { name: "Спринт" }).click();
  await expect.poll(() => counter(page)).toBe("15 с");
});

test("a mode's screen comes in whole: nothing of it shows before its text is there", async ({ page }) => {
  // a slow answer, as on GitHub Pages while the program loads
  let answer = () => {};
  const held = new Promise<void>((done) => {
    answer = done;
  });
  await page.route("**/api/**", async (route) => {
    await held;
    await route.continue();
  });
  await page.addInitScript(() => {
    for (const [k, v] of Object.entries({ screen: "learn", checkedIn: true }))
      localStorage.setItem(`tt.${k}`, JSON.stringify(v));
  });
  await page.goto("/");
  await expect(page.getByRole("contentinfo")).toBeVisible();
  await page.waitForTimeout(400);
  // no empty frame of a round with its counter and no text
  await expect(page.locator("section[aria-busy]")).toBeHidden();
  answer();
  await expect(page.locator("[data-text] > span[data-m]").first()).toBeVisible();
  await expect(page.getByRole("region", { name: "Keyboard" })).toBeVisible();
});

test("a quiet pause: the clock stops soon after the last key, and any key goes on", async ({ page }) => {
  test.slow(); // it waits for the pause and for its second line
  await answered(page); // not the first visit: its question is answered
  await page.goto("/");
  await page.getByRole("button", { name: "Practice" }).click();
  await expect(page.getByRole("region", { name: "Text to type" })).toHaveAttribute("aria-busy", "false");
  for (let i = 0; i < 3; i++) await page.keyboard.press((await untyped(page))[0] ?? "a");
  const quiet = page.getByText("Paused. The timer waits for your next key.", { exact: true });
  await expect(quiet).toBeVisible({ timeout: 3000 });
  await expect(page.getByText("Still there? Your round is safe — press any key.", { exact: true })).toBeVisible({
    timeout: 11000,
  });
  await page.keyboard.press((await untyped(page))[0] ?? "a");
  await expect(page.getByText(/^Paused\./)).toHaveCount(0);
});

test("a sprint's clock runs through a still moment: it is a race against the time", async ({ page }) => {
  await answered(page); // not the first visit: its question is answered
  await page.goto("/");
  await page.getByRole("button", { name: "Practice" }).click();
  await page.getByRole("group", { name: "Round" }).getByRole("button", { name: "Sprint" }).click();
  await expect.poll(() => counter(page)).toMatch(/^15\b/);
  for (let i = 0; i < 3; i++) await page.keyboard.press((await untyped(page))[0] ?? "a");
  await page.waitForTimeout(3500);
  await expect(page.getByText(/^Paused\./)).toHaveCount(0);
  expect(Number.parseInt(await counter(page), 10)).toBeLessThanOrEqual(12);
});

test("a sprint left for another window goes on from where it stood, not ended by the time away", async ({ page }) => {
  test.slow(); // longer away than the sprint
  await answered(page); // not the first visit: its question is answered
  await page.goto("/");
  await page.getByRole("button", { name: "Practice" }).click();
  await page.getByRole("group", { name: "Round" }).getByRole("button", { name: "Sprint" }).click();
  await expect.poll(() => counter(page)).toMatch(/^15\b/);
  for (let i = 0; i < 3; i++) await page.keyboard.press((await untyped(page))[0] ?? "a");
  await page.evaluate(() => window.dispatchEvent(new Event("blur")));
  await page.waitForTimeout(16_000);
  for (let i = 0; i < 2; i++) await page.keyboard.press((await untyped(page))[0] ?? "a");
  // the same round goes on: its five letters typed, not a new round with the last two
  const typed = () => page.locator("[data-text] > span:not([data-m='0'])").count();
  await expect.poll(typed).toBeGreaterThanOrEqual(5);
  await expect(page.locator("[data-last-round]")).toHaveCount(0);
  expect(Number.parseInt(await counter(page), 10)).toBeGreaterThanOrEqual(12);
});

test("with reduced motion the keyboard and a new round change at once", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await toLearn(page);
  const moving = () =>
    page.evaluate(
      () => document.getAnimations().filter((a) => Number(a.effect?.getComputedTiming().duration) > 0).length,
    );
  await page.keyboard.press("Alt+k");
  expect(await moving(), "nothing moves as the keyboard hides").toBe(0);
  await expect(page.getByRole("region", { name: "Keyboard" })).toBeHidden();
  await page.keyboard.press("Alt+k");
  expect(await moving(), "nothing moves as the keyboard shows").toBe(0);
  await page.keyboard.press("Tab");
  expect(await moving(), "nothing moves as a new round comes").toBe(0);
});

test("a hover's transition uses the page's one easing", async ({ page }) => {
  await answered(page); // not the first visit: its question is answered
  await page.goto("/");
  const easing = await page
    .getByRole("button", { name: "Learn", exact: true })
    .evaluate((b) => getComputedStyle(b).transitionTimingFunction);
  expect(easing.split("),")[0]).toContain("cubic-bezier(0.22, 1, 0.36, 1");
});

test("alt+k shows and hides the keyboard, as its button in the header does", async ({ page }) => {
  await toLearn(page);
  const region = page.getByRole("region", { name: "Keyboard" });
  const button = page.getByRole("banner").getByRole("button", { name: "Keyboard" });
  await expect(button).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Alt+k");
  await expect(region).toBeHidden();
  await expect(button).toHaveAttribute("aria-pressed", "false");
  await button.click();
  await expect(region).toBeVisible();
  await button.click();
  await expect(region).toBeHidden();
  // Esc opens nothing over the round
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("the wheel steps every switch: the kind of round and Practice's goal", async ({ page }) => {
  await answered(page); // not the first visit: its question is answered
  await page.goto("/");
  await page.getByRole("button", { name: "Practice" }).click();
  const kinds = page.getByRole("group", { name: "Round" });
  await expect(kinds.getByRole("button", { pressed: true })).toHaveText("Standard");
  await kinds.hover();
  await page.mouse.wheel(0, -100);
  await expect(kinds.getByRole("button", { pressed: true })).toHaveText("Sprint");
  // the goal is a picker, as every other number on the page
  const goal = page.getByRole("spinbutton", { name: "Speed goal" });
  await expect(goal).toHaveAttribute("aria-valuetext", "30 wpm");
  await goal.hover();
  await page.mouse.wheel(0, -100);
  await expect(goal).toHaveAttribute("aria-valuetext", "40 wpm");
});

test("the caret glides along its line, appears at once on a new one, and moves with it as the text scrolls", async ({
  page,
}) => {
  await toPractice(page);
  const caret = page.locator("[data-caret]");
  const motion = (el: Element) => {
    const s = getComputedStyle(el);
    return { property: s.transitionProperty, duration: s.transitionDuration, easing: s.transitionTimingFunction };
  };
  const glide = await caret.evaluate(motion);
  expect(glide.property).toBe("translate");
  expect(glide.duration).toBe("0.085s");
  expect(glide.easing).toMatch(/^linear\(0 0%, 0\.0281 5%, .*, 0\.5 50%, .*, 0\.9719 95%, 1 100%\)$/);
  // after each key: which transitions it started, and the line of the letter to type
  const press = async (key: string) => {
    await page.keyboard.press(key === " " ? "Space" : key);
    return page.evaluate(() => {
      const moving = (q: string) => (document.querySelector(q)?.getAnimations().length ?? 0) > 0;
      const letter = document.querySelector<HTMLElement>("[data-text] > span[data-m='0']");
      return {
        glides: moving("[data-caret]"),
        scrolls: moving("[data-text-window] > div"),
        line: Math.floor((letter?.offsetTop ?? 0) / 57),
      };
    });
  };
  let line = 0;
  const letters = await untyped(page);
  for (const c of letters.slice(0, 100)) {
    const now = await press(c);
    if (now.line !== line) {
      line = now.line;
      expect(now.glides, `on line ${line + 1} the caret appears`).toBe(false);
      // the line typed is the first, then the middle one of three
      expect(now.scrolls, `the text scrolls for line ${line + 1}`).toBe(line > 1);
      await page.waitForTimeout(200);
    } else if (!now.scrolls) expect(now.glides, "along a line the caret glides").toBe(true);
    if (line === 2) break;
  }
  expect(line).toBe(2);
});

test("the lines of a round keep their words while it is typed, and its last line has more than one", async ({
  page,
}) => {
  test.slow(); // a whole round at a human pace, beside the other tests
  await toPractice(page);
  // the words of every line, by the index of the line's first letter
  const lines = () =>
    page.$$eval("[data-text] > span[data-m]", (all) => {
      const out: string[] = [];
      let top = -1;
      for (const el of all as HTMLElement[]) {
        if (el.offsetTop > top) out.push("");
        top = el.offsetTop;
        out[out.length - 1] += el.textContent;
      }
      return out;
    });
  let before = await lines();
  for (let i = 0; i < 400; i++) {
    const [c] = await untyped(page);
    const now = await lines();
    if (now.length >= before.length && now.join("").startsWith(before.join(""))) {
      // words are added after the last line's own
      expect(now.slice(0, before.length - 1)).toEqual(before.slice(0, -1));
      expect(now[before.length - 1]?.startsWith(before.at(-1) ?? "")).toBe(true);
    }
    before = now;
    if (!c || (await page.locator("[data-text] > span[data-m='0']").count()) === 1) break; // the round's last letter
    await page.keyboard.press(c === " " ? "Space" : c);
    await page.waitForTimeout(30);
  }
  expect(before.at(-1)?.trim().split(" ").length, `the last line: ${before.at(-1)}`).toBeGreaterThan(1);
});

test("stats open on the key left of 1, whatever the layout, and Escape closes them", async ({ page }) => {
  await answered(page); // not the first visit: its question is answered
  await page.goto("/");
  await page.getByRole("button", { name: "Learn", exact: true }).click();
  await page.evaluate(() => window.dispatchEvent(new KeyboardEvent("keydown", { key: "ё", code: "Backquote" })));
  await expect(page.getByRole("region", { name: "Learn Stats" })).toBeVisible();
  await expect(page.getByText("Wrong layout")).toHaveCount(0); // the stats key, not a letter of another layout
  // the footer names what the keys do here: esc goes back
  const keys = page.getByRole("contentinfo").locator("[data-keys]");
  await expect(keys).toContainText("Back");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("region", { name: "Learn Stats" })).toBeHidden();
});

test("the stats' foot exports; starting Learn over, from the footer, is counted in Learn's stats", async ({ page }) => {
  await toLearn(page);
  await typeRound(page);
  await page.keyboard.press("Backquote");
  // the letters open are on the rail at the top already: the numbers don't count them again
  await expect(page.locator("[data-numbers]")).toBeVisible();
  await expect(page.locator("[data-numbers]").getByText("letters open")).toHaveCount(0);
  const data = page.getByRole("group", { name: "Progress" });
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    data.getByRole("button", { name: "Export" }).click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/^typetrain-.*\.json$/);
  // starting over is the footer's, not the stats': its panel says what each way erases, and a click on one is the yes
  await expect(data.getByRole("button", { name: "Restart Learn" })).toHaveCount(0);
  await page.getByRole("button", { name: "Start over" }).click();
  const panel = page.getByRole("dialog", { name: "Start over" });
  await expect(panel.getByText("can't undo").first()).toBeVisible();
  await panel.getByRole("button", { name: "Restart Learn" }).click();
  await expect(panel).toHaveCount(0);
  const stats = await page.request.get("/api/learn/stats").then((r) => r.json());
  expect(stats.history.count).toBe(0);
  // the restart is counted, and Learn's stats say so
  await expect(page.getByText("restarted 1 time", { exact: true })).toBeVisible();
});

test("replacing the data (Restart Learn) starts a new round from it", async ({ page }) => {
  await answered(page); // not the first visit: its question is answered
  await page.goto("/");
  const demo = execFileSync("go", ["-C", "..", "run", "./tools/demo"], { encoding: "utf8" });
  expect((await page.request.post("/api/import", { data: demo })).ok()).toBe(true);
  await page.evaluate(() => localStorage.setItem("tt.checkedIn", "true"));
  await page.reload();
  await page.getByRole("button", { name: "Learn", exact: true }).click();
  const text = page.getByRole("region", { name: "Text to type" });
  await expect(text).toHaveAttribute("aria-busy", "false");
  await page.getByRole("button", { name: "Start over" }).click();
  await page.getByRole("dialog", { name: "Start over" }).getByRole("button", { name: "Restart Learn" }).click();
  await expect(page.getByRole("dialog", { name: "Start over" })).toHaveCount(0);
  const stats = await page.request.get("/api/learn/stats").then((r) => r.json());
  const open = new Set<string>(
    stats.letters.filter((l: { open: boolean }) => l.open).map((l: { char: string }) => l.char),
  );
  // the round in front of you uses only the letters open now, not the ones of before the restart
  await expect(text).toHaveAttribute("aria-busy", "false");
  await expect
    .poll(async () => [...(await untyped(page)).join("")].filter((c) => c.trim() && !open.has(c)).join(""))
    .toBe("");
});

test("an import over rounds you have asks before it replaces them", async ({ page, browser }) => {
  // a backup with no rounds: what a new device exports
  const fresh = await browser.newContext();
  const empty = await (await fresh.request.get(`${test.info().project.use.baseURL}/api/export`)).text();
  await fresh.close();
  await answered(page); // not the first visit: its question is answered
  await page.goto("/");
  const demo = execFileSync("go", ["-C", "..", "run", "./tools/demo"], { encoding: "utf8" });
  expect((await page.request.post("/api/import", { data: demo })).ok()).toBe(true);
  const rounds = async () => (await page.request.get("/api/export").then((r) => r.json())).rounds.length;
  const mine = await rounds();
  await page.reload();
  await page.getByRole("button", { name: "Learn", exact: true }).click();
  await page.keyboard.press("Backquote");
  const dialog = page.getByRole("group", { name: "Progress" });
  // another app's JSON is no backup: said at once, nothing asked, nothing replaced
  const foreign = { name: "package.json", mimeType: "application/json", buffer: Buffer.from('{"name":"my-app"}') };
  await dialog.locator("input[type=file]").setInputFiles(foreign);
  await expect(page.getByText("Wrong file format")).toBeVisible();
  await expect(dialog.getByText(`${mine} rounds`, { exact: false })).toHaveCount(0);
  expect(await rounds()).toBe(mine);
  const file = { name: "backup.json", mimeType: "application/json", buffer: Buffer.from(empty) };
  await dialog.locator("input[type=file]").setInputFiles(file);
  await expect(dialog.getByText(`${mine} rounds`, { exact: false })).toBeVisible();
  await dialog.getByRole("button", { name: "Cancel" }).click();
  expect(await rounds()).toBe(mine);
  await dialog.locator("input[type=file]").setInputFiles(file);
  await dialog.getByRole("button", { name: "Import" }).last().click();
  await expect.poll(rounds).toBe(0);
  // Freetype rounds are kept rounds too, even with nothing else
  const keys = [..."the"].map((char) => ({ char, errors: 0, ms: 200 }));
  const freetype = { mode: "freetype-200", length: "time-30", wpm: 60, accuracy: 99, chars: 3, consistency: 85 };
  const old = { ...JSON.parse(empty), rounds: [{ ...freetype, finishedAt: "2026-01-02T03:04:05Z", keys }] };
  expect((await page.request.post("/api/import", { data: old })).ok()).toBe(true);
  await page.reload();
  await page.keyboard.press("Backquote");
  await dialog.locator("input[type=file]").setInputFiles(file);
  await expect(dialog.getByText("1 round", { exact: false })).toBeVisible();
  await dialog.getByRole("button", { name: "Cancel" }).click();
  expect(await rounds()).toBe(1);
});

test("a session that ends mid-round: the round is kept for a new guest, and the page says so", async ({
  page,
  context,
}) => {
  test.slow(); // a whole round at a human pace, beside the other tests
  await answered(page); // not the first visit: its question is answered
  await page.goto("/");
  const demo = execFileSync("go", ["-C", "..", "run", "./tools/demo"], { encoding: "utf8" });
  expect((await page.request.post("/api/import", { data: demo })).ok()).toBe(true);
  await page.evaluate(() => localStorage.setItem("tt.checkedIn", "true"));
  await page.reload();
  await page.getByRole("button", { name: "Practice" }).click();
  await expect(page.getByRole("region", { name: "Text to type" })).toHaveAttribute("aria-busy", "false");
  await page.keyboard.press((await untyped(page))[0] ?? "a");
  await context.clearCookies(); // the guest cookie expires, or is cleared, mid-round
  // the next call to the server finds no cookie: the page says so at once, and the round goes on
  const said = page.getByText("New session started", { exact: false });
  for (let i = 0; i < 300 && !(await said.count()); i++) await page.keyboard.press((await untyped(page))[0] ?? "a");
  await expect(said).toBeVisible();
  await typeRound(page);
  await expect(page.locator("[data-last-round]")).toBeVisible();
  // the whole page is the new guest's: Learn has no rounds, not the old guest's
  await page.keyboard.press("Alt+2");
  await page.keyboard.press("Backquote");
  await expect(page.getByText("Nothing here yet. Finish a round and the numbers show up.")).toBeVisible();
});

test("a round whose next words do not come ends with what is typed and is saved, not stuck at its text's end", async ({
  page,
}) => {
  test.slow(); // a whole round at a human pace, beside the other tests
  await toLearn(page);
  // the round's first words came; every later portion fails
  await page.route("**/api/learn/portion", (route) => route.abort());
  // type to the end of the words there are
  for (let n = 0; n < 400; n++) {
    const next = (await untyped(page))[0];
    if (!next) break;
    await page.keyboard.press(next === " " ? "Space" : next, { delay: 0 });
    await page.waitForTimeout(DELAY);
  }
  expect(await counter(page)).not.toMatch(/^30 \//);
  // the round, shorter than its 30 words, is saved (the next round cannot come while the words do not)
  const saved = async () => (await page.request.get("/api/learn/stats").then((r) => r.json())).history.count;
  await expect.poll(saved).toBe(1);
});

test("Practice's result says which pairs the next round brings more of, as the server names them", async ({ page }) => {
  test.slow(); // a whole round at a human pace, beside the other tests
  await page.route("**/api/practice/results", async (route) => {
    const response = await route.fetch();
    const body: PracticeResult = await response.json();
    body.next = ["th", "er"];
    await route.fulfill({ response, json: body });
  });
  await answered(page); // not the first visit: its question is answered
  await page.goto("/");
  await page.getByRole("button", { name: "Practice" }).click();
  await expect(page.getByRole("region", { name: "Text to type" })).toHaveAttribute("aria-busy", "false");
  await typeRound(page);
  await expect(page.locator("[data-last-round]")).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(page.locator("[data-more]")).toHaveText("next round, more of th · er");
});

test("a slow connection: a round's end says it is saving until its result comes", async ({ page }) => {
  test.slow(); // a whole round at a human pace, beside the other tests
  await page.route("**/api/practice/results", async (route) => {
    await new Promise((r) => setTimeout(r, 2000)); // the answer two seconds away
    await route.continue();
  });
  await answered(page); // not the first visit: its question is answered
  await page.goto("/");
  await page.getByRole("button", { name: "Practice" }).click();
  await expect(page.getByRole("region", { name: "Text to type" })).toHaveAttribute("aria-busy", "false");
  const saving = page.getByText("Saving round…");
  let n = 0;
  while (!(await saving.count()) && n++ < 400) {
    const next = (await untyped(page))[0];
    if (next) await page.keyboard.press(next === " " ? "Space" : next, { delay: 0 });
    await page.waitForTimeout(DELAY);
  }
  await expect(saving).toBeVisible();
  await expect(page.locator("[data-last-round]")).toBeVisible();
  await expect(saving).toBeHidden();
});

test("the stats open from the header on a phone, which has no ~ key", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await answered(page); // not the first visit: its question is answered
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Stats", exact: true })).toBeHidden(); // Basics has no stats
  await page.getByRole("button", { name: "Practice" }).click();
  await page.getByRole("button", { name: "Stats", exact: true }).click();
  await expect(page.getByRole("region", { name: "Practice Stats" })).toBeVisible();
});

test("alt+1 to alt+3 open the modes from anywhere, the typing screen too, with no mouse", async ({ page }) => {
  await toLearn(page);
  const open = (name: string) =>
    expect(page.getByRole("navigation", { name: "Modes" }).getByRole("button", { name, exact: true })).toHaveAttribute(
      "aria-current",
      "page",
    );
  await page.keyboard.press("j"); // the round has started
  for (const [key, name] of [
    ["Alt+3", "Practice"],
    ["Alt+4", "Practice"], // no fourth mode: nothing changes
    ["Alt+1", "Basics"],
    ["Alt+2", "Learn"],
  ]) {
    await page.keyboard.press(key);
    await open(name);
  }
  await expect(page.getByRole("navigation", { name: "Modes" }).getByRole("button")).toHaveCount(3);
  await expect(page.getByRole("button", { name: "Learn", exact: true })).toHaveAttribute("aria-keyshortcuts", "Alt+2");
});

test("the language button goes round the languages and the choice stays", async ({ page }) => {
  await answered(page); // not the first visit: its question is answered
  await page.goto("/");
  const lang = page.getByRole("button", { name: "Switch language" });
  await expect(lang).toHaveText("en");
  await lang.click();
  await expect(page.locator("html")).toHaveAttribute("lang", "pl");
  // the page speaks Polish now, without being drawn again, and still after a reload
  await expect(page.getByRole("button", { name: "Podstawy", exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("button", { name: "Zmień język" })).toHaveText("pl");
  await expect(page.getByRole("heading", { name: "Palce wskazujące na F i J" })).toBeVisible();
});

test("keys go to the layer on top: the stats take Escape and the round's keys", async ({ page }) => {
  await toLearn(page);
  await page.keyboard.press("Backquote");
  const stats = page.getByRole("region", { name: "Learn Stats" });
  await expect(stats).toBeVisible();
  // a letter types nothing under the stats
  await page.keyboard.press((await untyped(page))[0] ?? "a");
  await expect(page.locator("[data-text] > span[data-m='1']")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(stats).toBeHidden();
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

  test("the page says typing needs a keyboard and shows no key chips", async ({ page }) => {
    await answered(page); // not the first visit: its question is answered
    await page.goto("/");
    await expect(
      page.getByText("typeTrain doesn't leave the station without real keys.", { exact: false }),
    ).toBeVisible();
    await expect(page.locator(".kbd:visible")).toHaveCount(0);
  });

  test("with no keyboard there is no round to type, and nothing to press", async ({ page }) => {
    await page.addInitScript(() => {
      for (const [k, v] of Object.entries({ screen: "learn", checkedIn: true }))
        localStorage.setItem(`tt.${k}`, JSON.stringify(v));
    });
    await page.goto("/");
    await expect(
      page.getByText("typeTrain doesn't leave the station without real keys.", { exact: false }),
    ).toBeVisible();
    await expect(page.getByRole("heading", { name: "typetrain" })).toBeVisible();
    await expect(page.getByRole("region", { name: "Text to type" })).toHaveCount(0);
    await expect(page.getByRole("button")).toHaveCount(0);
  });

  test("a key pressed on a connected keyboard brings the round, and is not typed into it", async ({ page }) => {
    await page.addInitScript(() => {
      for (const [k, v] of Object.entries({ screen: "learn", checkedIn: true }))
        localStorage.setItem(`tt.${k}`, JSON.stringify(v));
    });
    await page.goto("/");
    await expect(
      page.getByText("typeTrain doesn't leave the station without real keys.", { exact: false }),
    ).toBeVisible();
    await page.keyboard.press("x");
    const text = page.getByRole("region", { name: "Text to type" });
    await expect(text).toHaveAttribute("aria-busy", "false");
    await expect(
      page.getByText("typeTrain doesn't leave the station without real keys.", { exact: false }),
    ).toHaveCount(0);
    await expect(page.locator("[data-text] > span.text-ink, [data-text] > span.text-bad")).toHaveCount(0);
  });
});

test("on a computer the page says nothing about a keyboard and names the keys", async ({ page }) => {
  await answered(page); // not the first visit: its question is answered
  await page.goto("/");
  await expect(page.getByText("typeTrain doesn't leave the station without real keys.", { exact: false })).toBeHidden();
  await expect(page.locator(".kbd:visible").first()).toBeVisible();
});

test("a round in progress waits in its mode while another mode is open", async ({ page }) => {
  await toLearn(page);
  const text = () => page.$$eval("[data-text] > span[data-m]", (s) => s.map((e) => e.textContent).join(""));
  const typedHere = () => page.locator("[data-text] > span.text-ink").count();
  const before = await text();
  for (const ch of before.slice(0, 8)) await page.keyboard.press(ch === " " ? "Space" : ch);
  await expect.poll(typedHere).toBe(8);
  await page.keyboard.press("Alt+3");
  await expect(page.getByRole("spinbutton", { name: "Speed goal" })).toBeVisible();
  await page.keyboard.press("Alt+2");
  await expect(page.getByText("Still there? Your round is safe — press any key.", { exact: true })).toBeVisible();
  expect((await text()).slice(0, 20)).toBe(before.slice(0, 20));
  await expect.poll(typedHere).toBe(8);
  await page.keyboard.press(before[8] === " " ? "Space" : (before[8] ?? "a"));
  await expect.poll(typedHere).toBe(9);
});

test("browser zoom makes the text bigger on the screen, and the keyboard stays", async ({ browser }) => {
  // a laptop's window at 100 %, then the same window zoomed: fewer CSS pixels, each drawn bigger. A letter's size on
  // the glass is its CSS size times the zoom; it must grow with the zoom, not be scaled back to the same glass
  const glass = async (zoom: number) => {
    const context = await browser.newContext({
      viewport: { width: Math.round(1366 / zoom), height: Math.round(620 / zoom) },
      deviceScaleFactor: zoom,
    });
    const page = await context.newPage();
    await page.addInitScript(() => {
      for (const [k, v] of Object.entries({ screen: "learn", checkedIn: true }))
        localStorage.setItem(`tt.${k}`, JSON.stringify(v));
    });
    await page.goto("/");
    await expect(page.getByRole("region", { name: "Text to type" })).toHaveAttribute("aria-busy", "false");
    await page.waitForTimeout(400);
    // the letter's size as set, times any CSS zoom over it, not its box: the box is the font's, and the fallback shown
    // while the font loads has another one
    const size = await page.evaluate(() => {
      const text = document.querySelector<HTMLElement>("[data-text]");
      const letter = text?.querySelector("span[data-m]");
      const nav = document.querySelector("header nav button")?.getBoundingClientRect();
      const zoomed = text ? text.getBoundingClientRect().width / text.offsetWidth : 0;
      return { letter: letter ? parseFloat(getComputedStyle(letter).fontSize) * zoomed : 0, nav: nav?.height ?? 0 };
    });
    // the keyboard is still there on a computer's narrow, zoomed window
    await expect(page.getByRole("region", { name: "Keyboard" })).toBeVisible();
    await context.close();
    return { letter: size.letter * zoom, nav: size.nav * zoom };
  };
  const full = await glass(1);
  for (const [zoom, least] of [
    [1.5, 1.4],
    [2, 1.8],
  ] as const) {
    const zoomed = await glass(zoom);
    expect(zoomed.letter / full.letter, `a letter of the text at ${zoom * 100} %`).toBeGreaterThanOrEqual(least);
    expect(zoomed.nav / full.nav, `a mode's button at ${zoom * 100} %`).toBeGreaterThanOrEqual(least);
  }
});

test("with the server gone, export, reset and Learn's first question say so instead of doing nothing", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: QUESTION })).toBeVisible();
  await page.route("**/api/**", (route) => route.fulfill({ status: 500, json: { error: "internal error" } }));
  const said = page.getByText("The server is daydreaming — try again in a moment.");
  await page.keyboard.press("1");
  await expect(said).toBeVisible();
  await expect(page.getByRole("heading", { name: QUESTION })).toBeVisible();
  await expect(said).toHaveCount(0, { timeout: 10_000 });
  // the server back for a moment: the question answered, the stats and their foot open, then gone again
  await page.unroute("**/api/**");
  await page.keyboard.press("2");
  await expect(page.getByRole("region", { name: "Text to type" })).toHaveAttribute("aria-busy", "false");
  // rounds to export and reset: the progress data offers neither before any round
  const demo = execFileSync("go", ["-C", "..", "run", "./tools/demo"], { encoding: "utf8" });
  expect((await page.request.post("/api/import", { data: demo })).ok()).toBe(true);
  await page.reload();
  await expect(page.getByRole("region", { name: "Text to type" })).toHaveAttribute("aria-busy", "false");
  await page.keyboard.press("Backquote");
  const dialog = page.getByRole("group", { name: "Progress" });
  await expect(dialog).toBeVisible();
  await page.route("**/api/**", (route) => route.fulfill({ status: 500, json: { error: "internal error" } }));
  await dialog.getByRole("button", { name: "Export" }).click();
  await expect(said).toBeVisible();
  await expect(said).toHaveCount(0, { timeout: 10_000 });
  await page.getByRole("button", { name: "Start over" }).click();
  await page.getByRole("dialog", { name: "Start over" }).getByRole("button", { name: "Reset all" }).click();
  await expect(said).toBeVisible();
});

test("a round left while it saves is saved, and starts no next round in the mode no longer on screen", async ({
  page,
}) => {
  test.slow(); // a whole round at a human pace, beside the other tests
  await page.route("**/api/learn/results", async (route) => {
    await new Promise((r) => setTimeout(r, 1500)); // the save on its way as the typist leaves
    await route.continue();
  });
  await toLearn(page);
  await typeRound(page);
  await page.keyboard.press("Alt+3");
  let after = 0;
  page.on("request", (r) => {
    if (r.url().includes("/api/learn/portion")) after++;
  });
  await expect(page.getByRole("region", { name: "Text to type" })).toHaveAttribute("aria-busy", "false");
  await page.waitForTimeout(2500);
  expect(after, "Learn asked for a next round from behind Practice").toBe(0);
  const stats = await page.request.get("/api/learn/stats").then((r) => r.json());
  expect(stats.history.count).toBe(1);
});

test("keys work alike everywhere: Option+Backspace takes back a word, a held key types once in Basics", async ({
  page,
}) => {
  await toLearn(page);
  // up to three letters of the first word: it may be a shorter one, as "as"
  const word = ((await untyped(page)).join("").split(" ")[0] ?? "").slice(0, 3);
  for (const c of word) await page.keyboard.press(c);
  await expect(page.locator("[data-text] > span[data-m='1']")).toHaveCount(word.length);
  await page.keyboard.press("Alt+Backspace"); // the Mac's word back, as Ctrl+Backspace is elsewhere
  await expect(page.locator("[data-text] > span[data-m='1']")).toHaveCount(0);

  await page.getByRole("button", { name: "Basics" }).click();
  const line = (await page.locator("main p[aria-label]").getAttribute("aria-label")) ?? "";
  const typed = page.locator("main p[aria-label] > span.text-ink");
  // a key held down repeats: only its first press counts, even where the line wants that letter again
  await page.keyboard.press(line[0] ?? "f");
  const again = line[1] === " " ? " " : (line[1] ?? "j");
  await page.evaluate(
    ([key, code]) => window.dispatchEvent(new KeyboardEvent("keydown", { key, code, repeat: true, bubbles: true })),
    [again, again === " " ? "Space" : `Key${again.toUpperCase()}`],
  );
  await expect(typed).toHaveCount(1);
});

test("the first visit's question marks no mode open at the top: none is chosen yet", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: QUESTION })).toBeVisible();
  const modes = page.getByRole("navigation", { name: "Modes" });
  await expect(modes.locator("[aria-current]")).toHaveCount(0);
  await expect(modes.locator("button.bg-ghost")).toHaveCount(0);
});

/** demoLearn opens Learn on the demo's rounds: letters typed, one of them in work, a ring on the rail. */
async function demoLearn(page: Page) {
  await answered(page); // not the first visit: its question is answered
  await page.goto("/");
  const demo = execFileSync("go", ["-C", "..", "run", "./tools/demo"], { encoding: "utf8" });
  expect((await page.request.post("/api/import", { data: demo })).ok()).toBe(true);
  await page.reload();
  await page.getByRole("button", { name: "Learn", exact: true }).click();
  await expect(page.getByRole("region", { name: "Text to type" })).toHaveAttribute("aria-busy", "false");
}

test("Learn's rail fills an open letter under the mouse, with no underline, a letter with its number over it too", async ({
  page,
}) => {
  await demoLearn(page);
  const station = page.locator("[data-mode-line] button.st:has(.pct)").first();
  const look = () =>
    station.locator("> span").evaluate((el) => {
      const s = getComputedStyle(el);
      return { line: s.textDecorationLine, fill: s.backgroundColor };
    });
  const rest = await look();
  await station.hover();
  await expect.poll(async () => (await look()).fill).not.toBe(rest.fill);
  expect((await look()).line).toBe("none");
});

test("on the light page the rail's marks are drawn in the accent's deeper shade, as its ring is", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("tt.theme", JSON.stringify("light")));
  await demoLearn(page);
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  const rail = page.locator("[data-mode-line]");
  const deep = await rail
    .locator(".lit")
    .first()
    .evaluate((el) => getComputedStyle(el).stroke);
  // Learn's letters: the bar of the letter in work fills in it, and the next letter is ringed in it
  const marks = await rail.evaluate((el) => ({
    bar: getComputedStyle(el.querySelector(".st.ringed i") as Element).backgroundImage,
    next: getComputedStyle(el.querySelector(".next > span") as Element).outlineColor,
  }));
  expect(marks.bar).toContain(deep);
  expect(marks.next).toBe(deep);
});

test("a new letter's card comes in above the board, which stands still", async ({ page }) => {
  test.slow(); // a whole round at a human pace, beside the other tests
  await page.route("**/api/learn/results", async (route) => {
    const response = await route.fetch();
    const body: LearnResult = await response.json();
    body.newLetter = "k";
    await route.fulfill({ response, json: body });
  });
  await answered(page);
  await page.addInitScript(() => localStorage.setItem("tt.screen", JSON.stringify("learn")));
  await page.goto("/");
  await expect(page.getByRole("region", { name: "Text to type" })).toHaveAttribute("aria-busy", "false");
  await typeRound(page);
  const card = page.getByRole("status");
  await expect(card).toBeVisible();
  // nothing that moves as the card comes holds the keyboard or the rail
  const moving = await card.evaluate((el) => {
    const board = document.querySelector("section[aria-label='Keyboard']");
    if (!board || el.contains(board)) return ["no board, or a second one in the card"];
    return document
      .getAnimations()
      .map((a) => (a.effect as KeyframeEffect | null)?.target)
      .filter((t): t is Element => !!t && t.contains(board))
      .map((t) => t.className.slice(0, 40));
  });
  expect(moving).toEqual([]);
});

test("the keyboard's button shows only where a keyboard is: not on the first question, a result or the stats", async ({
  page,
}) => {
  const button = page.getByRole("banner").getByRole("button", { name: "Keyboard" });
  await page.goto("/");
  await expect(page.getByRole("heading", { name: QUESTION })).toBeVisible();
  await expect(button).toHaveCount(0);
  await page.keyboard.press("3");
  await expect(page.getByRole("region", { name: "Text to type" })).toHaveAttribute("aria-busy", "false");
  await expect(button).toBeVisible();
  await page.keyboard.press("Backquote");
  await expect(page.getByRole("region", { name: /Stats/ })).toBeVisible();
  await expect(button).toHaveCount(0);
});

test("Learn's rail marks one letter in the accent: the newest letter's dot is grey while another is in work", async ({
  page,
}) => {
  await demoLearn(page);
  const rail = page.locator("[data-mode-line]");
  await expect(rail.locator("[data-fill]")).toHaveCount(1);
  const [dot, bar] = await rail.evaluate((el) => [
    getComputedStyle(el.querySelector(".here > span") as Element, "::after").backgroundColor,
    getComputedStyle(el.querySelector(".st.ringed i") as Element).backgroundImage,
  ]);
  expect(dot).not.toBe("rgba(0, 0, 0, 0)");
  expect(bar).not.toContain(dot);
});

test("only what applies is offered: no export or start over before any round, and start over is not red at rest", async ({
  page,
}) => {
  await answered(page);
  await page.goto("/");
  await page.getByRole("button", { name: "Learn", exact: true }).click();
  await page.keyboard.press("Backquote");
  const data = page.getByRole("group", { name: "Progress" });
  await expect(data.getByText("Import")).toBeVisible();
  await expect(page.getByRole("button", { name: "Start over" })).toHaveCount(0);
  await expect(data.getByRole("button", { name: "Export" })).toHaveCount(0);
  const demo = execFileSync("go", ["-C", "..", "run", "./tools/demo"], { encoding: "utf8" });
  expect((await page.request.post("/api/import", { data: demo })).ok()).toBe(true);
  await page.reload();
  await page.keyboard.press("Backquote");
  await expect(data.getByRole("button", { name: "Export" })).toBeVisible();
  // the header's button as quiet as the theme's beside it
  const color = (name: string) =>
    page
      .getByRole("banner")
      .getByRole("button", { name })
      .evaluate((el) => getComputedStyle(el).color);
  expect(await color("Start over")).toBe(await color("Switch theme"));
});

test("a sprint's length keeps its size when the countdown starts", async ({ page }) => {
  await answered(page);
  await page.goto("/");
  await page.getByRole("button", { name: "Practice" }).click();
  await page.getByRole("group", { name: "Round" }).getByRole("button", { name: "Sprint" }).click();
  const size = () =>
    page
      .locator("[data-count] .tick, [data-count]")
      .last()
      .evaluate((el) => getComputedStyle(el).fontSize);
  const before = await size();
  await page.keyboard.press((await untyped(page))[0] ?? "a");
  await expect.poll(size).toBe(before);
});

test("a round's chart names the word nearest the pointer, between the marks too", async ({ page }) => {
  test.slow(); // a whole round at a human pace, beside the other tests
  await answered(page);
  await page.goto("/");
  await page.getByRole("button", { name: "Practice" }).click();
  await expect(page.getByRole("region", { name: "Text to type" })).toHaveAttribute("aria-busy", "false");
  await typeRound(page);
  await page.keyboard.press("Enter");
  const result = page.getByRole("region", { name: "Result" });
  const chart = result.locator("svg").first().locator("..");
  const box = await chart.boundingBox();
  if (!box) throw new Error("no chart");
  // a third of the way in and low down: on no mark
  await page.mouse.move(box.x + box.width / 3, box.y + box.height - 2);
  await expect(result.getByRole("tooltip")).toBeVisible();
  // at the right end the name keeps inside the chart
  // the chart is measured on each try: once the round is saved, the column beside it can grow and narrow it
  await expect
    .poll(async () => {
      const now = await chart.boundingBox();
      if (!now) return "no chart";
      await page.mouse.move(now.x + now.width - 1, now.y + now.height - 2);
      const tip = await result
        .getByRole("tooltip")
        .boundingBox({ timeout: 1000 })
        .catch(() => null);
      return tip ? tip.x + tip.width - (now.x + now.width) : "no tooltip";
    })
    .toBeLessThanOrEqual(1);
});

test("every quiet control lights the same way under the mouse: its text to ink on the same fill", async ({ page }) => {
  await answered(page);
  await page.goto("/");
  await page.getByRole("button", { name: "Practice" }).click();
  await expect(page.getByRole("region", { name: "Text to type" })).toHaveAttribute("aria-busy", "false");
  const look = async (loc: ReturnType<Page["locator"]>) => {
    await loc.hover();
    await page.waitForTimeout(200); // the colours ease in
    return loc.evaluate((el) => [getComputedStyle(el).color, getComputedStyle(el).backgroundColor].join(" / "));
  };
  const modes = page.getByRole("navigation", { name: "Modes" });
  const seen = [
    await look(modes.getByRole("button", { name: "Learn", exact: true })),
    await look(page.getByRole("group", { name: "Round" }).getByRole("button", { name: "Sprint" })),
    await look(page.getByRole("banner").getByRole("button", { name: /language/i })),
  ];
  expect(new Set(seen).size, seen.join(" | ")).toBe(1);
  expect(seen[0]).not.toContain("rgba(0, 0, 0, 0)");
});

test("switching modes fades the new screen in where the old one stood: the keyboard does not move", async ({
  page,
}) => {
  await toLearn(page);
  const keyboard = page.locator("section[aria-label='Keyboard']");
  const before = await keyboard.boundingBox();
  // read in the frames right after the switch, while the new screen comes in
  const tops = await page.evaluate(async () => {
    (document.querySelector("nav[aria-label='Modes'] button") as HTMLElement).click(); // Basics
    const seen: number[] = [];
    for (let i = 0; i < 12; i++) {
      await new Promise((r) => requestAnimationFrame(r));
      const k = document.querySelector("section[aria-label='Keyboard']");
      if (k) seen.push(Math.round(k.getBoundingClientRect().top));
    }
    return seen;
  });
  expect(new Set(tops).size, tops.join(" ")).toBe(1);
  expect(tops[0]).toBe(Math.round(before?.y ?? 0));
});

test("the stats fade in over the mode, and the mode fades back in when they close", async ({ page }) => {
  await toLearn(page);
  const running = () =>
    page.evaluate(() =>
      document
        .getAnimations()
        .map((a) => (a as CSSAnimation).animationName)
        .filter(Boolean),
    );
  await page.keyboard.press("Backquote");
  expect(await running()).toContain("fade");
  await page.waitForTimeout(400);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("region", { name: "Text to type" })).toBeVisible();
  expect(await running()).toContain("fade");
});

test("a round's result closes as the stats do: the round under it fades back in", async ({ page }) => {
  test.slow(); // a whole round at a human pace, beside the other tests
  await toPractice(page);
  await typeRound(page);
  await expect(page.locator("[data-last-round]")).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(page.getByText("speed, word by word")).toBeVisible();
  await page.waitForTimeout(400);
  await page.keyboard.press("Escape");
  const fading = await page
    .locator("[data-text-block]")
    .evaluate((el) => el.getAnimations().map((a) => (a as CSSAnimation).animationName));
  expect(fading).toContain("fade");
});

test("the first tip fades in as every later one does", async ({ page }) => {
  await answered(page);
  await page.goto("/");
  // the tip's opacity turns 1 when it shows: then it must be on its way there, not there at once
  await page.evaluate(() => {
    const w = window as unknown as { fades: number[] };
    w.fades = [];
    new MutationObserver(() => {
      const tip = document.getElementById("tip");
      if (tip?.style.opacity === "1") w.fades.push(tip.getAnimations().length);
    }).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["style"] });
  });
  const modes = page.getByRole("navigation", { name: "Modes" });
  for (const name of ["Practice", "Learn"]) {
    await modes.getByRole("button", { name, exact: true }).hover();
    await expect(page.getByRole("tooltip")).toHaveCSS("opacity", "1");
    await page.mouse.move(5, 5);
    await expect(page.getByRole("tooltip")).toHaveCSS("opacity", "0");
  }
  const fades = await page.evaluate(() => (window as unknown as { fades: number[] }).fades);
  expect(fades.length).toBeGreaterThanOrEqual(2);
  expect(
    fades.every((n) => n > 0),
    fades.join(" "),
  ).toBe(true);
});

test("a new theme opens as one picture: nothing in it eases from the old colours; a language cross-fades on the page's easing", async ({
  page,
}) => {
  await answered(page);
  await page.goto("/");
  await page.getByRole("button", { name: "Learn", exact: true }).click();
  await expect(page.getByRole("region", { name: "Text to type" })).toHaveAttribute("aria-busy", "false");
  await page.mouse.move(5, 5);
  // from the keyboard, so no hover or press has a colour or a size of its own on its way
  const transitions = () =>
    page.evaluate(async () => {
      const seen = new Set<string>();
      for (let i = 0; i < 10; i++) {
        for (const a of document.getAnimations())
          if (a instanceof CSSTransition)
            seen.add(`${a.transitionProperty} on ${(a.effect as KeyframeEffect).target?.nodeName}`);
        await new Promise((r) => requestAnimationFrame(r));
      }
      return [...seen];
    });
  await page.getByRole("button", { name: "Switch theme" }).focus();
  await page.waitForTimeout(400); // the focus's tip done coming
  await page.keyboard.press("Enter");
  expect(await transitions()).toEqual([]);
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await page.waitForTimeout(400);
  await page.getByRole("button", { name: /Switch language/ }).focus();
  await page.keyboard.press("Enter");
  const easing = await page.evaluate(async () => {
    for (let i = 0; i < 10; i++) {
      const a = document
        .getAnimations()
        .find(
          (x) =>
            (x.effect as KeyframeEffect).pseudoElement === "::view-transition-new(root)" &&
            (x as CSSAnimation).animationName?.includes("fade"),
        );
      if (a) return (a.effect as KeyframeEffect).getKeyframes()[0]?.easing;
      await new Promise((r) => requestAnimationFrame(r));
    }
    return "no cross-fade";
  });
  expect(easing).toBe("cubic-bezier(0.22, 1, 0.36, 1)");
});

test("a new letter's card waits for a key: no countdown starts the round by itself", async ({ page }) => {
  test.slow(); // a whole round at a human pace, beside the other tests
  await page.route("**/api/learn/results", async (route) => {
    const response = await route.fetch();
    const body: LearnResult = await response.json();
    body.newLetter = "k";
    await route.fulfill({ response, json: body });
  });
  await answered(page);
  await page.addInitScript(() => localStorage.setItem("tt.screen", JSON.stringify("learn")));
  await page.goto("/");
  await expect(page.getByRole("region", { name: "Text to type" })).toHaveAttribute("aria-busy", "false");
  await typeRound(page);
  const card = page.getByRole("status");
  await expect(card).toBeVisible();
  await page.waitForTimeout(5000); // longer than the countdown the card had
  await expect(card).toBeVisible();
  await card.getByRole("button", { name: "Start" }).click(); // by mouse as well as by key
  await expect(card).toHaveCount(0);
});

test("the help button on the keyboard shows which finger types which key while it is hovered or focused, and only then", async ({
  page,
}) => {
  await toLearn(page);
  const help = page.locator("[data-finger-help]");
  const keys = page.locator("section[aria-label='Keyboard'] [data-key]");
  const lit = page.locator("section[aria-label='Keyboard'] [data-lit]");
  const resting = await lit.count();
  // at rest: no map, and only Learn's open letters lit
  await expect(page.locator("#finger-map")).toHaveCount(0);
  expect(resting).toBeLessThan((await keys.count()) - 1);
  await help.hover();
  await expect(page.locator("#finger-map")).toBeVisible();
  const legend = await page.locator("#finger-map").boundingBox();
  const board = await page.locator("section[aria-label='Keyboard']").boundingBox();
  const text = await page.getByRole("region", { name: "Text to type" }).boundingBox();
  // under the keys, or where the window has no room left there, over the rail: never over the keys or the text
  expect(legend && board && (legend.y >= board.y + board.height || legend.y + legend.height <= board.y)).toBe(true);
  expect(legend && text && legend.y >= text.y + text.height).toBe(true);
  expect(legend && legend.y + legend.height <= (page.viewportSize()?.height ?? 0)).toBe(true);
  // every key that types a character, the number row and the backslash too, in a finger's colour; the space bar is the thumb's
  await expect(lit).toHaveCount((await keys.count()) - 1);
  // every cap, the modifiers too: a key with no finger would be grey, a colour no letter and not the space bar has
  const grey = await page.evaluate(() => {
    const caps = [...document.querySelectorAll<HTMLElement>("section[aria-label='Keyboard'] .cap")];
    const top = (k: HTMLElement) => k.style.getPropertyValue("--top");
    const fingers = new Set(caps.filter((k) => /^[a-z ]$/.test(k.dataset.key ?? "")).map(top));
    return caps.filter((k) => !fingers.has(top(k))).map((k) => k.dataset.key ?? k.textContent?.trim());
  });
  expect(grey).toEqual([]);
  // two hands, each finger in its own finger's colour, the thumbs in theirs: the colours the keys are drawn from
  const layout: { fingers: Record<string, { color: string }> } = await page.request
    .get("/api/layout")
    .then((r) => r.json());
  const fills = await page
    .locator("#finger-map svg rect:not(.palm)")
    .evaluateAll((rects) => rects.map((r) => r.getAttribute("fill")));
  expect(fills).toHaveLength(10);
  expect(new Set(fills)).toEqual(new Set(Object.values(layout.fingers).map((f) => f.color)));
  await page.mouse.move(0, 0);
  await expect(page.locator("#finger-map")).toHaveCount(0);
  await expect(lit).toHaveCount(resting);
  await help.focus();
  await expect(page.locator("#finger-map")).toBeVisible();
  await help.blur();
  await expect(page.locator("#finger-map")).toHaveCount(0);
});

test("how the site teaches opens from the first visit's question and from the header, says Learn's mark, and goes back", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: QUESTION })).toBeVisible();
  // the first visit's own way to it
  await page.getByRole("main").getByRole("button", { name: "How it works" }).click();
  const guide = page.getByRole("region", { name: "How it works" });
  await expect(guide).toBeVisible();
  // the three stages in their order, and the mark Learn's letters are brought to, as the server counts it
  const stages = guide.getByRole("listitem").filter({ has: page.locator("b") });
  await expect(stages).toHaveText([/^\s*Basics/, /^\s*Learn/, /^\s*Practice/]);
  const stats: LearnStats = await page.request.get("/api/learn/stats").then((r) => r.json());
  const board = page.getByRole("region", { name: "Keyboard" });
  await expect(board.locator(".work")).toHaveAccessibleName(new RegExp(`Full at ${stats.mastery}% accuracy`));
  await expect(board.locator(".ahead")).toHaveCount(1);
  // it takes the keys while it is open: the question's 1 answers nothing
  await page.keyboard.press("1");
  await expect(guide).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(guide).toHaveCount(0);
  await expect(page.getByRole("heading", { name: QUESTION })).toBeVisible();
  // in a small window too, where the question moves up to the header: the header's button is not covered
  await page.setViewportSize({ width: 800, height: 600 });
  await page.getByRole("banner").getByRole("button", { name: "How it works" }).click();
  await expect(guide).toBeVisible();
  await guide.getByRole("button", { name: "Back" }).click();
  await expect(guide).toHaveCount(0);
  await page.setViewportSize({ width: 1366, height: 820 });
  // from a mode's screen, by the header's button, in the text's place; the button again brings the text back
  await page.keyboard.press("2");
  const text = page.getByRole("region", { name: "Text to type" });
  await expect(text).toHaveAttribute("aria-busy", "false");
  const button = page.getByRole("banner").getByRole("button", { name: "How it works" });
  await button.click();
  await expect(guide).toBeVisible();
  await expect(text).toBeHidden();
  await expect(button).toHaveAttribute("aria-pressed", "true");
  await button.click();
  await expect(guide).toHaveCount(0);
  await expect(text).toBeVisible();
  // and by its own button, which names the key
  await button.click();
  await guide.getByRole("button", { name: "Back" }).click();
  await expect(guide).toHaveCount(0);
  // the keys of the modes work over it too
  await button.click();
  await expect(guide).toBeVisible();
  await page.keyboard.press("Alt+3");
  await expect(guide).toHaveCount(0);
  await expect(page.getByRole("banner").getByRole("button", { name: "Practice" })).toHaveAttribute(
    "aria-current",
    "page",
  );
});

test("Learn's rail says in words what its letter in work is for and how many letters are open, and not while you type", async ({
  page,
}) => {
  await toLearn(page);
  const stats: LearnStats = await page.request.get("/api/learn/stats").then((r) => r.json());
  const note = page.locator("[data-mode-line] [data-rail-note]");
  await expect(note).toContainText(`${stats.unlocked} of ${stats.letters.length} unlocked`);
  // the letter with the ring, in words: the newest opens the next at the mark; any other takes the rounds until it
  // reaches it
  const ringed = (await page.locator("[data-mode-line] .st.ringed > span").textContent()) ?? "";
  const next = stats.letters[stats.unlocked]?.char ?? "";
  await expect(note.locator("span").first()).toHaveText(
    new RegExp(
      `^${ringed}: \\d+% mastered\\. (At ${stats.mastery}% ${next} opens|Rounds lean on it until it reaches ${stats.mastery}%)\\.$`,
    ),
  );
  await page.mouse.move(1, 1);
  for (const c of (await untyped(page)).slice(0, 4)) await page.keyboard.press(c === " " ? "Space" : c);
  await expect.poll(() => note.evaluate((el) => Number(getComputedStyle(el).opacity))).toBe(0);
});

test("the footer's start over goes with Esc, a click elsewhere or a key typed, and erases nothing then", async ({
  page,
}) => {
  await answered(page);
  await page.goto("/");
  const demo = execFileSync("go", ["-C", "..", "run", "./tools/demo"], { encoding: "utf8" });
  expect((await page.request.post("/api/import", { data: demo })).ok()).toBe(true);
  const before = (await page.request.get("/api/export").then((r) => r.json())).rounds.length;
  await page.reload();
  await page.getByRole("button", { name: "Learn", exact: true }).click();
  const text = page.getByRole("region", { name: "Text to type" });
  await expect(text).toHaveAttribute("aria-busy", "false");
  const button = page.getByRole("button", { name: "Start over" });
  const panel = page.getByRole("dialog", { name: "Start over" });
  await button.click();
  await expect(panel).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(panel).toHaveCount(0);
  await expect(text).toBeVisible();
  await button.click();
  await page.locator("[data-text]").click();
  await expect(panel).toHaveCount(0);
  await button.click();
  await expect(panel).toBeVisible();
  const first = (await untyped(page))[0] ?? "";
  await page.keyboard.press(first === " " ? "Space" : first);
  await expect(panel).toHaveCount(0);
  expect((await page.request.get("/api/export").then((r) => r.json())).rounds.length).toBe(before);
});
