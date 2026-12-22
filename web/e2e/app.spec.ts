// What a person does on the site, typed in a real browser. Every test is a
// new browser, so a new guest with no rounds.

import { execFileSync } from "node:child_process";
import { expect, type Locator, type Page, test } from "@playwright/test";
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

/** running counts the animations under way, but for the ones that repeat in place (the bumps of F and J). */
const running = (page: Page) =>
  page.evaluate(
    () =>
      document
        .getAnimations()
        .filter((a) => a.playState === "running" && a.effect?.getComputedTiming().iterations === 1).length,
  );

/** spinTo steps a picker with the arrow keys until it shows the wanted value. */
async function spinTo(page: Page, name: RegExp, value: string) {
  const picker = page.getByRole("spinbutton", { name });
  await picker.focus();
  for (const key of ["ArrowDown", "ArrowUp"]) {
    for (let i = 0; i < 12 && (await picker.getAttribute("aria-valuetext")) !== value; i++) await picker.press(key);
  }
  await expect(picker).toHaveAttribute("aria-valuetext", value);
}

test("the first visit's question gives way to a mode picked in the header, by click or alt and its number", async ({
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

test("the first visit's question reads its keys by their place, so a French keyboard answers too", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: QUESTION })).toBeVisible();
  // the key of the answer 1 without Shift, as an AZERTY layout sends it
  await page.evaluate(() =>
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "&", code: "Digit1", bubbles: true, cancelable: true })),
  );
  await expect(page.getByRole("heading", { name: STEP[0] })).toBeVisible();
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

test("in forced colours the letter at the caret is seen", async ({ page }) => {
  await page.emulateMedia({ forcedColors: "active" });
  await toPractice(page);
  const letter = page.locator("[data-text] > span").first();
  const clip = (await letter.boundingBox()) ?? undefined;
  expect(clip).toBeDefined();
  const drawn = await page.screenshot({ clip, animations: "disabled" });
  await letter.evaluate((el) => {
    el.style.visibility = "hidden";
  });
  expect((await page.screenshot({ clip, animations: "disabled" })).equals(drawn), "drawn as if it were hidden").toBe(
    false,
  );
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
    // the step may wait for its turn, and until then the line of the one before stands
    await expect(page.getByRole("heading", { name: STEP[step - 1] })).toBeVisible();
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

test("Basics: a look at another mode, or a reload, keeps the open step, its lines and the finished steps", async ({
  page,
}) => {
  await answered(page); // not the first visit: its question is answered
  await page.addInitScript(() => {
    if (!localStorage.getItem("tt.basics"))
      localStorage.setItem("tt.basics", JSON.stringify({ step: 0, reps: 4, done: [] }));
  });
  await page.goto("/");
  const shown = page.locator("main p[aria-label]");
  const typeLine = async () => {
    const line = (await shown.getAttribute("aria-label")) ?? "";
    for (const ch of line) await page.keyboard.press(ch === " " ? "Space" : ch);
    await expect(shown).not.toHaveAttribute("aria-label", line);
  };
  await typeLine(); // the fifth line of the first step
  await expect(page.getByRole("heading", { name: STEP[1] })).toBeVisible();
  await typeLine();
  const kept = async (when: string) => {
    await expect(page.getByRole("heading", { name: STEP[1] }), when).toBeVisible();
    await expect(page.getByRole("button", { name: STEP[1] }), when).toHaveAccessibleName(/1 of 5 lines$/);
    await expect(page.getByRole("button", { name: STEP[0] }), when).toHaveAccessibleName(/5 of 5 lines$/);
  };
  await kept("before");
  await page.keyboard.press("Alt+2");
  await expect(page.locator("[data-text]")).toBeVisible();
  await page.keyboard.press("Alt+1");
  await kept("after Learn");
  await page.reload();
  await kept("after a reload");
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
  // the next round stands at once, with the keyboard, the round's numbers over it in the count's place, alone,
  // Learn's own measure, the accuracy, first; the footer names the way on
  const line = page.locator("[data-last-round]");
  await expect(line).toHaveText(/^\d+%.*\d+wpm/);
  await expect(page.locator("[aria-live=polite]").filter({ hasText: /^accuracy \d+ %, speed \d+ wpm$/ })).toHaveCount(
    1,
  );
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

test("a round the server is too busy for waits in the browser and goes once it answers, said in the page's words", async ({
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
  // the next words of the next round get through, so the round that waits goes too: no reload, no "online" event
  const saved = page.getByText("Saved", { exact: true });
  for (let i = 0; i < 100 && !(await saved.count()); i++) {
    const next = (await untyped(page))[0] ?? "a";
    await page.keyboard.press(next === " " ? "Space" : next);
  }
  await expect(saved).toBeVisible();
  await expect(page.getByText(/this round waits here/)).toHaveCount(0);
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
  await page.route("**/api/learn/stats?*", (route) =>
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
  await expect(result.getByText(/goal .*reached/)).toHaveCount(0);
  await expect(result.locator("svg line[stroke-dasharray]")).toHaveCount(0); // and no goal's line on the chart
  await expect(result.locator("[data-plot] path")).toHaveCount(1); // the round as one line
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
  const paused = page.getByText("Still there? Your round is safe — just keep typing.");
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
  await expect(page.locator("[data-toasts] > *")).toHaveCount(0);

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
  await expect(page.locator("[data-toasts] > *")).toHaveCount(0);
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
  await expect(page.locator("[data-switches]")).toBeEmpty(); // Learn's text is on the screen, not Practice's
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

test("while you type only the text and the board stay: Practice's settings go, and nothing moves", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: QUESTION })).toBeVisible();
  await page.keyboard.press("3"); // the first visit's question: yes, so Practice
  await expect(page.getByRole("region", { name: "Text to type" })).toHaveAttribute("aria-busy", "false");
  await expect.poll(() => running(page)).toBe(0); // the screen has come in
  const boxes = () =>
    page.evaluate(() =>
      Object.fromEntries(
        Object.entries({ text: ":has(> [data-text])", settings: "[data-switches]", board: ".board" }).map(
          ([name, q]) => {
            const r = document.querySelector(q)?.getBoundingClientRect();
            return [
              name,
              { top: Math.round(r?.top ?? 0), bottom: Math.round(r?.bottom ?? 0), right: Math.round(r?.right ?? 0) },
            ];
          },
        ),
      ),
    );
  const before = await boxes();
  // one row over the text, at the board's right edge, with air between them
  expect(Math.abs((before.settings?.right ?? 0) - (before.board?.right ?? 0))).toBeLessThan(2);
  expect((before.text?.top ?? 0) - (before.settings?.bottom ?? 0)).toBeGreaterThanOrEqual(12);
  const settings = page.locator("[data-switches]");
  await expect(settings.getByRole("spinbutton", { name: /^Speed goal/ })).toBeVisible();
  await page.mouse.move(1, 1);
  for (const c of (await untyped(page)).slice(0, 4)) await page.keyboard.press(c === " " ? "Space" : c);
  await expect(settings).toHaveCSS("opacity", "0");
  await expect(settings).toHaveAttribute("inert", "");
  await expect(page.locator("[data-board]")).toHaveCSS("opacity", "1");
  expect(await boxes()).toEqual(before);
  // Tab: a new round, and the settings are back in their place
  await page.keyboard.press("Tab");
  await expect(settings).toHaveCSS("opacity", "1");
  expect(await boxes()).toEqual(before);
});

test("Practice's word level shows the rounds left to the next one, and its tip says what opens it", async ({
  page,
}) => {
  await toPractice(page);
  const level = page.getByRole("spinbutton", { name: /^Words/ });
  await expect(level).toHaveAttribute("aria-valuetext", "top 200");
  await level.hover();
  const said = page.locator("#tip");
  await expect(said).toHaveText(/(\d+) accurate rounds? at goal speed opens? the top 500 words/);
  const left = Number(/(\d+) accurate/.exec((await said.textContent()) ?? "")?.[1]);
  // a part of the line in the value for each round needed, none filled yet
  await expect(level.locator("[data-progress]")).toHaveAttribute("data-progress", `0/${left}`);
  await expect(level.locator("[data-progress] > *")).toHaveCount(left);
  // a screen reader gets the same words with the focus, once
  await page.mouse.move(0, 0);
  await expect(said).toHaveCSS("opacity", "0");
  await page.keyboard.press("Shift"); // the focus is visible after a key, not after the click that opened Practice
  await level.focus();
  await expect(level).toHaveAccessibleName("Words");
  await expect(level).toHaveAccessibleDescription(/accurate rounds? at goal speed/);
});

test("Learn: a click on an open letter makes the rounds lean on it, and a click on it again gives the choice back", async ({
  page,
}) => {
  await toLearn(page);
  const key = page.locator('[data-key="a"]');
  const round = (focus: string) =>
    page.waitForResponse((r) => {
      const body = r.url().endsWith("/api/learn/portion") ? r.request().postDataJSON() : null;
      return body?.start === true && body.focus === focus;
    });
  await expect(key).toHaveRole("button");
  const picked = round("a");
  await key.click();
  expect((await (await picked).json()).portions[0].focus).toBe("a");
  await expect(key).toHaveAttribute("aria-pressed", "true");
  // it is the letter in work, and no other key is
  await expect(key).toHaveClass(/\bwork\b/);
  await expect(page.locator("[data-key].work")).toHaveCount(1);
  // the pick is kept: the next visit leans on the same letter
  const again = round("a");
  await page.reload();
  await again;
  await expect(key).toHaveAttribute("aria-pressed", "true");
  const back = round("");
  await key.click();
  await back;
  await expect(key).toHaveAttribute("aria-pressed", "false");
  // a letter that is not open yet is no switch
  await expect(page.locator('[data-key="q"]')).not.toHaveRole("button");
});

test("an open key wears its finger's colour, and its letter reads on it, on both pages and as the next key", async ({
  page,
}) => {
  await toLearn(page);
  // each key's colours under its letter and the letter's own: empty, filled and as the next key. A colour drawn on a
  // canvas reads back as sRGB, whatever the CSS says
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
          looks: {
            empty: [v("--open-face"), v("--key-on")],
            filled: [v("--poured"), v("--on-key")],
            "next, empty": [v("--lit-face"), v("--on-key")],
            "next, filled": [v("--lit"), v("--on-key")],
          },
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
    // any open key may be the next one: it must read then too, not only when the round happens to start with it
    for (const { key, looks } of keys)
      for (const [look, [face = [], ink = []]] of Object.entries(looks)) {
        // the finger's colour on the key itself, not a grey with a coloured letter; an empty key has less of it
        expect.soft(chroma(face), `${theme}: ${key}'s colour, ${look}`).toBeGreaterThan(look === "empty" ? 0.03 : 0.05);
        expect.soft(ratio(face, ink), `${theme}: ${key} on its key, ${look}`).toBeGreaterThanOrEqual(4.5);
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

test("Learn's board shows how far every open letter is mastered, and the letter in work always has its number on a chip", async ({
  page,
}) => {
  await demoLearn(page);
  const s: LearnStats = await page.request.get("/api/learn/stats").then((r) => r.json());
  const open = s.letters.filter((l) => l.open);
  const typed = open.filter((l) => l.count > 0);
  const board = page.getByRole("region", { name: "Keyboard" });
  // a number on every open letter typed, none on the others
  await expect(board.locator("[data-key] .num")).toHaveCount(typed.length);
  for (const l of typed.slice(0, 3))
    await expect(board.locator(`[data-key="${l.char}"] .num`)).toHaveText(`${Math.floor(l.level)}%`);
  // one letter in work: the one the rounds lean on, short of the mark and not full
  const work = board.locator(".cap.work");
  await expect(work).toHaveCount(1);
  const letter = open.find((l) => l.char === s.focus);
  await expect(work).toHaveAttribute("data-key", s.focus);
  expect(letter?.level, `${s.focus} is short of the mark`).toBeLessThan(s.mastery);
  const fill = Number(await work.getAttribute("data-fill"));
  expect(fill).toBeGreaterThan(0);
  expect(fill).toBeLessThan(1);
  // its number stands on it with no pointer near, on a dark chip; the others' come with the pointer, and on none
  await page.mouse.move(1, 1);
  await expect(work.locator(".num")).toHaveCSS("opacity", "1");
  await expect(work.locator(".num")).toHaveCSS("background-color", "rgb(20, 20, 22)");
  const other = board.locator(`[data-key="${typed.find((l) => l.char !== s.focus)?.char}"] .num`);
  await expect(other).toHaveCSS("opacity", "0");
  await board.locator('[data-key="s"]').hover();
  await expect(other).toHaveCSS("opacity", "1");
  await expect(other).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  await expect(page.locator("#tip")).toContainText(/\d+% accuracy/);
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
  // open and empty, as Learn shows them a moment later: a full key is one that is mastered
  await expect(page.locator("[data-key][data-lit]")).toHaveCount(6);
  await expect(page.locator('[data-key][data-lit][data-fill="0.00"]')).toHaveCount(6);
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

for (const size of [
  { width: 1366, height: 768 },
  { width: 1320, height: 660 },
  { width: 768, height: 1024 },
  { width: 683, height: 384 }, // a laptop at 200 % zoom
  { width: 390, height: 844 },
  { width: 320, height: 640 },
]) {
  test(`the text and the board stand in the same places on every screen, ${size.width}×${size.height}`, async ({
    page,
  }) => {
    await page.setViewportSize(size);
    await answered(page);
    await page.goto("/");
    const demo = execFileSync("go", ["-C", "..", "run", "./tools/demo"], { encoding: "utf8" });
    expect((await page.request.post("/api/import", { data: demo })).ok()).toBe(true);
    await page.reload();
    const board = page.locator(".board");
    const top = async (q: string) => {
      await expect.poll(() => running(page)).toBe(0);
      // on the page, not in the window: a short window scrolls to the text
      return page.locator(q).evaluate((el) => Math.round(el.getBoundingClientRect().top + scrollY));
    };
    await expect(page.getByRole("heading", { name: "Index fingers on F and J" })).toBeVisible();
    const place = await top(".board");
    await page.keyboard.press("Alt+2");
    await expect(page.getByRole("button", { name: "Learn", exact: true })).toHaveAttribute("aria-current", "page");
    await expect(page.getByRole("region", { name: "Text to type" })).toHaveAttribute("aria-busy", "false");
    const text = await top("[data-text]");
    expect(await top(".board"), "Learn").toBe(place);
    await page.keyboard.press("Alt+3");
    await expect(page.getByRole("spinbutton", { name: /^Speed goal/ })).toBeVisible();
    await expect(page.getByRole("region", { name: "Text to type" })).toHaveAttribute("aria-busy", "false");
    expect(await top(".board"), "Practice").toBe(place);
    expect(await top("[data-text]"), "Practice's text").toBe(text);
    await page.keyboard.press("Backquote");
    await expect(page.getByRole("region", { name: "Practice Stats" })).toBeVisible();
    expect(await top(".board"), "the stats").toBe(place);
    await page.keyboard.press("Escape");
    await expect(page.getByRole("region", { name: "Practice Stats" })).toBeHidden();
    await page.getByRole("button", { name: "How it works" }).click();
    await expect(page.getByRole("button", { name: "How it works" })).toHaveAttribute("aria-pressed", "true");
    expect(await top(".board"), "the guide").toBe(place);
    await page.keyboard.press("Escape");
    // the keyboard hidden: its place stays empty, and the text does not move into it
    await expect(page.getByRole("button", { name: "How it works" })).toHaveAttribute("aria-pressed", "false");
    await page.keyboard.press("Alt+k");
    await expect(board).toBeHidden();
    expect(await top("[data-text]"), "with the keyboard hidden").toBe(text);
  });
}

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
  // Tab is the key for a new round, pressed out of habit too: it goes to the card's button, not to the next control, and a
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
  // no block of the card is too small for its words: they would spill over what stands under it. Polled: the
  // card may still be coming in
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
  await page.route("**/api/learn/stats?*", async (route) => {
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

test("Learn's stats give a letter's accuracy once, on its key: every number is there with nothing pointed at", async ({
  page,
}) => {
  await demoLearn(page);
  await page.keyboard.press("Backquote");
  await expect(page.getByRole("region", { name: "Learn Stats" })).toBeVisible();
  const s: LearnStats = await page.request.get("/api/learn/stats").then((r) => r.json());
  await page.mouse.move(1, 1);
  for (const l of s.letters.filter((x) => x.open && x.count > 0)) {
    const num = page.locator(`[data-key="${l.char}"] .num`);
    await expect(num).toHaveText(`${Math.floor(l.level)}%`);
    await expect(num).toHaveCSS("opacity", "1");
  }
  // how many letters are open is on the space bar, and not said above as well
  await expect(page.locator('[data-key=" "]')).toContainText(`${s.unlocked} of ${s.letters.length} open`);
  await expect(page.locator("[data-numbers]")).not.toContainText("26 open");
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
  // the hints are not buttons; the page's own buttons stand in the header, and the stats' tip names their key
  await expect(footer.getByRole("button")).toHaveCount(0);
  await page.getByRole("banner").getByRole("button", { name: "Stats", exact: true }).hover();
  await expect(page.locator("#tip kbd")).toHaveText("~");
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

test("while you type the header, the footer and the signs of the site's keys step back", async ({ page }) => {
  await toLearn(page);
  // what the eye gets of an element: its own opacity times all its parents'
  const seen = (place: Locator) =>
    place.first().evaluate((el) => {
      let o = 1;
      for (let at: Element | null = el; at; at = at.parentElement) o *= Number(getComputedStyle(at).opacity);
      return o;
    });
  await page.mouse.move(1, 1); // out of the way: the mouse brings the page back
  for (const c of (await untyped(page)).slice(0, 5)) {
    await page.keyboard.press(c === " " ? "Space" : c);
    await page.waitForTimeout(DELAY);
  }
  await expect.poll(() => seen(page.getByRole("banner").getByText("Stats"))).toBe(0);
  await expect.poll(() => seen(page.getByRole("contentinfo").getByText("new round"))).toBe(0);
  await expect.poll(() => seen(page.locator(".board").getByRole("button").locator("svg"))).toBe(0);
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

test("Practice: a word level is picked, and a mistake past the number allowed ends the round", async ({ page }) => {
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
  const allowed = page.getByRole("group", { name: "Mistakes" });
  const allow = (n: string) => allowed.getByRole("button", { name: n, exact: true }).click();
  const result = page.getByRole("region", { name: "Result" });

  await spinTo(page, /^Words/, "top 500");
  await onPage();
  // no limit until one is picked: the sign has a name for a screen reader
  await expect(allowed.getByRole("button", { pressed: true })).toHaveText("∞");
  await expect(allowed.getByRole("button", { pressed: true })).toHaveAccessibleName("No limit");
  await allow("2");
  await expect(allowed.getByRole("button", { pressed: true })).toHaveText("2");
  // what the number means is in the page's own tip
  await page.mouse.move(0, 0);
  await allowed.getByRole("button", { name: "2", exact: true }).hover();
  await expect(page.getByRole("tooltip")).toHaveText(/3/);
  await page.mouse.move(0, 0);
  await onPage();
  // under the limit the round goes on
  await miss();
  await miss();
  await expect(result).toHaveCount(0);
  // none allowed: the first mistake ends the round, the page says so, and the round is saved as ended by its limit.
  // The settings are there only until a round's first key: Tab starts the round again, and they are back
  await page.keyboard.press("Tab");
  await allow("0");
  await onPage();
  await miss();
  // the setting that ended it is in red, and its tip says so
  await expect(page.locator("[data-last-round]")).toBeVisible();
  await expect(allowed.getByRole("button", { name: "0", exact: true })).toHaveClass(/text-bad/);
  await allowed.getByRole("button", { name: "0", exact: true }).hover();
  await expect(page.getByRole("tooltip")).toContainText("mistake limit");
  await expect
    .poll(async () => (await page.request.get("/api/export").then((r) => r.json())).rounds.at(-1))
    .toMatchObject({ difficulty: "master", struck: true, level: 2 });
});

test("Practice: a sprint ends when its time is up, and its speed is over all of that time", async ({ page }) => {
  test.slow(); // a whole round at a human pace, beside the other tests
  await answered(page); // not the first visit: its question is answered
  await page.goto("/");
  await page.getByRole("button", { name: "Practice" }).click();
  await page.getByRole("group", { name: "Round" }).getByRole("button", { name: "15 s" }).click();
  await expect.poll(() => counter(page)).toMatch(/^15\b/);
  // half of it is typed, then nothing: up to the last key alone it would be twice the speed
  let typed = 0;
  while (Number.parseInt(await counter(page), 10) > 7) {
    await page.keyboard.press((await untyped(page))[0] ?? "a");
    typed++;
    await page.waitForTimeout(250);
  }
  await expect(page.locator("[data-last-round]")).toBeVisible({ timeout: 10_000 });
  await expect(page.locator("[data-last-round]")).toHaveText(`${Math.round((typed / 5) * 4)}wpm100%`);
});

test("Practice: a round's length is one choice, 30 words or a time, kept, and the round runs that long", async ({
  page,
}) => {
  await toPractice(page);
  const length = page.getByRole("group", { name: "Round" });
  await expect(length.getByRole("button")).toHaveText(["30 words", "15 s", "30 s", "60 s"]);
  await expect(length.getByRole("button", { pressed: true })).toHaveText("30 words");
  await length.getByRole("button", { name: "30 s" }).click();
  await expect.poll(() => counter(page)).toMatch(/^30 s/);
  await expect(length.getByRole("button", { pressed: true })).toHaveText("30 s");
  await expect(page.getByRole("region", { name: "Text to type" })).toHaveAttribute("aria-busy", "false");
  // the first letter starts the clock at the time picked
  await page.keyboard.press((await untyped(page))[0] ?? "a");
  await expect.poll(() => counter(page)).toMatch(/^(30|29) s$/);
  await page.reload();
  await expect(length.getByRole("button", { pressed: true })).toHaveText("30 s");
});

test("Practice: a sprint's seconds are written in the page's language", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("tt.lang", JSON.stringify("ru")));
  await answered(page); // not the first visit: its question is answered
  await page.goto("/");
  await page.getByRole("button", { name: "Отработка" }).click();
  await page.getByRole("button", { name: "15 с" }).click();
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

test("a still moment is not announced, only that the typist is away is, and typing goes on", async ({ page }) => {
  test.slow(); // the message comes after 8 s of nothing
  await answered(page); // not the first visit: its question is answered
  await page.goto("/");
  await page.getByRole("button", { name: "Practice" }).click();
  await expect(page.getByRole("region", { name: "Text to type" })).toHaveAttribute("aria-busy", "false");
  for (let i = 0; i < 3; i++) await page.keyboard.press((await untyped(page))[0] ?? "a");
  const said = page.getByRole("region", { name: "Text to type" }).locator("[aria-live=polite]").last();
  await page.waitForTimeout(3000); // the clock has stopped by now
  await expect(said).toHaveText("");
  await expect(said).toHaveText("Still there? Your round is safe — just keep typing.", { timeout: 11000 });
  await page.keyboard.press((await untyped(page))[0] ?? "a");
  await expect(said).toHaveText("");
});

test("a sprint's clock runs through a still moment: it is a race against the time", async ({ page }) => {
  await answered(page); // not the first visit: its question is answered
  await page.goto("/");
  await page.getByRole("button", { name: "Practice" }).click();
  await page.getByRole("group", { name: "Round" }).getByRole("button", { name: "15 s" }).click();
  await expect.poll(() => counter(page)).toMatch(/^15\b/);
  for (let i = 0; i < 3; i++) await page.keyboard.press((await untyped(page))[0] ?? "a");
  await page.waitForTimeout(3500);
  expect(Number.parseInt(await counter(page), 10)).toBeLessThanOrEqual(12);
});

test("a sprint left for another window goes on from where it stood, not ended by the time away", async ({ page }) => {
  test.slow(); // longer away than the sprint
  await answered(page); // not the first visit: its question is answered
  await page.goto("/");
  await page.getByRole("button", { name: "Practice" }).click();
  await page.getByRole("group", { name: "Round" }).getByRole("button", { name: "15 s" }).click();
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

test("the wheel steps every setting: the length of the round and Practice's goal", async ({ page }) => {
  await answered(page); // not the first visit: its question is answered
  await page.goto("/");
  await page.getByRole("button", { name: "Practice" }).click();
  const length = page.getByRole("group", { name: "Round" });
  await expect(length.getByRole("button", { pressed: true })).toHaveText("30 words");
  await length.hover();
  await page.mouse.wheel(0, -100);
  await expect(length.getByRole("button", { pressed: true })).toHaveText("15 s");
  // the goal is a picker, as every other number on the page
  const goal = page.getByRole("spinbutton", { name: /^Speed goal/ });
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
  await expect(page.locator("[data-toasts] > *")).toHaveCount(0); // the stats key, not a letter of another layout
  // the footer names what the keys do here: esc goes back
  const keys = page.getByRole("contentinfo").locator("[data-keys]");
  await expect(keys).toContainText("Back");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("region", { name: "Learn Stats" })).toBeHidden();
});

test("the stats' foot exports, imports and starts over; Learn started over is counted in its stats", async ({
  page,
}) => {
  await toLearn(page);
  await typeRound(page);
  await page.keyboard.press("Backquote");
  await expect(page.locator("[data-numbers]")).toBeVisible();
  const data = page.getByRole("group", { name: "Progress" });
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    data.getByRole("button", { name: "Export" }).click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/^typetrain-.*\.json$/);
  // import from the keyboard; listen first, as the browser gives a file dialog to a listener only once it is set up
  const chooser = page.waitForEvent("filechooser");
  await data.getByRole("button", { name: "Import" }).focus();
  await expect(data.getByRole("button", { name: "Import" })).toBeFocused();
  await page.keyboard.press("Enter");
  await chooser;
  // starting over: its panel says what each way erases, and a click on one is the yes
  await expect(data.getByRole("button", { name: "Restart Learn" })).toHaveCount(0);
  await data.getByRole("button", { name: "Start over" }).click();
  const panel = page.getByRole("dialog", { name: "Start over" });
  await expect(panel.getByText("can't undo").first()).toBeVisible();
  await panel.getByRole("button", { name: "Restart Learn" }).click();
  await expect(panel).toHaveCount(0);
  const stats = await page.request.get("/api/learn/stats").then((r) => r.json());
  expect(stats.history.count).toBe(0);
  // the restart is counted, and the space bar, which counts the letters, says so when it is pointed at
  await page.locator('[data-key=" "]').hover();
  await expect(page.getByRole("region", { name: "Learn Stats" }).getByText("restarted 1 time")).toBeVisible();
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
  await page.keyboard.press("Backquote");
  await page.getByRole("button", { name: "Start over" }).click();
  await page.getByRole("dialog", { name: "Start over" }).getByRole("button", { name: "Restart Learn" }).click();
  await expect(page.getByRole("dialog", { name: "Start over" })).toHaveCount(0);
  await page.keyboard.press("Escape");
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
  // another app's JSON is no backup, not even with a "progress" of its own: said at once, nothing asked or replaced
  const other = Buffer.from('{"name":"my-app","progress":{"done":12,"of":40}}');
  const foreign = { name: "package.json", mimeType: "application/json", buffer: other };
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
  await expect(dialog.getByText(`${mine} rounds`, { exact: false })).toBeVisible();
  await dialog.getByRole("button", { name: "Import" }).first().click(); // the question's own, before the footer's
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

test("the import's question has the focus and the keys, Escape is a no, and what fails is named for what it is", async ({
  page,
}) => {
  await answered(page); // not the first visit: its question is answered
  await page.goto("/");
  const demo = execFileSync("go", ["-C", "..", "run", "./tools/demo"], { encoding: "utf8" });
  expect((await page.request.post("/api/import", { data: demo })).ok()).toBe(true);
  await page.reload();
  await page.getByRole("button", { name: "Learn", exact: true }).click();
  await page.keyboard.press("Backquote");
  const data = page.getByRole("group", { name: "Progress" });
  const pick = () =>
    data
      .locator("input[type=file]")
      .setInputFiles({ name: "backup.json", mimeType: "application/json", buffer: Buffer.from(demo) });
  const question = page.getByRole("alertdialog", { name: "Import" });
  await pick();
  await expect(question).toHaveAccessibleDescription(/This will replace your \d+ rounds/);
  await expect(question.getByRole("button", { name: "Cancel" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(question.getByRole("button", { name: "Import" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(question).toHaveCount(0);
  await expect(data.getByRole("button", { name: "Import" })).toBeFocused(); // the stats are still open

  // the server fails: the file is not blamed
  const wrong = page.getByText("Wrong file format");
  await page.route("**/api/import", (route) => route.fulfill({ status: 500, json: { error: "internal error" } }));
  await pick();
  await question.getByRole("button", { name: "Import" }).click();
  await expect(page.getByText("The server is daydreaming")).toBeVisible();
  await expect(wrong).toHaveCount(0);
  await page.unroute("**/api/import");

  // the file is in and only the stats after it do not come: it is loaded
  await page.route("**/api/*/stats", (route) => route.abort());
  await pick();
  await question.getByRole("button", { name: "Import" }).click();
  await expect(page.getByText(/Loaded \d+ rounds\./)).toBeVisible();
  await expect(wrong).toHaveCount(0);
});

test("a slow start says that the page is loading, in the place of the key hints", async ({ page }) => {
  await answered(page); // not the first visit: its question is answered
  let answer = () => {};
  const held = new Promise<void>((resolve) => (answer = resolve));
  await page.route("**/api/**", async (route) => {
    await held;
    await route.continue();
  });
  await page.goto("/");
  await expect(page.getByText("Loading…")).toBeVisible();
  await expect(page.locator("[data-keys] .kbd")).toHaveCount(0);
  answer();
  await expect(page.locator("[data-keys] .kbd").first()).toBeVisible();
  await expect(page.getByText("Loading…")).toHaveCount(0);
});

test("the stats count over every round, not over the last ones on the chart", async ({ page }) => {
  await answered(page); // not the first visit: its question is answered
  await page.goto("/");
  const keys = [..."the"].map((char) => ({ char, errors: 0, ms: 200 }));
  const round = (wpm: number, at: number) => ({
    ...{ mode: "practice", level: 1, length: "words-30", wpm, accuracy: 97, chars: 3, keys },
    finishedAt: new Date(at).toISOString(),
  });
  const now = Date.now();
  const rounds = [round(90, now - 9 * 86_400_000), ...Array.from({ length: 60 }, (_, n) => round(40 + (n % 10), now))];
  expect((await page.request.post("/api/import", { data: { progress: {}, rounds } })).ok()).toBe(true);
  await page.reload();
  await page.getByRole("button", { name: "Practice", exact: true }).click();
  await page.keyboard.press("Backquote");
  const stats = page.getByRole("region", { name: "Practice Stats" });
  await expect(stats).toContainText("61 rounds 60 today");
  await expect(stats).toContainText("personal best 90");
  // that round is not one of the fifty on the chart: no round there has the ring, and the name of it none either
  const ring = stats.locator(".rounded-full.border-accent-text, .dot.border-accent-text");
  await expect(ring).toHaveCount(0);

  // a round as fast as the record is the newest one: it has the ring, and the name of the ring says so
  const tie = [...rounds, round(90, now)];
  expect((await page.request.post("/api/import", { data: { progress: {}, rounds: tie } })).ok()).toBe(true);
  await page.reload();
  await page.keyboard.press("Backquote");
  await expect(stats).toContainText("62 rounds 61 today");
  await expect(ring).toHaveCount(2);
});

test("a tab that comes back to the front shows the rounds another one saved", async ({ page }) => {
  await answered(page); // not the first visit: its question is answered
  await page.goto("/");
  await page.getByRole("button", { name: "Learn", exact: true }).click();
  await expect(page.getByRole("region", { name: "Text to type" })).toHaveAttribute("aria-busy", "false");
  await page.keyboard.press("Backquote");
  await expect(page.getByText("Finish a round and the numbers show up")).toBeVisible();
  const demo = execFileSync("go", ["-C", "..", "run", "./tools/demo"], { encoding: "utf8" });
  expect((await page.request.post("/api/import", { data: demo })).ok()).toBe(true);
  // a headless page is always in front: only the event of coming back to it
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await expect(page.getByText("Finish a round and the numbers show up")).toHaveCount(0);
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
  await expect(page.getByText("Finish a round and the numbers show up.")).toBeVisible();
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
  // the round, shorter than its 30 words, is saved
  const saved = async () => (await page.request.get("/api/learn/stats").then((r) => r.json())).history.count;
  await expect.poll(saved).toBe(1);
  // its numbers are shown; its text is gone, as it takes no more letters and the next round cannot come
  await expect(page.locator("[data-last-round]")).toBeVisible();
  await expect(page.locator("[data-text] > span[data-m]")).toHaveCount(0);
});

test("Practice's result shows the pairs the next round brings more of on their keys, as the server names them", async ({
  page,
}) => {
  test.slow(); // a whole round at a human pace, beside the other tests
  await page.route("**/api/practice/results", async (route) => {
    const response = await route.fetch();
    const body: PracticeResult = await response.json();
    body.next = ["th", "er"];
    await route.fulfill({ response, json: body });
  });
  await toPractice(page);
  await typeRound(page);
  await expect(page.locator("[data-last-round]")).toBeVisible();
  await page.keyboard.press("Enter");
  await page.mouse.move(1, 1);
  // each on the key it ends on, with nothing pointed at, and the row above says what the mark means
  await expect(page.locator('[data-key="h"] ~ .pair')).toContainText("th");
  await expect(page.locator('[data-key="r"] ~ .pair')).toContainText("er");
  await expect(page.locator("[data-key] ~ .pair")).toHaveCount(2);
  await expect(page.getByRole("region", { name: "Result" }).getByText("more next round")).toBeVisible();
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

test.describe("on a phone on its side, or a tablet", () => {
  test.use({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true });
  const NEEDS = "typeTrain doesn't leave the station without real keys.";

  test("the phone's page stays, and the tablet, which has room for a round, says it when the text is tapped", async ({
    page,
  }) => {
    await page.addInitScript(() => {
      for (const [k, v] of Object.entries({ screen: "learn", checkedIn: true }))
        localStorage.setItem(`tt.${k}`, JSON.stringify(v));
    });
    await page.goto("/");
    const text = page.getByRole("region", { name: "Text to type" });
    await expect(page.getByText(NEEDS, { exact: false })).toBeVisible();
    await expect(text).toHaveCount(0);
    await page.setViewportSize({ width: 1180, height: 820 });
    await expect(text).toHaveAttribute("aria-busy", "false");
    await expect(page.getByText(NEEDS, { exact: false })).toHaveCount(0);
    await page.locator("[data-text]").tap();
    await expect(page.getByText(NEEDS, { exact: false })).toBeVisible();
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
  await expect(page.getByRole("spinbutton", { name: /^Speed goal/ })).toBeVisible();
  await page.keyboard.press("Alt+2");
  await expect(page.getByText("Still there? Your round is safe — just keep typing.", { exact: true })).toBeVisible();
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
  // it stays for the slow reader until a key or a click
  await page.waitForTimeout(5500);
  await expect(said).toBeVisible();
  // the server back for a moment: the question answered, the stats and their foot open, then gone again
  await page.unroute("**/api/**");
  await page.keyboard.press("2");
  await expect(said).toHaveCount(0);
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
  await page.waitForTimeout(5500);
  await page.keyboard.press("Shift");
  await expect(said).toHaveCount(0);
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

test("the first visit's question marks no mode open in the header: none is chosen yet", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: QUESTION })).toBeVisible();
  const modes = page.getByRole("navigation", { name: "Modes" });
  await expect(modes.locator("[aria-current]")).toHaveCount(0);
  await expect(modes.locator("button.chosen")).toHaveCount(0);
});

/** demoLearn opens Learn on the demo's rounds: letters typed, one of them in work. */
async function demoLearn(page: Page) {
  await answered(page); // not the first visit: its question is answered
  await page.goto("/");
  const demo = execFileSync("go", ["-C", "..", "run", "./tools/demo"], { encoding: "utf8" });
  expect((await page.request.post("/api/import", { data: demo })).ok()).toBe(true);
  await page.reload();
  await page.getByRole("button", { name: "Learn", exact: true }).click();
  await expect(page.getByRole("region", { name: "Text to type" })).toHaveAttribute("aria-busy", "false");
}

test("on Learn's board an open letter rises under the mouse, and a locked one does not", async ({ page }) => {
  await demoLearn(page);
  const face = (key: string) =>
    page.locator(`[data-key="${key}"] > .face`).evaluate((el) => getComputedStyle(el).translate);
  await expect(page.locator('[data-key="e"]')).toHaveRole("button");
  const rest = await face("e");
  await page.locator('[data-key="e"]').hover();
  await expect.poll(() => face("e")).not.toBe(rest);
  const locked = await face("q");
  await page.locator('[data-key="q"]').hover();
  await page.waitForTimeout(300);
  expect(await face("q")).toBe(locked);
});

test("the ring of the key to press stands out from the board on the dark page and on the light one", async ({
  page,
}) => {
  await demoLearn(page);
  const ring = page.locator("[data-key].now");
  await expect(ring).toHaveCount(1);
  const contrast = () =>
    ring.evaluate((el) => {
      const light = (color: string) => {
        const context = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
        if (!context) return Number.NaN;
        context.fillStyle = color;
        context.fillRect(0, 0, 1, 1);
        const [r = 0, g = 0, b = 0] = [...context.getImageData(0, 0, 1, 1).data].map((v) =>
          v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4,
        );
        return 0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05;
      };
      const mark = light(getComputedStyle(el, "::before").borderTopColor);
      const tray = light(getComputedStyle(el.closest(".board") as Element).backgroundColor);
      return Math.max(mark, tray) / Math.min(mark, tray);
    });
  expect(await contrast(), "dark").toBeGreaterThanOrEqual(3);
  await page.getByRole("button", { name: "Switch theme" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await expect.poll(contrast, "light").toBeGreaterThanOrEqual(3);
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
  // nothing that moves as the card comes contains the board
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

test("the keyboard's button is off where the board is needed, and its place stays, so no button moves", async ({
  page,
}) => {
  const button = page.getByRole("banner").getByRole("button", { name: "Keyboard" });
  await page.goto("/");
  await expect(page.getByRole("heading", { name: QUESTION })).toBeVisible();
  await expect(button).toHaveCount(0);
  await page.keyboard.press("3");
  await expect(page.getByRole("region", { name: "Text to type" })).toHaveAttribute("aria-busy", "false");
  await expect(button).toBeEnabled();
  await page.keyboard.press("Backquote");
  await expect(page.getByRole("region", { name: /Stats/ })).toBeVisible();
  await expect(button).toBeDisabled();
});

test("Learn's board marks one letter in work, and with a dashed edge the one that opens next, in a round and in the stats", async ({
  page,
}) => {
  await demoLearn(page);
  const s: LearnStats = await page.request.get("/api/learn/stats").then((r) => r.json());
  const keys = (cls: string) =>
    page.locator(`[data-key].${cls}`).evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.key));
  for (const screen of ["round", "stats"]) {
    if (screen === "stats") {
      await page.keyboard.press("Backquote");
      await expect(page.getByRole("region", { name: "Learn Stats" })).toBeVisible();
    }
    // the board follows the screen within half a second
    await expect.poll(() => keys("work"), screen).toEqual([s.focus]);
    await expect.poll(() => keys("ahead"), screen).toEqual([s.letters[s.unlocked]?.char]);
  }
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
  // as quiet as the export beside it
  const color = (name: string) => data.getByRole("button", { name }).evaluate((el) => getComputedStyle(el).color);
  expect(await color("Start over")).toBe(await color("Export"));
});

test("a sprint's length keeps its size when the countdown starts", async ({ page }) => {
  await answered(page);
  await page.goto("/");
  await page.getByRole("button", { name: "Practice" }).click();
  await page.getByRole("group", { name: "Round" }).getByRole("button", { name: "15 s" }).click();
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
  const chart = result.locator("[data-plot]");
  const box = await chart.boundingBox();
  if (!box) throw new Error("no chart");
  // a third of the way in and low down: on no mark
  await page.mouse.move(box.x + box.width / 3, box.y + box.height - 2);
  await expect(result.locator("[data-point]")).toBeVisible();
  // at the right end the name keeps inside the chart
  await expect
    .poll(async () => {
      const now = await chart.boundingBox();
      if (!now) return "no chart";
      await page.mouse.move(now.x + now.width - 1, now.y + now.height - 2);
      const tip = await result
        .locator("[data-point]")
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
    await look(page.getByRole("group", { name: "Round" }).getByRole("button", { name: "15 s" })),
    await look(page.getByRole("banner").getByRole("button", { name: "Keyboard" })),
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

/** fades is whether something fades in the page now: by the animation of a new screen or the transition of a covered one. */
const fades = (el: Element) =>
  el
    .getAnimations({ subtree: true })
    .some((a) => (a as CSSAnimation).animationName === "fade" || (a as CSSTransition).transitionProperty === "opacity");

test("the stats fade in over the mode, and the mode fades back in when they close", async ({ page }) => {
  await toLearn(page);
  // heard, not looked up after the key: a busy machine finds the stats once the fade is over
  const faded = page.evaluate(
    () =>
      new Promise((done) =>
        addEventListener("animationstart", (e) => {
          const stats =
            e.target instanceof Element && e.target.querySelector(":scope > section[aria-label='Learn stats' i]");
          if (stats && e.animationName === "fade") done(true);
        }),
      ),
  );
  await page.keyboard.press("Backquote");
  expect(await faded).toBe(true);
  await page.waitForTimeout(600); // a screen stays half a second at least, and until then Escape waits
  await page.keyboard.press("Escape");
  const text = page.getByRole("region", { name: "Text to type" });
  expect(await text.locator("xpath=ancestor::main").evaluate(fades)).toBe(true);
  await expect(text).toBeVisible();
});

test("a round's result closes as the stats do: the round under it fades back in", async ({ page }) => {
  test.slow(); // a whole round at a human pace, beside the other tests
  await toPractice(page);
  await typeRound(page);
  await expect(page.locator("[data-last-round]")).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("region", { name: "Result" })).toBeVisible();
  await page.waitForTimeout(550); // it opens and closes twice a second at most
  await page.keyboard.press("Escape");
  expect(await page.locator("main").evaluate(fades)).toBe(true);
  await expect(page.locator("[data-text-block]")).toBeVisible();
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
  await expect.poll(transitions).toEqual([]); // the board has filled its keys, and the tip has come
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

test("the hand button pressed again and again changes the board twice a second at most", async ({ page }) => {
  await toLearn(page);
  const help = page.getByRole("button", { name: "Which finger types which key" });
  await expect(help).toBeVisible();
  await page.evaluate(() => {
    const at: number[] = [];
    Object.assign(window, { at });
    new MutationObserver(() => at.push(performance.now())).observe(
      document.querySelector('[data-key="z"]') as Element,
      {
        attributeFilter: ["data-fill"],
      },
    );
  });
  await help.focus();
  for (let i = 0; i < 25; i++) {
    await page.keyboard.press("Enter");
    await page.waitForTimeout(60);
  }
  const at = await page.evaluate(() => (window as unknown as { at: number[] }).at);
  expect(at.length).toBeGreaterThan(1);
  for (const [i, t] of at.slice(1).entries()) expect(t - (at[i] ?? 0)).toBeGreaterThan(450);
});

test("the hand on the board colours every key by its finger and names the fingers over their keys, until it is pressed again", async ({
  page,
}) => {
  await toLearn(page);
  const help = page.getByRole("button", { name: "Which finger types which key" });
  const board = page.getByRole("region", { name: "Keyboard" });
  const keys = board.locator("[data-key]");
  const lit = board.locator("[data-lit]");
  const names = board.locator(".name");
  // at rest only Learn's open letters are lit, once the board has changed to Learn's
  const s: LearnStats = await page.request.get("/api/learn/stats").then((r) => r.json());
  await expect(lit).toHaveCount(s.unlocked);
  await expect(names).toHaveCount(0);
  // from the keyboard as by a click
  await help.focus();
  await page.keyboard.press("Enter");
  await expect(help).toHaveAttribute("aria-pressed", "true");
  // every key that types a character, whole in its finger's colour; the space bar is the thumb's, and says so
  await expect(lit).toHaveCount((await keys.count()) - 1);
  for (const fill of await lit.evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.fill)))
    expect(fill).toBe("1.00");
  const layout: { fingers: Record<string, { color: string }>; rows: { char: string; finger: string }[][] } =
    await page.request.get("/api/layout").then((r) => r.json());
  for (const [char, finger] of layout.rows.flat().map((k) => [k.char, k.finger] as const)) {
    const key = board.locator(`[data-key=${JSON.stringify(char)}]`);
    if (char === " " || !(await key.count())) continue; // the board leaves out the keys the trainer never asks for
    expect(await key.evaluate((e) => e.style.getPropertyValue("--c")), char).toBe(layout.fingers[finger]?.color);
  }
  await expect(board.locator('[data-key=" "]')).toContainText(/thumb/i);
  // the eight fingers by name, over the keys: never on them or on the text
  await expect(names).toHaveCount(8);
  const q = await board.locator('[data-key="q"]').boundingBox();
  const text = await page.locator("[data-text]").locator("..").boundingBox();
  for (const n of await names.all()) {
    const box = await n.boundingBox();
    expect(box && q && box.y + box.height <= q.y).toBe(true);
    expect(box && text && box.y >= text.y + text.height).toBe(true);
  }
  await page.keyboard.press("Enter");
  await expect(names).toHaveCount(0);
  await expect(lit).toHaveCount(s.unlocked);
});

test("how the site teaches opens from the first visit's question and from its key, says Learn's mark, and goes back", async ({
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
  // in a zoomed window too, where its button stands in the header: the lowest keys are behind it there
  await page.setViewportSize({ width: 800, height: 600 });
  await page.getByRole("banner").getByRole("button", { name: "How it works" }).click();
  await expect(guide).toBeVisible();
  await guide.getByRole("button", { name: "Back" }).click();
  await expect(guide).toHaveCount(0);
  await page.setViewportSize({ width: 1366, height: 820 });
  // from a mode's screen, by its key on the board, in the text's place; the key again brings the text back
  await page.keyboard.press("2");
  const text = page.getByRole("region", { name: "Text to type" });
  await expect(text).toHaveAttribute("aria-busy", "false");
  const button = page.locator(".board").getByRole("button", { name: "How it works" });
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

test("Learn's board says in words what its letter in work is for, on its key, and counts the open letters on the space bar", async ({
  page,
}) => {
  await toLearn(page);
  const stats: LearnStats = await page.request.get("/api/learn/stats").then((r) => r.json());
  await expect(page.locator('[data-key=" "]')).toHaveAccessibleName(
    new RegExp(`${stats.unlocked} of ${stats.letters.length} open`),
  );
  // the newest letter opens the next at the mark; any other takes the rounds until it reaches it; one not typed yet is new
  const work = page.locator("[data-key].work");
  await expect(work).toHaveCount(1);
  const l = ((await work.getAttribute("data-key")) ?? "").toUpperCase();
  const next = stats.letters[stats.unlocked]?.char.toUpperCase() ?? "";
  await work.hover();
  await expect(page.locator("#tip")).toHaveText(
    new RegExp(
      `^${l}( is new\\. Bring it to ${stats.mastery}%( and ${next} opens)?|: \\d+% accuracy\\. (At ${stats.mastery}% ${next} opens|Rounds lean on it until it reaches ${stats.mastery}%))\\.`,
    ),
  );
});

test("the panel of start over goes with Esc, a click elsewhere or a key typed, and erases nothing then", async ({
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
  await page.keyboard.press("Backquote");
  const stats = page.getByRole("region", { name: "Learn Stats" });
  await expect(stats).toBeVisible();
  const button = page.getByRole("button", { name: "Start over" });
  const panel = page.getByRole("dialog", { name: "Start over" });
  await button.click();
  await expect(panel).toBeVisible();
  // the first Esc is the panel's, not the stats' it stands over
  await page.keyboard.press("Escape");
  await expect(panel).toHaveCount(0);
  await expect(stats).toBeVisible();
  await button.click();
  await page.locator("[data-numbers]").click();
  await expect(panel).toHaveCount(0);
  await button.click();
  await expect(panel).toBeVisible();
  await page.keyboard.press("e");
  await expect(panel).toHaveCount(0);
  expect((await page.request.get("/api/export").then((r) => r.json())).rounds.length).toBe(before);
});

/** aimAt puts the pointer on a key and waits until its letter is explained above the board. */
async function aimAt(page: Page, key: string) {
  await page.locator(`[data-key="${key}"]`).hover();
  await expect(page.locator(`[data-letter="${key}"]`)).toBeVisible();
}

test("pointing at a key in the stats explains its letter above the board and on the keys it goes with, and moves nothing", async ({
  page,
}) => {
  await demoLearn(page);
  await page.keyboard.press("Backquote");
  const stats = page.getByRole("region", { name: "Learn Stats" });
  await expect(stats).toBeVisible();
  const s: LearnStats = await page.request.get("/api/learn/stats").then((r) => r.json());
  const want = s.confusions[0]?.want ?? "";
  const slips = s.confusions.filter((c) => c.want === want);
  const letter = s.letters.find((l) => l.char === want);
  const places = () =>
    page.evaluate(() =>
      [...document.querySelectorAll("[data-plot], [data-board], [data-key]:not(.pick), header, footer")].map((e) => {
        const b = e.getBoundingClientRect();
        return [b.x, b.y, b.width, b.height].map(Math.round).join(" ");
      }),
    );
  await page.waitForTimeout(400); // the stats have faded in
  const before = await places();
  await aimAt(page, want);
  const said = page.locator(`[data-letter="${want}"]`);
  await expect(said).toContainText(`${Math.floor(letter?.level ?? 0)}%`);
  await expect(said).toContainText(`${Math.round(letter?.avgMs ?? 0)}`);
  await expect(said).toContainText((letter?.count ?? 0).toLocaleString("en", { useGrouping: "min2" }));
  // the keys hit instead of it carry how often, and stay bright while the rest dims
  for (const c of slips) await expect(page.locator(`[data-key="${c.typed}"] ~ .slips`)).toHaveText(`${c.n}`);
  await expect(page.locator("[data-key] ~ .slips")).toHaveCount(slips.length);
  const bright = await page
    .locator(".at:not(.aside) > [data-key]")
    .evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.key));
  expect(bright.sort()).toEqual([want, ...slips.map((c) => c.typed)].sort());
  await expect(page.locator("#tip:visible")).toHaveCount(0); // one place for it: no tip over the keys beside it
  expect(await places()).toEqual(before);
  // the pointer away, the numbers of the whole come back
  await page.mouse.move(1, 1);
  await expect(page.locator("[data-letter]")).toHaveCount(0);
  await expect(page.locator(".at.aside")).toHaveCount(0);
  expect(await places()).toEqual(before);
});

test("a letter's slow pairs are on their other key while it is pointed at, with their time", async ({ page }) => {
  const pairs = [
    { pair: "th", cost: 480, count: 20 },
    { pair: "ee", cost: 390, count: 20 },
    { pair: "he", cost: 370, count: 20 },
  ];
  await page.route("**/api/practice/stats?*", async (route) => {
    const response = await route.fetch();
    await route.fulfill({ response, json: { ...(await response.json()), pairs } });
  });
  await demoLearn(page);
  await page.getByRole("button", { name: "Practice", exact: true }).click();
  await expect(page.getByRole("region", { name: "Text to type" })).toHaveAttribute("aria-busy", "false");
  await page.keyboard.press("Backquote");
  await expect(page.getByRole("region", { name: "Practice Stats" })).toBeVisible();
  await page.mouse.move(1, 1);
  const chips = () =>
    page
      .locator("[data-key] ~ .pair")
      .evaluateAll((els) =>
        els
          .map((e) => `${e.parentElement?.querySelector<HTMLElement>("[data-key]")?.dataset.key}: ${e.textContent}`)
          .sort(),
      );
  // at rest a pair is on the key it ends on; two pairs on one key are named there without their times
  await expect.poll(chips).toEqual(["e: ee he", "h: th 480"]);
  await aimAt(page, "h");
  await expect.poll(chips).toEqual(["e: he 370", "t: th 480"]);
  await aimAt(page, "e");
  await expect.poll(chips).toEqual(["e: ee 390", "h: he 370"]);
});

test("the keyboard reaches a key's letter as the pointer does: by its focus, or by pressing the letter", async ({
  page,
}) => {
  await demoLearn(page);
  await page.keyboard.press("Backquote");
  const stats = page.getByRole("region", { name: "Learn Stats" });
  await expect(stats).toBeVisible();
  await page.mouse.move(1, 1);
  // a letter pressed is explained; pressed again, it is put away. The text under the stats takes none of them
  await page.keyboard.press("e");
  await expect(page.locator('[data-letter="e"]')).toBeVisible();
  await page.keyboard.press("e");
  await expect(page.locator("[data-letter]")).toHaveCount(0);
  // the focused key, and from it the arrow keys
  const key = page.locator('[data-key][tabindex="0"]');
  await expect(key).toHaveCount(1);
  await page.getByRole("button", { name: "Switch theme" }).focus(); // the control after the letters
  await page.keyboard.press("Shift+Tab");
  await expect(key).toBeFocused();
  const first = (await key.getAttribute("data-key")) ?? "";
  await expect(page.locator(`[data-letter="${first}"]`)).toBeVisible();
  await expect(key).toHaveAccessibleName(/% accuracy.*presses/);
  await page.keyboard.press("ArrowUp");
  await expect(page.locator(`[data-letter="${first}"]`)).toHaveCount(0);
  await expect(page.locator("[data-letter]")).toHaveCount(1);
  await expect(stats).toBeVisible();
});

test("the stats' chart is one tab stop, and the arrow keys go from round to round with the round's number and day", async ({
  page,
}) => {
  await demoLearn(page);
  await page.keyboard.press("Backquote");
  const chart = page.getByRole("region", { name: "Learn Stats" }).getByRole("slider");
  await expect(chart).toBeVisible();
  const point = page.locator("[data-point]");
  await expect(point).toHaveCount(0);
  await page.keyboard.press("Shift+Tab"); // the keyboard is in use, so the focus is shown
  await chart.focus();
  await expect(point).toContainText("%");
  const rounds = await chart.getAttribute("aria-valuemax");
  await expect(chart).toHaveAttribute("aria-valuenow", rounds ?? "");
  await page.keyboard.press("Home");
  await expect(chart).toHaveAttribute("aria-valuenow", "1");
  await page.keyboard.press("ArrowLeft");
  await expect(chart).toHaveAttribute("aria-valuenow", "1");
  await page.keyboard.press("ArrowRight");
  await expect(chart).toHaveAttribute("aria-valuenow", "2");
  await expect(chart).toHaveAttribute("aria-valuetext", /^\d+ %, \w+ \d+/);
  await chart.blur();
  await expect(point).toHaveCount(0);
});

test("a pointer that sweeps over the keys changes nothing until it rests", async ({ page }) => {
  await demoLearn(page);
  await page.keyboard.press("Backquote");
  await expect(page.getByRole("region", { name: "Learn Stats" })).toBeVisible();
  await page.evaluate(() => {
    const w = window as unknown as { changes: number };
    w.changes = 0;
    new MutationObserver((all) => {
      w.changes += all.filter((m) => m.type === "childList").length;
    }).observe(document.querySelector("[aria-label='Learn Stats']") as Element, { subtree: true, childList: true });
  });
  const board = await page.locator("[data-board] .board").boundingBox();
  if (!board) throw new Error("no board");
  await page.mouse.move(board.x + 10, board.y + 40);
  // a step per key: a slow machine takes its time over every step, and with several on one key the pointer would rest there
  await page.mouse.move(board.x + board.width - 10, board.y + 60, { steps: 12 });
  await page.mouse.move(board.x + board.width / 2, 2);
  await page.waitForTimeout(700);
  expect(await page.evaluate(() => (window as unknown as { changes: number }).changes)).toBe(0);
});

test("a click on a letter in Learn's stats practises it at once", async ({ page }) => {
  await demoLearn(page);
  await page.keyboard.press("Backquote");
  await expect(page.getByRole("region", { name: "Learn Stats" })).toBeVisible();
  const round = page.waitForResponse((r) => {
    const body = r.url().endsWith("/api/learn/portion") ? r.request().postDataJSON() : null;
    return body?.start === true && body.focus === "a";
  });
  // the key the stats explain, not the one of the screen before them
  await page.getByRole("button", { name: /^A\. .*presses/ }).click();
  await round;
  await expect(page.getByRole("region", { name: "Learn Stats" })).toHaveCount(0);
  await expect(page.locator('[data-key="a"]')).toHaveAttribute("aria-pressed", "true");
});

test("Enter practises the letter pressed in Learn's stats, and only it", async ({ page }) => {
  await demoLearn(page);
  await page.keyboard.press("Backquote");
  const stats = page.getByRole("region", { name: "Learn Stats" });
  await expect(stats).toBeVisible();
  await page.keyboard.press("Enter"); // no letter yet
  await page.keyboard.press("a");
  await expect(page.locator('[data-letter="a"]')).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(stats).toHaveCount(0);
  await expect(page.locator('[data-key="a"]')).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator('[data-key][aria-pressed="true"]')).toHaveCount(1);
});

test("the stats do not call the rounds none before they have come", async ({ page }) => {
  await demoLearn(page);
  await page.route("**/api/learn/stats?*", (r) => r.fulfill({ status: 500 }));
  await page.reload();
  await page.keyboard.press("Backquote");
  const stats = page.getByRole("region", { name: "Learn Stats" });
  await expect(stats.locator("[data-numbers]")).toHaveText(/^\s*–%\s*–wpm speed\s*– rounds\s*$/);
  await expect(stats.getByText("Finish a round and the numbers show up")).toHaveCount(0);
});

test("from the text Shift+Tab goes to the controls, and it says so; in the stats Tab does too", async ({ page }) => {
  await toPractice(page);
  const focused = () => page.evaluate(() => document.activeElement?.tagName);
  await expect(page.getByRole("region", { name: "Text to type" })).toHaveAccessibleDescription(
    "Shift+Tab goes to the controls.",
  );
  await page.keyboard.press("Backquote");
  const stats = page.getByRole("region", { name: "Practice Stats" });
  await expect(stats).toBeVisible();
  await page.keyboard.press("Tab");
  expect(await focused()).not.toBe("BODY");
  await page.waitForTimeout(600); // a screen that was asked to close is gone by now
  await expect(stats).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(stats).toHaveCount(0);
});

test("the stats say how both measures changed lately", async ({ page }) => {
  await demoLearn(page);
  await page.keyboard.press("Backquote");
  const stats = page.getByRole("region", { name: "Learn Stats" });
  // the main measure in the row over its number, the second one with its name
  await expect(stats.getByText(/^accuracy, [+−]\d+ lately$/)).toBeVisible();
  await expect(stats.getByText(/^speed [+−]\d+$/)).toBeVisible();
});

test("the stats before any round are the same instrument, waiting: dashes for numbers and one line of what fills it", async ({
  page,
}) => {
  await toPractice(page);
  await page.keyboard.press("Backquote");
  const stats = page.getByRole("region", { name: "Practice Stats" });
  await expect(stats.getByText("Finish a round and the numbers show up")).toBeVisible();
  await expect(stats.locator("[data-numbers]")).toContainText("–");
  await expect(stats).not.toContainText(/NaN|Infinity|undefined|Invalid/);
  await expect(stats.locator("[data-plot]")).not.toHaveAttribute("tabindex", "0"); // no point to step through
  await expect(page.locator("[data-key] .num")).toHaveCount(0);
});

for (const [kind, count, wpm, accuracy] of [
  ["one round", 1, 42, 93],
  ["two rounds", 2, 5, 0],
  ["five hundred rounds", 500, 250, 100],
] as const) {
  test(`the stats' texts stay clear of each other with ${kind}, at ${wpm} wpm and ${accuracy} %`, async ({ page }) => {
    const demo = JSON.parse(execFileSync("go", ["-C", "..", "run", "./tools/demo"], { encoding: "utf8" }));
    const round = demo.rounds.find((r: { mode: string }) => r.mode === "learn");
    demo.rounds = Array.from({ length: count }, (_, i) => {
      const finishedAt = new Date(Date.now() - (count - i) * 3_600_000).toISOString();
      return { ...round, keys: round.keys.slice(0, 60), wpm, accuracy, finishedAt };
    });
    await page.addInitScript(() => {
      localStorage.setItem("tt.checkedIn", "true");
      localStorage.setItem("tt.lang", JSON.stringify("ru")); // its words are the longest
    });
    await page.goto("/");
    expect((await page.request.post("/api/import", { data: demo })).ok()).toBe(true);
    for (const [width, height] of [
      [1320, 660],
      [1920, 1080],
    ] as const) {
      await page.setViewportSize({ width, height });
      for (const screen of ["learn", "practice"]) {
        await page.evaluate((s) => localStorage.setItem("tt.screen", JSON.stringify(s)), screen);
        await page.reload();
        await expect(page.getByRole("region", { name: named("name.text") })).toHaveAttribute("aria-busy", "false");
        await page.keyboard.press("Backquote");
        const stats = page.locator("section:has([data-numbers])");
        await expect(stats).toBeVisible();
        const met = () => stats.evaluate(textProblems);
        expect(await met(), `${screen}, ${width}, at rest`).toEqual([]);
        await aimAt(page, "e");
        await page.waitForTimeout(300); // the numbers at rest have faded out
        expect(await met(), `${screen}, ${width}, a letter pointed at`).toEqual([]);
        await page.mouse.move(1, 1);
      }
    }
  });
}

/** textProblems lists the visible texts of a section that are under 12 px or lie over one another. */
function textProblems(section: Element): string[] {
  const out: string[] = [];
  const boxes: { text: string; box: DOMRect }[] = [];
  const texts = document.createTreeWalker(section, NodeFilter.SHOW_TEXT);
  while (texts.nextNode()) {
    const el = texts.currentNode.parentElement;
    const text = texts.currentNode.textContent?.trim();
    if (!el || !text || !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
    const range = document.createRange();
    range.selectNodeContents(texts.currentNode);
    const box = range.getBoundingClientRect();
    // a fact with no room wraps out of its row, which cuts it off
    const row = el.closest(".facts")?.getBoundingClientRect();
    if (box.width < 2 || (row && box.top >= row.bottom - 1)) continue;
    if (Number.parseFloat(getComputedStyle(el).fontSize) < 12) out.push(`${text} is under 12 px`);
    boxes.push({ text, box });
  }
  boxes.forEach(({ text, box: a }, i) => {
    for (const { text: other, box: b } of boxes.slice(i + 1)) {
      const across = Math.min(a.right, b.right) - Math.max(a.left, b.left);
      const down = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
      // a text's box is taller than its letters
      if (across > 1 && down > 0.4 * Math.min(a.height, b.height)) out.push(`${text} lies over ${other}`);
    }
  });
  return out;
}
