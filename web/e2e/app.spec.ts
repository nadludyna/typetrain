// What a person does on the site, typed in a real browser. Every test is a
// new browser, so a new guest with no rounds.

import { expect, type Locator, type Page, test } from "@playwright/test";
import type { LearnResult, LearnStats, Portions } from "../src/core/api-types.ts";
import type { Step } from "../src/core/basics.ts";
import { en, type Key } from "../src/core/texts/en.ts";
import { pl } from "../src/core/texts/pl.ts";
import { ru } from "../src/core/texts/ru.ts";
import {
  asked,
  bar,
  bring,
  demo,
  keep,
  letters,
  namePairs,
  open,
  openReset,
  opensLetter,
  pick,
  play,
  progress,
  set,
  still,
  untyped,
} from "./page.ts";

const DELAY = 70; // ms between presses: about 170 wpm, under the server's 400

/** named is the name a screen reader hears for a part of the page, in whatever language the page is in. */
const named = (key: Key) => new RegExp(`^(${[en, pl, ru].map((t) => t[key]).join("|")})$`);

/** The first visit's question. */
const QUESTION = en["checkin.title"];

const STEPS: Step[] = ["hands", "wave", "mirror", "ladder", "echo", "words"];
/** lesson is the name of a step of Basics over its picture. */
const lesson = (page: Page, step: Step = "hands") =>
  page.getByRole("heading", { name: en[`basics.name.${step}`], exact: true });
/** stepBar is the bar that opens a step of Basics. */
const stepBar = (page: Page, step: Step) =>
  page.getByRole("list", { name: en["page.steps"] }).getByRole("button", { name: en[`basics.name.${step}`] });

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
    // a round that has ended is busy until it is saved and the next text is there; a card holds that one back
    const card = page.getByRole("status");
    await expect(card.or(page.locator("section[aria-busy=false]")).first()).toBeAttached();
    // the count is asked for without waiting: the round's numbers may stand in its place
    const count = await page.locator("section[aria-busy] [data-count]").allTextContents();
    if ((await card.count()) || !count.length || /^\s*0 \//.test(count[0] ?? "")) break;
  }
  return n;
}

const counter = async (page: Page) =>
  ((await page.locator("section[aria-busy] [data-count]").textContent()) ?? "").replace(/\s+/g, " ").trim();

/** answered: not the first visit, whose question is answered. */
const answered = (page: Page) => keep(page, { checkedIn: true });

async function toLearn(page: Page) {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: QUESTION })).toBeVisible();
  await page.keyboard.press("1"); // the first visit's question: not yet, so Basics, and Learn from its first letters
  await expect(lesson(page)).toBeVisible();
  await page.getByRole("button", { name: "Learn", exact: true }).click();
  await expect(page.getByRole("region", { name: "Text to type" })).toHaveAttribute("aria-busy", "false");
}

/** toPractice opens Practice. */
async function toPractice(page: Page) {
  await answered(page);
  await page.goto("/");
  await page.getByRole("button", { name: "Reinforce", exact: true }).click();
  await expect(page.getByRole("region", { name: "Text to type" })).toHaveAttribute("aria-busy", "false");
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
    if (pick === "click") await modes.getByRole("button", { name: "Reinforce", exact: true }).click();
    else await page.keyboard.press("Alt+3");
    await expect(modes.getByRole("button", { name: "Reinforce", exact: true })).toHaveAttribute("aria-current", "page");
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
  for (const [key, mode] of [
    ["1", "Basics"],
    ["2", "Learn"],
    ["3", "Reinforce"],
  ] as const) {
    const context = await browser.newContext();
    const page = await context.newPage();
    await page.goto("/");
    await expect(page.getByRole("heading", { name: QUESTION })).toBeVisible();
    await page.keyboard.press(key);
    await expect(modes(page).getByRole("button", { name: mode, exact: true })).toHaveAttribute("aria-current", "page");
    if (key === "1") await expect(lesson(page)).toBeVisible();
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
  await expect(lesson(page)).toBeVisible();
});

test("the first visit's board shows every letter, and under an answer the letters it starts with", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: QUESTION })).toBeVisible();
  const lit = page.locator("[data-key][data-lit]");
  await expect(lit).toHaveCount(26);
  await page.getByRole("button", { name: "Not yet" }).hover();
  await expect(lit).toHaveCount(8); // the first round of Basics
  await page.getByRole("button", { name: "A little" }).hover();
  await expect(lit).toHaveCount(10);
  await page.mouse.move(0, 0);
  await expect(lit).toHaveCount(26);
  // and by keyboard
  await page.getByRole("button", { name: "Not yet" }).focus();
  await expect(lit).toHaveCount(8);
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
  await expect(page.locator("[data-key][data-lit]")).toHaveCount(8); // the board shows the answer that was taken
  await page.keyboard.press("3");
  release();
  await expect(lesson(page)).toBeVisible();
  await page.waitForTimeout(300);
  await expect(lesson(page)).toBeVisible();
  expect(answers).toBe(1);
});

test("Basics: hammered arrow keys change the picture twice a second at most, and it ends on the step picked last", async ({
  page,
}) => {
  await answered(page);
  await page.goto("/");
  await expect(lesson(page)).toBeVisible();
  await page.evaluate(() => {
    const times: number[] = [];
    let picture = document.querySelector(".picture .path");
    const look = () => {
      const now = document.querySelector(".picture .path");
      if (now !== picture) times.push(performance.now());
      picture = now;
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
  await expect(lesson(page, "mirror")).toBeVisible();
  const times = await page.evaluate(() => (window as unknown as { times: number[] }).times);
  const gaps = times.slice(1).map((t, i) => t - (times[i] ?? 0));
  expect(gaps.length).toBeGreaterThan(1);
  expect(Math.min(...gaps), `ms between two pictures: ${gaps.map(Math.round)}`).toBeGreaterThan(400);
});

test("in forced colours, which remove every background, the keys have an edge and the one to press is filled", async ({
  page,
}) => {
  await page.emulateMedia({ forcedColors: "active" });
  await answered(page);
  await page.goto("/");
  await expect(lesson(page)).toBeVisible();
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

test("Basics: a step is a few rounds, then the next opens by itself; arrows and bars open any; it ends in Learn", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: QUESTION })).toBeVisible();
  await page.keyboard.press("1"); // not yet: Basics
  await expect(lesson(page)).toBeVisible();
  expect(await asked(page)).toBe("fjdkslap"); // from the bumps out, a finger of each hand in turn
  // three rounds, each a fresh one, then the second step
  for (let n = 0; n < 3; n++) {
    const keys = await play(page);
    if (n < 2) await expect.poll(() => asked(page)).not.toBe(keys);
  }
  await expect(lesson(page, "wave")).toBeVisible();
  expect(await asked(page)).toBe("asdf jklp");
  await page.keyboard.press("ArrowLeft");
  await expect(lesson(page)).toBeVisible();
  await page.keyboard.press("ArrowRight");
  await expect(lesson(page, "wave")).toBeVisible();
  // the click leaves no focus on the bar: Space is a key of the round, and does not open the step again
  await stepBar(page, "words").click();
  await expect(lesson(page, "words")).toBeVisible();
  const word = await play(page);
  expect(word).toMatch(/^[a-z]+ $/);
  await expect.poll(() => asked(page)).not.toBe(word);
  // Enter is next to the P of a round: a slip onto it leaves the step as it is
  await page.keyboard.press("Enter");
  await page.waitForTimeout(600);
  await expect(lesson(page, "words")).toBeVisible();
  const end = page.getByRole("heading", { name: en["basics.doneTitle"] });
  await page.keyboard.press("ArrowRight");
  await expect(end).toBeVisible();
  await page.waitForTimeout(600); // the card takes no key in its first half second
  await page.keyboard.press("ArrowLeft"); // back to the last step, and on again
  await expect(lesson(page, "words")).toBeVisible();
  await page.keyboard.press("ArrowRight");
  await expect(end).toBeVisible();
  await page.waitForTimeout(600);
  await page.keyboard.press("Enter");
  // Learn, with no question: it was asked on the first visit
  await expect(
    page.getByRole("navigation", { name: "Modes" }).getByRole("button", { name: "Learn", exact: true }),
  ).toHaveAttribute("aria-current", "page");
  await expect(page.locator("[data-text]")).toBeVisible();
  await expect(page.getByRole("heading", { name: QUESTION })).toHaveCount(0);
});

for (const [lang, table] of [
  ["en", en],
  ["pl", pl],
  ["ru", ru],
] as const)
  test(`Basics: every step says how on the screen, and its keys have room above the board, ${lang}`, async ({
    page,
  }) => {
    await keep(page, { checkedIn: true, lang });
    await page.goto("/");
    for (const [width, height] of [
      [1536, 664],
      [1366, 768],
      [1280, 593],
    ] as const) {
      await page.setViewportSize({ width, height });
      for (const step of STEPS) {
        const at = `${step} at ${width}×${height}`;
        await expect(page.getByRole("heading", { name: table[`basics.name.${step}`], exact: true }), at).toBeVisible();
        await expect(page.getByText(table[`basics.how.${step}`]), at).toBeVisible();
        await still(page);
        const off = await page.evaluate(() => {
          const box = (el?: Element | null) => el?.getBoundingClientRect() ?? new DOMRect();
          const [picture, how, board] = [".picture", ".how", ".board"].map((q) => box(document.querySelector(q)));
          return [...document.querySelectorAll(".path .key")]
            .filter((el) => {
              const r = box(el);
              const aside = r.left < (picture?.left ?? 0) - 1 || r.right > (picture?.right ?? 0) + 1;
              return aside || r.top < (how?.bottom ?? 0) || r.bottom > (board?.top ?? 0);
            })
            .map((el) => el.textContent?.trim());
        });
        expect(off, at).toEqual([]);
        await page.keyboard.press("ArrowRight");
      }
      await expect(page.getByRole("heading", { name: table["basics.doneTitle"] })).toBeVisible();
      await stepsBack(page);
    }
  });

/** stepsBack goes from the end of Basics to its first step. */
async function stepsBack(page: Page) {
  await page.waitForTimeout(600); // the card takes no key in its first half second
  for (const _ of STEPS) await page.keyboard.press("ArrowLeft");
}

test("Basics: a step lights its keys on the board from the start, and the bumps pulse until the first key", async ({
  page,
}) => {
  await answered(page);
  await page.goto("/");
  await expect(lesson(page)).toBeVisible();
  const lit = page.locator("[data-key][data-lit]");
  await expect(lit).toHaveCount(15); // the home row and the one above it, without the reach to the middle
  const pulsing = page.locator(".bump.pulse");
  await expect(pulsing).toHaveCount(2);
  await page.keyboard.press("f");
  await expect(pulsing).toHaveCount(0);
  await stepBar(page, "ladder").click();
  await expect(lit).toHaveCount(26);
  await expect(pulsing).toHaveCount(0);
});

test("Basics: a key pressed before the next round comes goes on at once, and is not lost", async ({ page }) => {
  await answered(page);
  await page.goto("/");
  await stepBar(page, "wave").click();
  await expect(lesson(page, "wave")).toBeVisible();
  await play(page);
  await expect(page.locator(".path.ticked")).toHaveCount(1); // the round is through
  await page.keyboard.press("p"); // typed on at once, as a fast typist does
  expect(await asked(page)).toBe("plkj fdsa");
  await expect(page.locator(".path .key.past")).toHaveCount(1);
});

test("Basics: a wrong key is written on the one to press, which waits", async ({ page }) => {
  await answered(page);
  await page.goto("/");
  await expect(lesson(page)).toBeVisible();
  await page.keyboard.press("k");
  const [wrong, lit] = [page.locator(".path .wrong"), page.locator(".path .key.lit")];
  await expect(wrong).toHaveText("K");
  await expect(lit).toHaveText("F");
  await page.keyboard.press("f");
  await expect(wrong).toHaveCount(0);
  await expect(lit).toHaveText("J");
});

test("Basics: a sequence is shown, then repeated from memory, and a slip shows it again", async ({ page }) => {
  await answered(page);
  await page.goto("/");
  await stepBar(page, "echo").click();
  await expect(lesson(page, "echo")).toBeVisible();
  const keys = page.locator(".path .key");
  const shown = async () => {
    await expect(keys.last()).toHaveClass(/\blit\b/);
    await expect(keys.last()).not.toHaveClass(/\blit\b/);
    await expect(keys).toHaveText(["?", "?", "?"]); // it is the user's turn
  };
  const line = await asked(page);
  await shown();
  await page.keyboard.press(line[0] ?? "");
  await expect(keys.first()).toHaveText(line[0]?.toUpperCase() ?? "");
  await page.keyboard.press(line[1] === "q" ? "w" : "q");
  await shown();
  await play(page);
  await expect(page.locator(".path.ticked")).toHaveCount(1);
});

test("Basics: a step is marked as done only once all its rounds are typed through", async ({ page }) => {
  await answered(page);
  await page.goto("/");
  await expect(lesson(page)).toBeVisible();
  const first = stepBar(page, "hands");
  const keys = await play(page); // one round of three, then on to the next step by hand
  await expect.poll(() => asked(page)).not.toBe(keys);
  await page.keyboard.press("ArrowRight");
  await expect(lesson(page, "wave")).toBeVisible();
  await expect(first).toHaveAccessibleName("Fingers");
  await page.keyboard.press("ArrowLeft");
  await expect(lesson(page)).toBeVisible();
  for (let n = 0; n < 3; n++) {
    const round = await play(page);
    if (n < 2) await expect.poll(() => asked(page)).not.toBe(round);
  }
  await expect(lesson(page, "wave")).toBeVisible();
  await expect(first).toHaveAccessibleName("Fingers. done");
});

test("Basics: a step opened from the keyboard is typed through: its keys are lit and its space is a key", async ({
  page,
}) => {
  await answered(page);
  await page.goto("/");
  await stepBar(page, "wave").focus();
  await page.keyboard.press("Enter");
  await expect(lesson(page, "wave")).toBeVisible();
  await page.keyboard.press("a");
  await expect(page.locator('[data-key="s"]')).toHaveClass(/\bnow\b/);
  await page.keyboard.type("sdf jklp", { delay: 30 });
  await expect(bar(page)).toHaveText("2 of 4");
  await expect(lesson(page, "wave")).toBeVisible();
});

test("Basics: a look at another mode, or a reload, keeps the open step, its round and the finished steps", async ({
  page,
}) => {
  await answered(page);
  await page.goto("/");
  await set(page, { basics: { step: 0, round: 2, done: [] } });
  await page.reload();
  await play(page); // the last round of the first step
  await expect(lesson(page, "wave")).toBeVisible();
  await play(page);
  const kept = async (when: string) => {
    await expect(lesson(page, "wave"), when).toBeVisible();
    await expect(bar(page), when).toHaveText("2 of 4");
    await expect(stepBar(page, "hands"), when).toHaveAccessibleName("Fingers. done");
  };
  await kept("before");
  await page.keyboard.press("Alt+2");
  await expect(page.locator("[data-text]")).toBeVisible();
  await page.keyboard.press("Alt+1");
  await kept("after Learn");
  await page.reload();
  await kept("after a reload");
});

test("Basics: its end is there again after a reload, until another mode is opened from it", async ({ page }) => {
  await answered(page);
  await page.goto("/");
  const end = page.getByRole("heading", { name: en["basics.doneTitle"] });
  await stepBar(page, "words").click();
  await expect(lesson(page, "words")).toBeVisible();
  await page.keyboard.press("ArrowRight");
  await expect(end).toBeVisible();
  await page.reload();
  await expect(end).toBeVisible();
  await page.waitForTimeout(600); // the card takes no key in its first half second
  await page.keyboard.press("Enter");
  await expect(page.locator("[data-text]")).toBeVisible();
  await page.keyboard.press("Alt+1");
  await expect(lesson(page)).toBeVisible();
});

test("Basics: the space bar counts the rounds of a step and moves on with every key", async ({ page }) => {
  await answered(page);
  await page.goto("/");
  await expect(lesson(page)).toBeVisible();
  const done = async () => Number(await bar(page).getAttribute("data-fill"));
  await expect(bar(page)).toHaveText("1 of 3");
  expect(await done()).toBe(0);
  await page.keyboard.press("f");
  await expect.poll(done).toBeCloseTo(1 / 24, 2);
  await page.keyboard.type("jdkslap", { delay: 30 });
  await expect(bar(page)).toHaveText("2 of 3");
  expect(await done()).toBeCloseTo(1 / 3, 2);
  // seen, not only counted: the line on the bar has come as far
  const drawn = () =>
    bar(page).evaluate((el) => {
      const [line, all] = [".way i", ".way"].map((q) => el.querySelector(q)?.getBoundingClientRect());
      return line && all ? (line.right - all.left) / all.width : Number.NaN;
    });
  await expect.poll(drawn).toBeCloseTo(1 / 3, 2);
});

test("Basics: the hands beside the exercise light the finger of every key to press, and nothing of them moves", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1536, height: 664 });
  await answered(page);
  await page.goto("/");
  await stepBar(page, "wave").click();
  await expect(lesson(page, "wave")).toBeVisible();
  const hands = page.locator(".lesson .hand");
  await expect(hands).toHaveCount(2);
  const fingers = () =>
    hands.locator(".finger").evaluateAll((all) =>
      all
        .map((el) => {
          const { x, y, width, height } = el.getBoundingClientRect();
          return { lit: el.classList.contains("lit"), at: [x, y, width, height].map(Math.round) };
        })
        .sort((a, b) => (a.at[0] ?? 0) - (b.at[0] ?? 0)),
    );
  await still(page);
  const places = (await fingers()).map((f) => f.at);
  // from the left pinky to the right one, and a space, for the thumbs, between the hands
  for (const [i, key] of [..."asdf jklp"].entries()) {
    const which = key === " " ? [] : [i > 4 ? i - 1 : i];
    await expect
      .poll(async () => (await fingers()).flatMap((f, n) => (f.lit ? [n] : [])), `the finger of "${key}"`)
      .toEqual(which);
    await expect(hands.locator(".thumb.out")).toHaveCount(key === " " ? 2 : 0); // either thumb types the space
    expect((await fingers()).map((f) => f.at)).toEqual(places);
    await page.keyboard.press(key === " " ? "Space" : key);
  }
});

test("Basics: the finger, the key to press and its key on the board have one colour, and a pressed key stays visible", async ({
  page,
}) => {
  await answered(page);
  await page.goto("/");
  await stepBar(page, "wave").click();
  await expect(lesson(page, "wave")).toBeVisible();
  await page.keyboard.press("a");
  /** drawn is a computed colour of the first element that matches, converted to sRGB by a canvas. */
  const drawn = (selector: string, property: string) =>
    page
      .locator(selector)
      .first()
      .evaluate((el, name) => {
        const ctx = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
        if (!ctx) return [];
        ctx.fillStyle = getComputedStyle(el).getPropertyValue(name);
        ctx.fillRect(0, 0, 1, 1);
        return [...ctx.getImageData(0, 0, 1, 1).data.slice(0, 3)];
      }, property);
  for (const theme of ["dark", "light"]) {
    if (theme === "light") await page.getByRole("button", { name: /theme$/ }).click();
    if (theme === "light") await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    await still(page);
    const key = await drawn(".path .key.lit", "background-color");
    expect(await drawn(".board .now > .face", "background-color"), `${theme}: on the board`).toEqual(key);
    expect(await drawn(".hand .finger.lit stop", "stop-color"), `${theme}: the finger`).toEqual(key);
    const [paper, past] = [await drawn("html", "background-color"), await drawn(".path .key.past", "background-color")];
    const apart = Math.max(...paper.map((c, i) => Math.abs(c - (past[i] ?? 0))));
    expect(apart, `${theme}: a pressed key on the page`).toBeGreaterThanOrEqual(12);
  }
});

test("the last round in the stats fits a phone's width, in Russian", async ({ page }) => {
  test.slow(); // a whole round at a human pace, beside the other tests
  await page.setViewportSize({ width: 390, height: 844 });
  await namePairs(page, () => [{ pair: "th", cost: 420 }]); // one more fact than there is room for
  await keep(page, { lang: "ru", screen: "practice", checkedIn: true });
  await page.goto("/");
  await expect(page.getByRole("region", { name: named("name.text") })).toHaveAttribute("aria-busy", "false");
  await typeRound(page);
  await expect(page.locator("[data-last-round]")).toBeVisible();
  await page.keyboard.press("Backquote");
  const stats = page.getByRole("region", { name: "Отработка Статистика" });
  await expect(stats).toBeVisible();
  const out = await stats.evaluate((section) => {
    const frame = section.getBoundingClientRect();
    return [...section.querySelectorAll("b, span")]
      .filter((e) => {
        const words = document.createRange(); // a text with a tip has room for its outline around the words
        words.selectNodeContents(e);
        const r = (e.textContent?.trim() ? words : e).getBoundingClientRect();
        return (
          r.width > 0 &&
          (r.left < frame.left - 1 || r.right > frame.right + 1 || r.top < frame.top - 1 || r.bottom > frame.bottom + 1)
        );
      })
      .map((e) => e.textContent?.trim().slice(0, 20) || String(e.getAttribute("class")).slice(0, 60));
  });
  expect(out, "nothing sticks out of the stats").toEqual([]);
});

test("a Learn round is typed and saved, its numbers over the next one until that one's first key", async ({ page }) => {
  test.slow(); // a whole round at a human pace, beside the other tests
  await opensLetter(page, ""); // a clean first round can open one, and its card takes the numbers' place
  await toLearn(page);
  await expect(page.getByRole("region", { name: "Keyboard" })).toBeVisible();
  await typeRound(page, 3);
  // the next round stands at once, with the keyboard, the round's numbers over it in the count's place, alone,
  // Learn's own measure, the accuracy, first
  const line = page.locator("[data-last-round]");
  await expect(line).toHaveText(/^\d+%.*\d+wpm/);
  await expect(page.locator("[aria-live=polite]").filter({ hasText: /^accuracy \d+ %, speed \d+ wpm$/ })).toHaveCount(
    1,
  );
  const stats = await page.request.get("/api/learn/stats").then((r) => r.json());
  expect(stats.history.count).toBe(1);
  await expect(page.getByRole("region", { name: "Keyboard" })).toBeVisible();
  // the next round's first letter is its first letter, and the count takes the numbers' place
  await page.keyboard.press((await untyped(page))[0] ?? "a");
  await expect(page.locator("[data-text] > span[data-m='1']")).toHaveCount(1);
  await expect(line).toHaveCount(0);
  await expect.poll(() => counter(page)).toBe("0 / 30 words");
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
    page.getByText("The network wandered off — this round waits here and gets saved once it's back."),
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
    page.getByText("The network wandered off — this round waits here and gets saved once it's back."),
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
  await answered(page);
  await page.goto("/");
  // two slow rounds the typist has behind them already
  const keys = Array.from({ length: 9 }, (_, i) => ({ char: "sad"[i % 3], errors: 0, ms: 200 }));
  for (const wpm of [12, 14]) {
    const data = { keys, wpm, accuracy: 96, length: "words-30", perSecond: [5, 5, 5], level: 1 };
    expect((await page.request.post("/api/practice/results", { data })).ok()).toBe(true);
  }
  await page.getByRole("button", { name: "Reinforce", exact: true }).click();
  await expect(page.getByRole("region", { name: "Text to type" })).toHaveAttribute("aria-busy", "false");
  await typeRound(page);
  await expect(page.getByRole("heading", { name: "Learn may suit you better" })).toBeVisible();
  // the middle of the three, as the server judges: one fast round among slow ones is not a fast typist
  await expect(page.getByText("14 wpm, 96% accuracy so far.")).toBeVisible();
  await page.waitForTimeout(600); // the card takes no key in its first half second
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("navigation", { name: "Modes" }).getByRole("button", { name: "Learn", exact: true }),
  ).toHaveAttribute("aria-current", "page");
});

test("Practice: what is typed on from a round leaves its numbers; the stats show the round, and a letter after a pause begins the next one", async ({
  page,
}) => {
  test.slow(); // a whole round at a human pace, beside the other tests
  await toPractice(page);
  const text = page.locator("[data-text-block]");
  const typed = page.locator("[data-text] > span[data-m='1']");
  const line = page.locator("[data-last-round]");
  const stats = page.getByRole("region", { name: "Reinforce Stats" });
  await typeRound(page);
  await expect(line).toBeVisible();
  // the next round is there and its first letter is lit, but a letter, a space, Enter and Escape pressed on from the
  // last one do nothing, so its numbers stay to be read
  const first = (await untyped(page))[0] ?? "a";
  await expect(page.locator("[data-key].now")).toHaveAttribute("data-key", first);
  for (const key of [first, "Space", "Enter", "Escape", first]) await page.keyboard.press(key);
  await expect(line).toBeVisible();
  await expect(typed).toHaveCount(0);
  await expect(text).toBeVisible();
  const place = await text.boundingBox();
  const speed = (await line.locator("b").first().textContent()) ?? "";
  await page.keyboard.press("Backquote");
  // the round is on the left, with the same speed, and its words one by one
  await expect(stats.locator("[data-numbers]")).toContainText(`${speed}wpm`);
  const words = stats.getByRole("slider", { name: en["result.byWord"] });
  await expect(words).toHaveAttribute("aria-valuemax", "30");
  // a first round measures where the typist is and the goal is set from it: no goal to reach yet, nor its line
  await expect(stats.getByText("measuring your speed: 1 of 3 rounds")).toBeVisible();
  await expect(stats.locator("svg line[stroke-dasharray]")).toHaveCount(0);
  await expect(text).toBeHidden();
  expect(await text.boundingBox()).toEqual(place);
  // on a Russian layout too a letter is only looked at
  await pressOnRussian(page, first);
  await expect(stats).toBeVisible();
  await page.waitForTimeout(600); // a screen stays half a second at least
  await page.keyboard.press("Backquote");
  await expect(stats).toHaveCount(0);
  await expect(line).toBeVisible();
  await page.waitForTimeout(750); // the hands were still
  await page.keyboard.press(first);
  await expect(typed).toHaveCount(1);
  await expect(line).toHaveCount(0);
  await expect.poll(() => counter(page)).toBe("0 / 30 words");
});

test("Practice: Tab begins the next round at once, also while the last one is being saved", async ({ page }) => {
  test.slow(); // two whole rounds at a human pace, beside the other tests
  await toPractice(page);
  const typed = page.locator("[data-text] > span[data-m='1']");
  const line = page.locator("[data-last-round]");
  await typeRound(page);
  await expect(line).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(line).toHaveCount(0);
  await page.keyboard.press((await untyped(page))[0] ?? "a"); // no pause is asked for after it
  await expect(typed).toHaveCount(1);

  let save = () => {};
  const held = new Promise<void>((done) => {
    save = done;
  });
  await page.route("**/api/practice/results", async (route) => {
    await held;
    await route.continue();
  });
  const text = page.getByRole("region", { name: "Text to type" });
  for (let n = 0; n < 400 && (await text.getAttribute("aria-busy")) === "false"; n++) {
    const next = (await untyped(page))[0];
    if (next) await page.keyboard.press(next === " " ? "Space" : next);
    await page.waitForTimeout(DELAY);
  }
  await page.keyboard.press("Tab");
  save();
  await expect(text).toHaveAttribute("aria-busy", "false");
  await page.keyboard.press((await untyped(page))[0] ?? "a");
  await expect(typed).toHaveCount(1);
  await expect(line).toHaveCount(0);
});

test("on a pause a key that types nothing wakes the round, and the page does not blink", async ({ page }) => {
  await toLearn(page);
  const chars = await untyped(page);
  for (const c of chars.slice(0, chars.indexOf(" ") + 1)) await page.keyboard.press(c === " " ? "Space" : c);
  test.slow(); // the long pause comes after 8 s of nothing
  const paused = page.getByText("Still there? Your round is safe — just keep typing.");
  await expect(paused).toBeVisible({ timeout: 12_000 });
  await page.keyboard.press("Space"); // at a word's start a space types nothing
  // the notice goes and stays gone, as after any key
  await expect(paused).toBeHidden();
  await page.waitForTimeout(700);
  await expect(paused).toBeHidden();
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
    c === ";" ? ["ж", "Semicolon"] : [c === " " ? " " : (RU[c] ?? c), c === " " ? "Space" : `Key${c.toUpperCase()}`],
  );
}

test("on a non-Latin layout a key types the Latin letter on it, with no warning, in the modes and in Basics", async ({
  page,
}) => {
  await toLearn(page);
  for (const c of (await untyped(page)).slice(0, 3)) await pressOnRussian(page, c);
  await expect(page.locator("[data-text] > span[data-m='1']")).toHaveCount(3);
  await expect(page.locator("[data-toasts] > *")).toHaveCount(0);

  await page.getByRole("button", { name: "Basics", exact: true }).click();
  await expect(lesson(page)).toBeVisible();
  for (const c of await asked(page)) await pressOnRussian(page, c);
  await expect(page.locator(".path.ticked")).toHaveCount(1); // the round is through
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
    // on a busy computer it may glide for longer
    await Promise.all(caret?.getAnimations().map((a) => a.finished) ?? []);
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
        // the tip of a w, the widest letter, reaches 0.4px into the bar and is drawn over it
        expect(gap.before, `clear of the ${last} typed`).toBeGreaterThan(last === "w" ? -0.5 - rounding : -rounding);
        expect(gap.after, `clear of the ${c} to type`).toBeGreaterThan(-rounding);
      }
      await page.keyboard.press(c === " " ? "Space" : c);
      last = c;
    }
    expect(seen).toBeGreaterThan(20);
  });
}

for (const [width, height] of [
  [390, 844],
  [430, 932],
  [540, 960],
  [767, 1000],
] as const)
  test(`a round's first words fill the lines shown, ${width}×${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await open(page, "practice", { level: 1 }, ""); // the shortest words
    const lines = () =>
      page.evaluate(() => {
        const pane = document.querySelector("[data-text-window]");
        const tops = [...document.querySelectorAll<HTMLElement>("[data-text] > span[data-m]")].map((s) => s.offsetTop);
        return (
          new Set(tops).size -
          Math.round((pane?.clientHeight ?? 0) / Number.parseFloat(pane ? getComputedStyle(pane).lineHeight : "1"))
        );
      });
    for (let i = 0; i < 4; i++) {
      expect(await lines(), "lines of words over the lines shown").toBeGreaterThanOrEqual(0);
      await page.waitForTimeout(550); // Tab gives a new text twice a second at most
      const before = await untyped(page);
      await page.keyboard.press("Tab");
      await expect.poll(() => untyped(page)).not.toBe(before);
    }
  });

test("Learn has the caret of every mode, and the text has one colour: the finger is said on the board", async ({
  page,
}) => {
  await toPractice(page);
  const caret = () =>
    page.locator("[data-caret]").evaluate((el) => {
      const s = getComputedStyle(el, "::before");
      return { color: s.backgroundColor, width: s.width, height: s.height };
    });
  const practice = await caret();
  await page.getByRole("button", { name: "Learn", exact: true }).click();
  await expect(bar(page)).toHaveText(/6 letters to start with/); // Learn's text is on the screen, not Practice's
  await expect(page.getByRole("region", { name: "Text to type" })).toHaveAttribute("aria-busy", "false");
  for (const c of (await untyped(page)).slice(0, 12)) {
    expect(await caret(), "one size and colour in both modes").toEqual(practice);
    const colors = await page
      .locator("[data-text] > span[data-m='0']")
      .evaluateAll((all) => all.map((el) => getComputedStyle(el).color));
    expect(new Set(colors).size).toBe(1);
    await page.keyboard.press(c === " " ? "Space" : c);
  }
});

test("a wrong letter, a letter left out and a letter too many each have their own look, stay, and move nothing", async ({
  page,
}) => {
  await toPractice(page);
  const all = page.locator("[data-text] > span[data-m]");
  const places = () =>
    all.evaluateAll((all) =>
      all.slice(0, 80).map((el) => {
        const s = getComputedStyle(el);
        return [(el as HTMLElement).offsetLeft, (el as HTMLElement).offsetTop, s.fontWeight, s.fontSize].join(" ");
      }),
    );
  /** the letters with a mark under them: a line as wide as the letter's place, or a dash */
  const lined = () =>
    all.evaluateAll((all) =>
      all.flatMap((el, i) => {
        const s = getComputedStyle(el);
        return s.backgroundImage === "none" ? [] : [[i, Number.parseFloat(s.backgroundSize) < 14 ? "dash" : "line"]];
      }),
    );
  const before = await places();
  const letters = await untyped(page);
  const space = letters.indexOf(" ");
  const end = letters.indexOf(" ", space + 1);
  const extra = page.locator("[data-text] > .extra");
  // letters too many: all of them, over the gap, also once the word is left
  await page.keyboard.type(`${letters.slice(0, space)}xyz`);
  await expect(extra).toHaveText("xyz");
  await page.keyboard.press("Space");
  await expect(extra).toHaveText("xyz");
  expect(await lined(), "the letters of the word are right").toEqual([]);
  // a wrong letter is the one that was typed, on a line
  const slip = letters[space + 1] === "x" ? "z" : "x";
  await page.keyboard.press(slip);
  await expect(all.nth(space + 1)).toHaveText(slip);
  expect(await lined(), "a wrong letter, at once").toEqual([[space + 1, "line"]]);
  // the letters left out stay as they were, with a dash under each
  await page.keyboard.press("Space");
  const left = Array.from({ length: end - space - 2 }, (_, i) => [space + 2 + i, "dash"]);
  expect(await lined(), "a word cut short").toEqual([[space + 1, "line"], ...left]);
  expect((await all.allTextContents()).slice(space + 2, end).join("")).toBe(letters.slice(space + 2, end));
  // back in the word, what is not typed yet is not left out; taken back, the wrong letter is the right one again
  await page.keyboard.press("Backspace");
  expect(await lined(), "back in the word").toEqual([[space + 1, "line"]]);
  await page.keyboard.press("Backspace");
  expect(await lined(), "taken back").toEqual([]);
  await expect(all.nth(space + 1)).toHaveText(letters[space + 1] ?? "");
  await page.keyboard.press(slip);
  await page.keyboard.press("Space");
  expect(await places(), "with every kind of mistake").toEqual(before);
});

test("letters too many at a line's end stand over their word, in sight", async ({ page }) => {
  await toPractice(page);
  const all = page.locator("[data-text] > span[data-m]");
  // the last letter of the first line, before the space that ends it
  const last = await all.evaluateAll(
    (all) => all.findIndex((el) => (el as HTMLElement).offsetTop > (all[0] as HTMLElement).offsetTop) - 1,
  );
  const text = await untyped(page);
  await page.keyboard.type(`${text.slice(0, last)}xyzxyzxyz `, { delay: 5 });
  const extra = page.locator("[data-text] > .extra");
  await expect(extra).toHaveText("xyzxyzxyz");
  const seen = await extra.evaluate((el) => {
    const box = el.closest("[data-text-window]")?.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    return !!box && r.left >= box.left && r.right <= box.right && r.top >= box.top;
  });
  expect(seen).toBe(true);
});

test("while you type only the text and the board stay: the settings give way to the count, and nothing moves", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: QUESTION })).toBeVisible();
  await page.keyboard.press("3"); // the first visit's question: yes, so Practice
  await expect(page.getByRole("region", { name: "Text to type" })).toHaveAttribute("aria-busy", "false");
  await still(page); // the screen has come in
  const boxes = () =>
    page.evaluate(() =>
      Object.fromEntries(
        Object.entries({ text: ":has(> [data-text])", bar: '[data-key=" "]', board: ".board" }).map(([name, q]) => {
          const r = document.querySelector(q)?.getBoundingClientRect();
          return [name, [r?.left, r?.top, r?.right, r?.bottom].map((v) => Math.round(v ?? 0))];
        }),
      ),
    );
  const before = await boxes();
  await expect(bar(page)).toHaveAccessibleName(/Round settings$/);
  await page.mouse.move(1, 1);
  for (const c of (await untyped(page)).slice(0, 4)) await page.keyboard.press(c === " " ? "Space" : c);
  await expect(bar(page)).toHaveText(/^\s*[01] \/ 30 words\s*$/);
  await expect(bar(page)).toHaveRole("img"); // not a button: a space is a letter of the text now
  await expect(page.locator("[data-board]")).toHaveCSS("opacity", "1");
  expect(await boxes()).toEqual(before);
  // Tab: a new round, and the way to the settings is back
  await page.keyboard.press("Tab");
  await expect(bar(page)).toHaveAccessibleName(/Round settings$/);
  expect(await boxes()).toEqual(before);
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
  expect((await (await picked).json()).focus).toBe("a");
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

test("an open key's line is in its finger's colour, the key is whole in it as the next one, and its letter reads on both", async ({
  page,
}) => {
  await toLearn(page);
  // each key's colours under its letter and the letter's own: open and as the next key. A colour drawn
  // on a canvas reads back as sRGB, whatever the CSS says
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
          work: el.classList.contains("work"),
          line: rgb(getComputedStyle(el.querySelector(".rail i") ?? el).backgroundColor),
          looks: {
            open: [v("--open-face"), v("--key-on")],
            next: [v("--lit-face"), v("--on-key")],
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
    if (theme === "light") await page.getByRole("button", { name: /theme$/ }).click();
    if (theme === "light") await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    const keys = await read();
    expect(keys.filter((k) => k.work).length).toBe(1);
    expect(keys.length).toBeGreaterThan(1);
    // any open key may be the next one: it must read then too, not only when the round happens to start with it
    for (const { key, work, line, looks } of keys) {
      // the letter in work has the accent's line, which is the ink in the light theme: check its contrast, not its colour
      if (work && theme === "light")
        expect.soft(ratio(line, looks.open[0] ?? []), `${theme}: the line of ${key}, in work`).toBeGreaterThan(3);
      else expect.soft(chroma(line), `${theme}: the line of ${key}`).toBeGreaterThan(0.09);
      for (const [look, [face = [], ink = []]] of Object.entries(looks)) {
        // the key to press is the one in full colour; the others' faces are quiet
        if (look === "open") expect.soft(chroma(face), `${theme}: ${key}, ${look}`).toBeLessThan(0.05);
        else expect.soft(chroma(face), `${theme}: ${key}, ${look}`).toBeGreaterThan(0.08);
        expect.soft(ratio(face, ink), `${theme}: ${key} on its key, ${look}`).toBeGreaterThanOrEqual(4.5);
      }
    }
  }
});

test("the modes' tips name the keys that open them, and the board's handle the key that hides it", async ({ page }) => {
  await toLearn(page);
  const nav = page.getByRole("navigation", { name: "Modes" });
  const tipped = page.locator("#tip");
  for (const [mode, n] of [
    ["Basics", 1],
    ["Learn", 2],
    ["Reinforce", 3],
  ] as const) {
    await nav.getByRole("button", { name: mode, exact: true }).hover();
    await expect(tipped.locator("kbd")).toHaveText(["alt", String(n)]);
    await page.mouse.move(1, 1);
  }
  await page.getByRole("button", { name: /the keyboard$/ }).hover();
  await expect(tipped.locator("kbd")).toHaveText(["alt", "k"]);
});

test("Learn's board shows how far every open letter is mastered, and its number stands on it", async ({ page }) => {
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
  // the numbers stand on the keys with no pointer near, on every letter alike
  await page.mouse.move(1, 1);
  const other = typed.find((l) => l.char !== s.focus)?.char ?? "";
  for (const key of [s.focus, other]) {
    await expect(board.locator(`[data-key="${key}"] .num`)).toHaveCSS("opacity", "1");
  }
  await board.locator(`[data-key="${other}"]`).hover();
  await expect(page.locator("#tip")).toContainText(/\d+% accuracy/);
});

test("Learn: before a round the space bar says what the letter in work is for, and from the first key on it counts the words", async ({
  page,
}) => {
  await demoLearn(page);
  const s: LearnStats = await page.request.get("/api/learn/stats").then((r) => r.json());
  const level = Math.floor(s.letters.find((l) => l.char === s.focus)?.level ?? 0);
  await expect(bar(page)).toHaveText(
    new RegExp(`^\\s*${s.focus.toUpperCase()}: ${level}% accuracy\\. .+ ${s.mastery}%\\s*$`),
  );
  await expect(bar(page)).toHaveRole("img"); // it says so and does nothing: there are no settings here
  await page.keyboard.press((await untyped(page))[0] ?? "a");
  await expect(bar(page)).toHaveText("0 / 30 words");
  await page.keyboard.press("Tab");
  await expect(bar(page)).toContainText(`${s.mastery}%`);
});

test("Basics ends with the letters Learn starts with, however many are open by now", async ({ page }) => {
  await answered(page);
  await page.goto("/");
  await bring(page);
  await page.reload();
  for (const _ of STEPS) await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("heading", { name: en["basics.doneTitle"] })).toBeVisible();
  await expect(page.getByText("Learn starts with these 6 letters", { exact: false })).toBeVisible();
  // open and empty, as Learn shows them a moment later: a full key is one that is mastered
  await expect(page.locator("[data-key][data-lit]")).toHaveCount(6);
  await expect(page.locator('[data-key][data-lit][data-fill="0.00"]')).toHaveCount(6);
  // a card takes the keys, but a mode still opens by alt and its number
  await page.keyboard.press("Alt+3");
  await expect(page.getByRole("button", { name: "Reinforce", exact: true })).toHaveAttribute("aria-current", "page");
});

test("the open mode is told by the colour of its word alone, by click and by key", async ({ page }) => {
  await answered(page);
  await page.goto("/");
  const header = page.getByRole("banner");
  const nav = page.getByRole("navigation", { name: "Modes" });
  /** bright: the words of the header in the page's ink. */
  const bright = () =>
    header.evaluate((el) => {
      const ink = getComputedStyle(document.body).color;
      return [...el.querySelectorAll("button")]
        .filter((b) => b.checkVisibility({ visibilityProperty: true }) && getComputedStyle(b).color === ink)
        .map((b) => b.getAttribute("aria-label"));
    });
  /** marks: what is drawn under or around a word: a background, a line, a shadow. */
  const marks = () =>
    header.evaluate((el) =>
      [...el.querySelectorAll("nav, button, button > span")].flatMap((b) => {
        const s = getComputedStyle(b);
        const drawn = [s.backgroundColor, s.boxShadow, s.textDecorationLine, s.borderBottomWidth];
        const more = ["::before", "::after"].map((p) => getComputedStyle(b, p).content);
        return [...drawn, ...more].filter((v) => !["rgba(0, 0, 0, 0)", "none", "0px"].includes(v));
      }),
    );
  await page.mouse.move(0, 400);
  await expect.poll(bright).toEqual(["Basics"]);
  for (const name of ["Learn", "Reinforce", "Basics"]) {
    await nav.getByRole("button", { name, exact: true }).click();
    await page.mouse.move(0, 400);
    await expect(nav.getByRole("button", { name, exact: true })).toHaveAttribute("aria-current", "page");
    await expect.poll(bright).toEqual([name]);
    expect(await marks(), name).toEqual([]);
  }
  await page.keyboard.press("Alt+3");
  await expect.poll(bright).toEqual(["Reinforce"]);
  // under the mouse a word is brighter than at rest, and does not look open
  await nav.getByRole("button", { name: "Learn", exact: true }).hover();
  await still(page);
  expect(await bright()).toEqual(["Reinforce"]);
  await page.mouse.move(0, 400);
  // and so is what opens over the mode
  await expect(page.getByRole("region", { name: "Text to type" })).toHaveAttribute("aria-busy", "false");
  await page.keyboard.press("Backquote");
  await expect(page.getByRole("button", { name: "Stats", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect.poll(bright).toEqual(["Reinforce", "Stats"]);
  expect(await marks()).toEqual([]);
});

test("the word of the open mode is three times brighter than the others, which can still be read", async ({ page }) => {
  await answered(page);
  for (const [theme, contrast] of [
    ["dark", "no-preference"],
    ["light", "no-preference"],
    ["dark", "more"],
    ["light", "more"],
  ] as const) {
    await page.emulateMedia({ contrast });
    await page.goto("/");
    await page.evaluate((t) => localStorage.setItem("tt.theme", JSON.stringify(t)), theme);
    await page.reload();
    await expect(page.locator("header nav [aria-current]")).toBeVisible();
    const [open, closed] = await page.evaluate(() => {
      const light = (css: string) => {
        const [r = 0, g = 0, b = 0] = (css.match(/[\d.]+/g) ?? []).map((v) => {
          const c = Number(v) / 255;
          return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
        });
        return 0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05;
      };
      const ratio = (a: number, b: number) => Math.max(a, b) / Math.min(a, b);
      const of = (sel: string) => light(getComputedStyle(document.querySelector(sel) as Element).color);
      const word = of("header nav button:not(.on)");
      return [
        ratio(of("header nav .on"), word),
        ratio(word, light(getComputedStyle(document.documentElement).backgroundColor)),
      ];
    });
    const at = `${theme}, contrast ${contrast}`;
    expect(open, at).toBeGreaterThan(contrast === "more" ? 2.5 : 3);
    expect(closed, at).toBeGreaterThanOrEqual(contrast === "more" ? 7 : 4.5);
  }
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
    await bring(page);
    await page.reload();
    const top = async (q: string) => {
      await still(page);
      // on the page, not in the window: a short window scrolls to the text
      return page.locator(q).evaluate((el) => Math.round(el.getBoundingClientRect().top + scrollY));
    };
    await expect(lesson(page)).toBeVisible();
    const place = await top(".board");
    await page.keyboard.press("Alt+2");
    await expect(page.getByRole("button", { name: "Learn", exact: true })).toHaveAttribute("aria-current", "page");
    await expect(page.getByRole("region", { name: "Text to type" })).toHaveAttribute("aria-busy", "false");
    const text = await top("[data-text]");
    expect(await top(".board"), "Learn").toBe(place);
    await page.keyboard.press("Alt+3");
    await expect(bar(page)).toHaveAccessibleName(/Round settings$/);
    await expect(page.getByRole("region", { name: "Text to type" })).toHaveAttribute("aria-busy", "false");
    expect(await top(".board"), "Reinforce").toBe(place);
    expect(await top("[data-text]"), "Practice's text").toBe(text);
    await page.keyboard.press("Backquote");
    await expect(page.getByRole("region", { name: "Reinforce Stats" })).toBeVisible();
    expect(await top(".board"), "the stats").toBe(place);
  });
}

test("a new letter's card shows the letter, and the board where its finger reaches from, without sentences", async ({
  page,
}) => {
  test.slow(); // a whole round at a human pace, beside the other tests
  await opensLetter(page, "e");
  await toLearn(page);
  await typeRound(page);
  const card = page.getByRole("status");
  await expect(card).toBeVisible();
  await expect(card.getByRole("heading", { name: "New letter: e" })).toBeVisible();
  await expect(card.getByText(/^\d+ of 26 letters open$/)).toBeVisible();
  // the board shows the reach: the letter's key lit, a fingertip and its path from the home key
  const board = page.getByRole("region", { name: "Keyboard" });
  await expect(board.locator(".path")).toBeVisible();
  await expect(board.locator("[data-key=e].now")).toHaveCount(1);
  await expect(board.locator("span.hand")).toBeVisible();
  // a screen reader gets the same in words, and they take no room on the screen
  const reach = card.getByText("Left middle finger").and(card.getByText("Reach up from D."));
  await expect(reach).toHaveCount(1);
  expect((await reach.boundingBox())?.width).toBeLessThanOrEqual(1);
});

test("typing on through a new letter's card closes nothing; the letter does, once the typing stops", async ({
  page,
}) => {
  test.slow(); // a whole round at a human pace, beside the other tests
  await opensLetter(page, "e");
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
  await page.waitForTimeout(400);
  await expect(page.locator("[data-board] [data-key='e']")).toBeVisible();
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
  await keep(page, { lang: "pl", screen: "learn", checkedIn: true });
  await opensLetter(page);
  await page.goto("/");
  await expect(page.getByRole("region", { name: named("name.text") })).toHaveAttribute("aria-busy", "false");
  await typeRound(page);
  const card = page.getByRole("status");
  await expect(card).toBeVisible();
  // the key named on the button that is itself as a key: seen whole, not only by its lower edge
  const fill = (s: string) => card.locator(s).evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(await fill("button.chosen .kbd")).not.toBe(await fill("button.chosen"));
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
  await opensLetter(page);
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

test("after a round a card's board has no numbers, and the next round's has the saved ones, counted once", async ({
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
  await expect(page.locator("[data-key] .num")).toHaveCount(0);
  await page.waitForTimeout(600); // the card takes no key in its first half second
  await page.keyboard.press("Escape"); // stay in Learn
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
  await expect(page.locator('[data-key=" "]')).toContainText(`${s.unlocked} of ${s.letters.length} letters open`);
  await expect(page.locator("[data-numbers]")).not.toContainText("letters open");
  // what can be done with the progress data is beside their button while the stats are open, and the board stays
  const header = page.getByRole("banner");
  await expect(header.getByRole("button", { name: "Your data" })).toBeVisible();
  await expect(page.getByRole("button", { name: /the keyboard$/ })).toHaveCount(0);
});

test("a typist who types already is told once, and Enter takes them to Practice", async ({ page }) => {
  test.slow(); // a whole round at a human pace, beside the other tests
  await page.route("**/api/learn/results", async (route) => {
    const response = await route.fetch();
    const body: LearnResult = await response.json();
    body.skilled = true;
    body.newLetter = "t"; // rounds this good open a letter each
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
    page.getByRole("navigation", { name: "Modes" }).getByRole("button", { name: "Reinforce", exact: true }),
  ).toHaveAttribute("aria-current", "page");
});

test("Tab starts the round again", async ({ page }) => {
  await toLearn(page);
  const before = await untyped(page);
  await page.keyboard.press(before[0] ?? "a");
  await page.keyboard.press("Tab");
  await expect(page.locator("[data-text] > span[data-m='1']")).toHaveCount(0);
  // no button says it: a screen reader hears it with the text
  await expect(page.getByRole("region", { name: "Text to type" })).toHaveAccessibleDescription(/^Tab: New round\./);
});

test("the way in and out of the stats is on their button, with its key", async ({ page }) => {
  await toLearn(page);
  const button = page.getByRole("banner").getByRole("button", { name: "Stats", exact: true });
  await button.hover();
  await expect(page.locator("#tip kbd")).toHaveText("~");
  await button.click();
  await page.mouse.move(1, 1);
  await button.hover();
  await expect(page.locator("#tip")).toContainText("Back");
  await expect(page.locator("#tip kbd")).toHaveText("esc");
});

test("the keyboard is drawn sharp in a big window, where the screen is scaled up", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await keep(page, { screen: "learn", checkedIn: true });
  await page.goto("/");
  await expect(page.getByRole("region", { name: "Text to type" })).toHaveAttribute("aria-busy", "false");
  await still(page);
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
  await keep(page, { lang: "ru", screen: "learn", checkedIn: true });
  await page.goto("/");
  await expect(letters(page).first()).toBeVisible();
  // names that are still English words; the site's own name, GitHub's and those of the keys are the same in every
  // language, and each language is named in its own
  const english = () =>
    page.evaluate(() =>
      [...document.querySelectorAll("[aria-label]:not([lang])")]
        .map((el) => el.getAttribute("aria-label") ?? "")
        .filter((name) => /[a-z]{3,}/i.test(name.replace(/typetrain|GitHub|^(tab|esc):/g, ""))),
    );
  expect(await english(), "the typing screen").toEqual([]);
  await page.keyboard.press("Backquote");
  await page.locator("header [data-progress] button").click();
  await expect(page.locator("#progress")).toBeVisible();
  expect(await english(), "the stats").toEqual([]);
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await page.keyboard.press("Alt+1");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  expect(await english(), "Basics").toEqual([]);
});

test("while you type nothing on the page dims or leaves", async ({ page }) => {
  await toLearn(page);
  // what the eye gets of the faintest of them: its own opacity times all its parents'
  const seen = (all: Locator) =>
    all.evaluateAll((els) =>
      Math.min(
        ...els.map((el) => {
          let o = 1;
          for (let at: Element | null = el; at; at = at.parentElement) o *= Number(getComputedStyle(at).opacity);
          return o;
        }),
      ),
    );
  await page.mouse.move(1, 1);
  await still(page);
  for (const c of (await untyped(page)).slice(0, 12)) {
    await page.keyboard.press(c === " " ? "Space" : c);
    await page.waitForTimeout(DELAY);
    for (const part of ["banner", "contentinfo"] as const)
      expect(await seen(page.getByRole(part).getByRole("button")), part).toBe(1);
    expect(await seen(page.locator(".board .cap.open .legend"))).toBe(1);
    await expect(page.locator(".at.aside")).toHaveCount(0);
  }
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

test("a click on the chart keeps the round pointed at, and the arrow keys go on from it", async ({ page }) => {
  await demoLearn(page);
  await page.keyboard.press("Backquote");
  const chart = page.getByRole("region", { name: "Learn Stats" }).getByRole("slider", { name: /round by round/i });
  const box = await chart.boundingBox();
  if (!box) throw new Error("no chart");
  await page.waitForTimeout(400); // the stats have come in
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  const last = Number(await chart.getAttribute("aria-valuemax"));
  await expect.poll(async () => Number(await chart.getAttribute("aria-valuenow"))).toBeLessThan(last);
  const at = Number(await chart.getAttribute("aria-valuenow"));
  await page.mouse.down();
  await page.mouse.up();
  await expect(chart).toHaveAttribute("aria-valuenow", `${at}`);
  await page.keyboard.press("ArrowLeft");
  await expect(chart).toHaveAttribute("aria-valuenow", `${at - 1}`);
});

test("a link clicked with the mouse keeps no focus: Tab still begins another round", async ({ page, context }) => {
  await context.route("https://github.com/**", (route) => route.fulfill({ body: "" }));
  await toPractice(page);
  const text = await page.locator("[data-text]").textContent();
  const [opened] = await Promise.all([
    page.waitForEvent("popup"),
    page.getByRole("link", { name: en["page.github"] }).click(),
  ]);
  await opened.close();
  await page.keyboard.press("Tab");
  await expect(page.locator("[data-text]")).not.toHaveText(text ?? "");
});

test("there is no caret while the server gives no text, and there is one once it does", async ({ page }) => {
  await keep(page, { checkedIn: true, screen: "practice" });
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
  for (const [i, c] of [...(await untyped(page)).slice(0, 90)].entries()) {
    await page.keyboard.press(c === " " ? "Space" : c);
    if (i % 30 === 20) {
      await page.keyboard.press("Control+Backspace");
      const word = await untyped(page);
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
  await answered(page);
  await page.goto("/");
  await page.getByRole("button", { name: "Reinforce", exact: true }).click();
  // a picked level starts a new round: go on only once the last one started is on the page
  let latest = "";
  page.on("response", (r) => {
    if (!r.url().endsWith("/api/practice/portion") || r.request().postDataJSON()?.start !== true) return;
    r.json().then(
      (body: Portions) => {
        latest = body.words[0]?.join(" ") ?? "";
      },
      () => {},
    );
  });
  const onPage = async () => {
    await expect(page.getByRole("region", { name: "Text to type" })).toHaveAttribute("aria-busy", "false");
    await expect.poll(async () => latest !== "" && (await untyped(page)).startsWith(latest)).toBe(true);
  };
  const miss = async () => {
    const c = (await untyped(page))[0] ?? "";
    await page.keyboard.press(c === "x" ? "q" : "x");
    await page.waitForTimeout(DELAY);
  };
  await pick(page, "top words: 500", "Mistakes: ≤2");
  await onPage();
  // under the limit the round goes on
  await miss();
  await miss();
  await expect(page.locator("[data-last-round]")).toHaveCount(0);
  // none allowed: the first mistake ends the round, a line beside its numbers says so, and it is saved as ended by its limit.
  // The settings are there only until a round's first key: Tab starts the round again, and they are back
  await page.keyboard.press("Tab");
  await pick(page, "Mistakes: 0");
  await onPage();
  await miss();
  await expect(page.locator("[data-last-round]")).toBeVisible();
  await expect(page.locator("[data-news]")).toHaveText(/^Mistake limit: [xq] for \w in \w+$/);
  await expect(bar(page)).toHaveAccessibleName(/Round settings$/);
  await expect
    .poll(async () => (await page.request.get("/api/export").then((r) => r.json())).rounds.at(-1))
    .toMatchObject({ difficulty: "master", struck: true, level: 2 });
});

test("Practice: a sprint ends when its time is up, and its speed is over all of that time", async ({ page }) => {
  test.slow(); // a whole round at a human pace, beside the other tests
  await answered(page);
  await page.goto("/");
  await page.getByRole("button", { name: "Reinforce", exact: true }).click();
  await pick(page, "Round: 15 seconds");
  await expect.poll(() => counter(page)).toMatch(/^15\b/);
  // half of it is typed, then nothing: up to the last key alone it would be twice the speed
  let typed = 0;
  while (Number.parseInt(await counter(page), 10) > 7) {
    await page.keyboard.press((await untyped(page))[0] ?? "a");
    typed++;
    await page.waitForTimeout(250);
  }
  await expect(page.locator("[data-last-round]")).toBeVisible({ timeout: 10_000 });
  await expect(page.locator("[data-last-round]")).toHaveText(`${Math.floor((typed / 5) * 4)}wpm100%`);
});

test("Practice: a round's length is one choice, words or a time, kept, and the round runs that long", async ({
  page,
}) => {
  await toPractice(page);
  await bar(page).click();
  const lengths = page.getByRole("region", { name: "Keyboard" }).getByRole("button", { name: /^Round: / });
  const names = () => lengths.evaluateAll((all) => all.map((el) => el.getAttribute("aria-label")));
  await expect
    .poll(names)
    .toEqual(["15 words", "30 words", "15 seconds", "30 seconds", "60 seconds"].map((n) => `Round: ${n}`));
  await expect(lengths.and(page.locator("[aria-pressed=true]"))).toHaveAccessibleName("Round: 30 words");
  await page.keyboard.press("Escape");
  await pick(page, "Round: 30 seconds");
  await expect.poll(() => counter(page)).toBe("30 s");
  await expect(page.getByRole("region", { name: "Text to type" })).toHaveAttribute("aria-busy", "false");
  // the first letter starts the clock at the time picked
  await page.keyboard.press((await untyped(page))[0] ?? "a");
  await expect.poll(() => counter(page)).toMatch(/^(30|29) s$/);
  await expect(bar(page)).toHaveText(/^\s*(30|29) s\s*$/);
  await page.reload();
  await expect.poll(() => counter(page)).toBe("30 s");
});

test("Practice: a sprint's seconds are written in the page's language", async ({ page }) => {
  await keep(page, { checkedIn: true, lang: "ru" });
  await page.goto("/");
  await page.getByRole("button", { name: "Отработка", exact: true }).click();
  await bar(page).click();
  await page.getByRole("button", { name: "Раунд: 15 секунд", exact: true }).click();
  await page.keyboard.press("Escape");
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
  await keep(page, { screen: "learn", checkedIn: true });
  await page.goto("/");
  await page.waitForTimeout(400);
  // no empty frame of a round with its counter and no text
  await expect(page.locator("section[aria-busy]")).toBeHidden();
  answer();
  await expect(letters(page).first()).toBeVisible();
  await expect(page.getByRole("region", { name: "Keyboard" })).toBeVisible();
});

test("a still moment is not announced, only that the typist is away is, and typing goes on", async ({ page }) => {
  test.slow(); // the message comes after 8 s of nothing
  await answered(page);
  await page.goto("/");
  await page.getByRole("button", { name: "Reinforce", exact: true }).click();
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
  await answered(page);
  await page.goto("/");
  await page.getByRole("button", { name: "Reinforce", exact: true }).click();
  await pick(page, "Round: 15 seconds");
  await expect.poll(() => counter(page)).toMatch(/^15\b/);
  for (let i = 0; i < 3; i++) await page.keyboard.press((await untyped(page))[0] ?? "a");
  await page.waitForTimeout(3500);
  expect(Number.parseInt(await counter(page), 10)).toBeLessThanOrEqual(12);
});

test("a sprint left for another window goes on from where it stood, not ended by the time away", async ({ page }) => {
  test.slow(); // longer away than the sprint
  await answered(page);
  await page.goto("/");
  await page.getByRole("button", { name: "Reinforce", exact: true }).click();
  await pick(page, "Round: 15 seconds");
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
  await answered(page);
  await page.goto("/");
  const easing = await page
    .getByRole("button", { name: "Learn", exact: true })
    .evaluate((b) => getComputedStyle(b).transitionTimingFunction);
  expect(easing.split("),")[0]).toContain("cubic-bezier(0.22, 1, 0.36, 1");
});

test("alt+k shows and hides the whole keyboard, as the button in the footer does", async ({ page }) => {
  await toLearn(page);
  const region = page.getByRole("region", { name: "Keyboard" });
  const button = page.getByRole("button", { name: /the keyboard$/ });
  await expect(button).toHaveAccessibleName("Hide the keyboard");
  await page.keyboard.press("Alt+k");
  await expect(region).toBeHidden();
  await expect(button).toHaveAccessibleName("Show the keyboard");
  await expect(button).toBeInViewport({ ratio: 1 });
  // nothing of the board is left on the page
  await expect
    .poll(() =>
      page
        .locator("[data-board] > *")
        .first()
        .evaluate((el) => getComputedStyle(el).opacity),
    )
    .toBe("0");
  await button.click();
  await expect(region).toBeVisible();
  await button.click();
  await expect(region).toBeHidden();
});

test("the caret glides along its line, appears at once on a new one, and moves with it as the text scrolls", async ({
  page,
}) => {
  await open(page, "practice", { level: 10 }); // of the commonest words thirty may fit in three lines, and nothing scrolls
  await expect(page.getByRole("region", { name: "Text to type" })).toHaveAttribute("aria-busy", "false");
  const caret = page.locator("[data-caret]");
  const motion = (el: Element) => {
    const s = getComputedStyle(el);
    return { property: s.transitionProperty, duration: s.transitionDuration, easing: s.transitionTimingFunction };
  };
  const glide = await caret.evaluate(motion);
  expect(glide.property).toBe("translate");
  expect(glide.duration).toBe("0.085s");
  expect(glide.easing).toMatch(/^linear\(0 0%, 0\.0281 5%, .*, 0\.5 50%, .*, 0\.9719 95%, 1 100%\)$/);
  // after each key: which transitions it started, and the line of the letter to type. The page writes down what starts:
  // on a busy machine a glide is over before the test could look at it
  await page.evaluate(() => {
    const started: string[] = [];
    document.addEventListener("transitionrun", ({ target }) => {
      if (target instanceof Element) started.push(target.matches("[data-caret]") ? "caret" : target.className);
    });
    Object.assign(window, { started });
  });
  const press = async (key: string) => {
    await page.evaluate(() => Reflect.get(window, "started").splice(0));
    await page.keyboard.press(key === " " ? "Space" : key);
    return page.evaluate(async () => {
      // it starts with the first frame after the key, and is said with the next one
      for (let i = 0; i < 3; i++) await new Promise((drawn) => requestAnimationFrame(drawn));
      const started: string[] = Reflect.get(window, "started");
      const letter = document.querySelector<HTMLElement>("[data-text] > span[data-m='0']");
      return {
        glides: started.includes("caret"),
        scrolls: started.some((of) => /\bslide\b/.test(of)),
        line: Math.floor((letter?.offsetTop ?? 0) / 57),
      };
    });
  };
  const tops = () =>
    page.$$eval("[data-text] > span[data-m]", (all) =>
      all.map((el) => ({ top: (el as HTMLElement).offsetTop, typed: el.getAttribute("data-m") !== "0" })),
    );
  const lines = async () => new Set((await tops()).map((l) => l.top)).size;
  /** crosses: the next letter is the last one of its line */
  const crosses = async () => {
    const all = await tops();
    const next = all.findIndex((l) => !l.typed);
    return all[next + 1]?.top !== all[next]?.top;
  };
  let line = 0;
  const letters = await untyped(page);
  for (const c of letters.slice(0, 100)) {
    // the words after the first ones are asked for as those are typed. The text scrolls to show the line after the one
    // typed, so that line has to be there first: the server may be slow with it
    if (line === 1 && (await crosses())) await expect.poll(lines).toBeGreaterThan(3);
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
  await answered(page);
  await page.goto("/");
  await page.getByRole("button", { name: "Learn", exact: true }).click();
  await page.evaluate(() => window.dispatchEvent(new KeyboardEvent("keydown", { key: "ё", code: "Backquote" })));
  await expect(page.getByRole("region", { name: "Learn Stats" })).toBeVisible();
  await expect(page.locator("[data-toasts] > *")).toHaveCount(0); // the stats key, not a letter of another layout
  await page.keyboard.press("Escape");
  await expect(page.getByRole("region", { name: "Learn Stats" })).toBeHidden();
});

test("a double click opens what a click opens, and does not close it again", async ({ page }) => {
  await page.setViewportSize({ width: 1320, height: 660 });
  await answered(page);
  await page.goto("/");
  await page.getByRole("button", { name: "Learn", exact: true }).click();
  await page.waitForTimeout(700);
  const button = page.getByRole("button", { name: "Stats", exact: true });
  const before = await button.getAttribute("aria-pressed");
  await button.dblclick();
  await page.waitForTimeout(700); // the page would have changed back by now
  expect(await button.getAttribute("aria-pressed")).not.toBe(before);
  await button.click();
  await expect(button).toHaveAttribute("aria-pressed", before ?? "");
  await page.waitForTimeout(700);
  // the keyboard's button says what a click does next instead
  await page.getByRole("button", { name: "Hide the keyboard" }).dblclick();
  await page.waitForTimeout(700);
  await page.getByRole("button", { name: "Show the keyboard" }).click();
  await expect(page.getByRole("button", { name: "Hide the keyboard" })).toBeVisible();
  await page.waitForTimeout(700);
  await page.getByRole("button", { name: "Stats", exact: true }).click();
  const more = page.locator("[aria-controls=progress]");
  await more.dblclick();
  await expect(more).toHaveAttribute("aria-expanded", "true");
});

test("the stats' data can be exported, imported and started over; Learn started over is counted in its stats", async ({
  page,
}) => {
  await opensLetter(page, ""); // its card would hold the stats back
  await toLearn(page);
  await typeRound(page);
  await page.keyboard.press("Backquote");
  await expect(page.locator("[data-numbers]")).toBeVisible();
  const data = await progress(page);
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    data.getByRole("button", { name: "Save to a file" }).click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/^typetrain-.*\.json$/);
  await expect(data).toHaveCount(0);
  // import from the keyboard; listen first, as the browser gives a file dialog to a listener only once it is set up
  const chooser = page.waitForEvent("filechooser");
  const opener = page.getByRole("button", { name: "Your data", exact: true });
  await opener.focus();
  await page.keyboard.press("Enter");
  await expect(data).toBeVisible();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  await expect(data.getByRole("button", { name: "Load from a file" })).toBeFocused();
  await page.keyboard.press("Enter");
  await chooser;
  await page.keyboard.press("Escape");
  await expect(data).toHaveCount(0);
  await expect(opener).toBeFocused();
  // the reset: the panel says what each way erases, and a click on one is the yes
  const panel = await openReset(page);
  await expect(panel.getByText("can't undo").first()).toBeVisible();
  await panel.getByRole("button", { name: "Reset Learn" }).click();
  await expect(panel).toHaveCount(0);
  const stats = await page.request.get("/api/learn/stats").then((r) => r.json());
  expect(stats.history.count).toBe(0);
  // the restart is counted, and the space bar, which counts the letters, says so when it is pointed at
  await page.locator('[data-key=" "]').hover();
  await expect(page.getByRole("region", { name: "Learn Stats" }).getByText("reset once")).toBeVisible();
});

test("replacing the data (Reset Learn) starts a new round from it", async ({ page }) => {
  await answered(page);
  await page.goto("/");
  await bring(page);
  await page.reload();
  await page.getByRole("button", { name: "Learn", exact: true }).click();
  const text = page.getByRole("region", { name: "Text to type" });
  await expect(text).toHaveAttribute("aria-busy", "false");
  await (await openReset(page)).getByRole("button", { name: "Reset Learn" }).click();
  await expect(page.getByRole("dialog", { name: "Reset" })).toHaveCount(0);
  await expect(page.getByText("Learn has been reset.")).toBeVisible();
  const stats = await page.request.get("/api/learn/stats").then((r) => r.json());
  const open = new Set<string>(
    stats.letters.filter((l: { open: boolean }) => l.open).map((l: { char: string }) => l.char),
  );
  // the round in front of you uses only the letters open now, not the ones of before the restart
  await expect(text).toHaveAttribute("aria-busy", "false");
  await expect.poll(async () => [...(await untyped(page))].filter((c) => c.trim() && !open.has(c)).join("")).toBe("");
});

test("an import over rounds you have asks before it replaces them", async ({ page, browser }) => {
  // a backup with no rounds: what a new device exports
  const fresh = await browser.newContext();
  const empty = await (await fresh.request.get(`${test.info().project.use.baseURL}/api/export`)).text();
  await fresh.close();
  await answered(page);
  await page.goto("/");
  await bring(page);
  const rounds = async () => (await page.request.get("/api/export").then((r) => r.json())).rounds.length;
  const mine = await rounds();
  await page.reload();
  await page.getByRole("button", { name: "Learn", exact: true }).click();
  await page.keyboard.press("Backquote");
  const backup = page.locator("[data-progress] input[type=file]");
  const question = page.getByRole("alertdialog", { name: "Load from a file" });
  // another app's JSON is no backup, not even with a "progress" of its own: said at once, nothing asked or replaced
  const other = Buffer.from('{"name":"my-app","progress":{"done":12,"of":40}}');
  const foreign = { name: "package.json", mimeType: "application/json", buffer: other };
  await backup.setInputFiles(foreign);
  await expect(page.getByText("isn't a typetrain file")).toBeVisible();
  await expect(question).toHaveCount(0);
  expect(await rounds()).toBe(mine);
  const file = { name: "backup.json", mimeType: "application/json", buffer: Buffer.from(empty) };
  await backup.setInputFiles(file);
  await expect(question.getByText(`${mine} rounds`)).toBeVisible();
  await question.getByRole("button", { name: "Cancel" }).click();
  expect(await rounds()).toBe(mine);
  await backup.setInputFiles(file);
  await expect(question.getByText(`${mine} rounds`)).toBeVisible();
  await question.getByRole("button", { name: "Replace" }).click();
  await expect.poll(rounds).toBe(0);
});

test("an import asks about the rounds typed in another window since the page was opened, and with no answer replaces nothing", async ({
  page,
}) => {
  await answered(page);
  await page.goto("/");
  await page.getByRole("button", { name: "Learn", exact: true }).click();
  await page.keyboard.press("Backquote");
  await expect(page.getByText("Finish a round and the numbers show up")).toBeVisible();
  await bring(page);
  const rounds = async () => (await page.request.get("/api/export").then((r) => r.json())).rounds.length;
  const mine = await rounds();
  const pick = () =>
    page.locator("[data-progress] input[type=file]").setInputFiles({
      name: "backup.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify({ ...JSON.parse(demo()), rounds: [] })),
    });
  // the count does not come: nothing is asked with a wrong number, and nothing is replaced
  await page.route("**/api/practice/stats?*", (route) => route.abort());
  await pick();
  await expect(page.getByText("The server is daydreaming")).toBeVisible();
  expect(await rounds()).toBe(mine);
  await page.unroute("**/api/practice/stats?*");
  await pick();
  await expect(page.getByRole("alertdialog", { name: "Load from a file" })).toContainText(`${mine} rounds`);
  expect(await rounds()).toBe(mine);
});

test("the import's question has the focus and the keys, Escape is a no, and what fails is named for what it is", async ({
  page,
}) => {
  await answered(page);
  await page.goto("/");
  await bring(page);
  await page.reload();
  await page.getByRole("button", { name: "Learn", exact: true }).click();
  await page.keyboard.press("Backquote");
  const pick = () =>
    page
      .locator("[data-progress] input[type=file]")
      .setInputFiles({ name: "backup.json", mimeType: "application/json", buffer: Buffer.from(demo()) });
  const question = page.getByRole("alertdialog", { name: "Load from a file" });
  await pick();
  await expect(question).toHaveAccessibleDescription(/This will replace your \d+ rounds/);
  await expect(question.getByRole("button", { name: "Cancel" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(question.getByRole("button", { name: "Replace" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(question).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Your data", exact: true })).toBeFocused(); // the stats are still open

  // the server fails: the file is not blamed
  const wrong = page.getByText("isn't a typetrain file");
  await page.route("**/api/import", (route) => route.fulfill({ status: 500, json: { error: "internal error" } }));
  await pick();
  await question.getByRole("button", { name: "Replace" }).click();
  await expect(page.getByText("The server is daydreaming")).toBeVisible();
  await expect(wrong).toHaveCount(0);
  await page.unroute("**/api/import");

  // the file is in and only the stats after it do not come: it is loaded
  await pick();
  await expect(question).toBeVisible();
  await page.route("**/api/*/stats?*", (route) => route.abort());
  await question.getByRole("button", { name: "Replace" }).click();
  await expect(page.getByText(/Loaded \d+ rounds\./)).toBeVisible();
  await expect(wrong).toHaveCount(0);
});

test("a slow start says that the page is loading, where the text will be", async ({ page }) => {
  await answered(page);
  let answer = () => {};
  const held = new Promise<void>((resolve) => (answer = resolve));
  await page.route("**/api/**", async (route) => {
    await held;
    await route.continue();
  });
  await page.goto("/");
  await expect(page.getByRole("main").getByText("Loading…")).toBeVisible();
  answer();
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByText("Loading…")).toHaveCount(0);
});

test("the stats count over every round, not over the last ones on the chart", async ({ page }) => {
  await answered(page);
  await page.goto("/");
  const keys = [..."the"].map((char) => ({ char, errors: 0, ms: 200 }));
  const round = (wpm: number, at: number) => ({
    ...{ mode: "practice", level: 1, length: "words-30", wpm, accuracy: 97, chars: 3, keys },
    finishedAt: new Date(at).toISOString(),
  });
  const now = Date.now();
  // the chart has the last thousand
  const rounds = [
    round(90, now - 9 * 86_400_000),
    ...Array.from({ length: 1000 }, (_, n) => round(40 + (n % 10), now)),
  ];
  await bring(page, { progress: {}, rounds });
  await page.reload();
  await page.getByRole("button", { name: "Reinforce", exact: true }).click();
  await page.keyboard.press("Backquote");
  const stats = page.getByRole("region", { name: "Reinforce Stats" });
  await expect(stats).toContainText("1001 rounds in all, 1000 today");
  await expect(stats).toContainText("best 90");
  // that round is not on the chart: no round there has the ring, and the name of it none either
  const ring = stats.locator("[data-ring]");
  await expect(ring).toHaveCount(0);

  // a round as fast as the record is the newest one: it has the ring, and the name of the ring says so
  const tie = [...rounds, round(90, now)];
  await bring(page, { progress: {}, rounds: tie });
  await page.reload();
  await page.keyboard.press("Backquote");
  await expect(stats).toContainText("1002 rounds in all, 1001 today");
  await expect(ring).toHaveCount(2);
});

test("a tab that comes back to the front shows the rounds another one saved", async ({ page }) => {
  await answered(page);
  await page.goto("/");
  await page.getByRole("button", { name: "Learn", exact: true }).click();
  await expect(page.getByRole("region", { name: "Text to type" })).toHaveAttribute("aria-busy", "false");
  await page.keyboard.press("Backquote");
  await expect(page.getByText("Finish a round and the numbers show up")).toBeVisible();
  await bring(page);
  // a headless page is always in front: only the event of coming back to it
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await expect(page.getByText("Finish a round and the numbers show up")).toHaveCount(0);
});

test("a session that ends mid-round: the round is kept for a new guest, and the page says so", async ({
  page,
  context,
}) => {
  test.slow(); // a whole round at a human pace, beside the other tests
  await answered(page);
  await page.goto("/");
  await bring(page);
  await page.reload();
  await page.getByRole("button", { name: "Reinforce", exact: true }).click();
  await expect(page.getByRole("region", { name: "Text to type" })).toHaveAttribute("aria-busy", "false");
  await page.keyboard.press((await untyped(page))[0] ?? "a");
  await context.clearCookies(); // the guest cookie expires, or is cleared, mid-round
  // the next call to the server finds no cookie: the page says so at once, and the round goes on
  const said = page.getByText("New session", { exact: false });
  for (let i = 0; i < 300 && !(await said.count()); i++) await page.keyboard.press((await untyped(page))[0] ?? "a");
  await expect(said).toBeVisible();
  await typeRound(page);
  await expect(page.locator("[data-last-round]")).toBeVisible();
  // the whole page is the new guest's: Learn has no rounds, not the old guest's
  await page.keyboard.press("Alt+2");
  await page.keyboard.press("Backquote");
  await expect(page.getByText("Finish a round and the numbers show up")).toBeVisible();
});

test("a round whose next words do not come ends with what is typed and is saved, not stuck at its text's end", async ({
  page,
}) => {
  test.slow(); // a whole round at a human pace, beside the other tests
  await opensLetter(page, ""); // a clean first round can open one, and its card takes the numbers' place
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

test("after a round the stats show the pairs the next one brings more of on their keys, as the server names them", async ({
  page,
}) => {
  test.slow(); // a whole round at a human pace, beside the other tests
  let pairs = [{ pair: "ou", cost: 400 }];
  await namePairs(page, () => pairs);
  await toPractice(page);
  pairs = [
    { pair: "th", cost: 420 },
    { pair: "er", cost: 380 },
  ];
  await typeRound(page);
  await expect(page.locator("[data-last-round]")).toBeVisible();
  await page.keyboard.press("Backquote");
  await page.mouse.move(1, 1);
  // each on the key it ends on, with nothing pointed at, and the row above says what the mark means
  await expect(page.locator('[data-key="h"] ~ .pair')).toContainText("th");
  await expect(page.locator('[data-key="r"] ~ .pair')).toContainText("er");
  await expect(page.locator("[data-key] ~ .pair")).toHaveCount(2);
  await expect(page.getByRole("region", { name: "Reinforce Stats" }).getByText("weak pairs")).toBeVisible();
});

test("a slow connection: a round's end says it is saving until its result comes", async ({ page }) => {
  test.slow(); // a whole round at a human pace, beside the other tests
  await page.route("**/api/practice/results", async (route) => {
    await new Promise((r) => setTimeout(r, 2000)); // the answer two seconds away
    await route.continue();
  });
  await answered(page);
  await page.goto("/");
  await page.getByRole("button", { name: "Reinforce", exact: true }).click();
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
  await answered(page);
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Stats", exact: true })).toBeHidden(); // Basics has no stats
  await page.getByRole("button", { name: "Reinforce", exact: true }).click();
  await page.getByRole("button", { name: "Stats", exact: true }).click();
  await expect(page.getByRole("region", { name: "Reinforce Stats" })).toBeVisible();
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
    ["Alt+3", "Reinforce"],
    ["Alt+4", "Reinforce"], // no fourth mode: nothing changes
    ["Alt+1", "Basics"],
    ["Alt+2", "Learn"],
  ] as const) {
    await page.keyboard.press(key);
    await open(name);
  }
  await expect(page.getByRole("navigation", { name: "Modes" }).getByRole("button")).toHaveCount(3);
  await expect(page.getByRole("button", { name: "Learn", exact: true })).toHaveAttribute("aria-keyshortcuts", "Alt+2");
});

test("the language is one button that goes on to the next one, and the choice stays", async ({ page }) => {
  await answered(page);
  await page.goto("/");
  await page.getByRole("button", { name: "Language: en, English" }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "pl");
  // the page speaks Polish now, without being drawn again, and still after a reload
  await expect(page.getByRole("button", { name: "Podstawy", exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { name: pl["basics.name.hands"], exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Język: pl, Polski" }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "ru");
  await page.getByRole("button", { name: "Язык: ru, Русский" }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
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
    await answered(page);
    await page.goto("/");
    await expect(page.getByText("typetrain needs real keys.", { exact: false })).toBeVisible();
    await expect(page.locator(".kbd:visible")).toHaveCount(0);
  });

  test("with no keyboard there is no round to type, and nothing to press", async ({ page }) => {
    await keep(page, { screen: "learn", checkedIn: true });
    await page.goto("/");
    await expect(page.getByText("typetrain needs real keys.", { exact: false })).toBeVisible();
    await expect(page.getByRole("heading", { name: "typetrain" })).toBeVisible();
    await expect(page.getByRole("region", { name: "Text to type" })).toHaveCount(0);
    await expect(page.getByRole("button")).toHaveCount(0);
  });

  test("a key pressed on a connected keyboard brings the round, and is not typed into it", async ({ page }) => {
    await keep(page, { screen: "learn", checkedIn: true });
    await page.goto("/");
    await expect(page.getByText("typetrain needs real keys.", { exact: false })).toBeVisible();
    await page.keyboard.press("x");
    const text = page.getByRole("region", { name: "Text to type" });
    await expect(text).toHaveAttribute("aria-busy", "false");
    await expect(page.getByText("typetrain needs real keys.", { exact: false })).toHaveCount(0);
    await expect(page.locator("[data-text] > span.text-ink, [data-text] > span.text-bad")).toHaveCount(0);
  });

  test("the count of a round stands in one place: over the text upright, on the space bar with the phone on its side", async ({
    page,
  }) => {
    await keep(page, { screen: "learn", checkedIn: true });
    await page.goto("/");
    await page.keyboard.press("x"); // a keyboard is connected
    await expect(page.getByRole("region", { name: "Text to type" })).toHaveAttribute("aria-busy", "false");
    const over = page.locator("[data-count]");
    const onSpace = page.locator('[data-key=" "] .legend');
    await expect(over).toHaveText("0 / 30 words");
    await expect(over).toBeVisible();
    await expect(onSpace).toBeHidden();
    await page.keyboard.press((await untyped(page))[0] ?? "a"); // until then the space bar says what the round is for
    await page.setViewportSize({ width: 844, height: 390 });
    await expect(onSpace).toHaveText("0 / 30 words");
    await expect(onSpace).toBeVisible();
    await expect(over).toBeHidden();
  });
});

test.describe("on a phone on its side, or a tablet", () => {
  test.use({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true });
  const NEEDS = "typetrain needs real keys.";

  test("the phone's page stays, and the tablet, which has room for a round, says it when the text is tapped", async ({
    page,
  }) => {
    await keep(page, { screen: "learn", checkedIn: true });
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

test("on a computer the page says nothing about a keyboard", async ({ page }) => {
  await answered(page);
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByText("typetrain needs real keys.", { exact: false })).toBeHidden();
});

test("a round in progress waits in its mode while another mode is open", async ({ page }) => {
  await toLearn(page);
  const text = () => page.$$eval("[data-text] > span[data-m]", (s) => s.map((e) => e.textContent).join(""));
  const typedHere = () => page.locator("[data-text] > span.text-ink").count();
  const before = await text();
  for (const ch of before.slice(0, 8)) await page.keyboard.press(ch === " " ? "Space" : ch);
  await expect.poll(typedHere).toBe(8);
  await page.keyboard.press("Alt+3");
  await expect(bar(page)).toHaveAccessibleName(/Round settings$/);
  await page.keyboard.press("Alt+2");
  // the typist left it, and has not fallen asleep over it
  await expect(page.getByText("Your round is safe — just keep typing.", { exact: true })).toBeVisible();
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
    await keep(page, { screen: "learn", checkedIn: true });
    await page.goto("/");
    await expect(page.getByRole("region", { name: "Text to type" })).toHaveAttribute("aria-busy", "false");
    await page.waitForTimeout(400);
    // the letter's size as set, times any CSS zoom over it, not its box: the box is the font's, and the fallback shown
    // while the font loads has another one
    const size = await page.evaluate(() => {
      const text = document.querySelector<HTMLElement>("[data-text]");
      const letter = text?.querySelector("span[data-m]");
      const nav = document.querySelector("header nav button");
      const zoomed = text ? text.getBoundingClientRect().width / text.offsetWidth : 0;
      return {
        letter: letter ? parseFloat(getComputedStyle(letter).fontSize) * zoomed : 0,
        nav: nav ? parseFloat(getComputedStyle(nav).fontSize) : 0,
      };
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
  // rounds to export and reset: neither is offered before any round
  await bring(page);
  await page.reload();
  await expect(page.getByRole("region", { name: "Text to type" })).toHaveAttribute("aria-busy", "false");
  await page.keyboard.press("Backquote");
  await page.route("**/api/**", (route) => route.fulfill({ status: 500, json: { error: "internal error" } }));
  await (await progress(page)).getByRole("button", { name: "Save to a file" }).click();
  await expect(said).toBeVisible();
  await page.waitForTimeout(5500);
  await page.keyboard.press("Shift");
  await expect(said).toHaveCount(0);
  await (await openReset(page)).getByRole("button", { name: "Reset all" }).click();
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
  const word = ((await untyped(page)).split(" ")[0] ?? "").slice(0, 3);
  for (const c of word) await page.keyboard.press(c);
  await expect(page.locator("[data-text] > span[data-m='1']")).toHaveCount(word.length);
  await page.keyboard.press("Alt+Backspace"); // the Mac's word back, as Ctrl+Backspace is elsewhere
  await expect(page.locator("[data-text] > span[data-m='1']")).toHaveCount(0);

  await page.getByRole("button", { name: "Basics", exact: true }).click();
  await expect(lesson(page)).toBeVisible();
  // a key held down repeats: only its first press counts, even where the round wants that key next
  const keys = await asked(page);
  await page.keyboard.press(keys[0] ?? "f");
  const again = keys[1] ?? "j";
  await page.evaluate(
    ([key, code]) => window.dispatchEvent(new KeyboardEvent("keydown", { key, code, repeat: true, bubbles: true })),
    [again, `Key${again.toUpperCase()}`],
  );
  await expect(page.locator(".path .key.past")).toHaveCount(1);
});

test("the first visit's question marks no mode open in the header: none is chosen yet", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: QUESTION })).toBeVisible();
  const modes = page.getByRole("navigation", { name: "Modes" });
  await expect(modes.locator("[aria-current]")).toHaveCount(0);
  await expect(modes.locator("button.chosen")).toHaveCount(0);
});

/** demoLearn opens Learn on the demo's rounds: letters typed, one of them in work. */
async function demoLearn(page: Page, data?: unknown) {
  await answered(page);
  await page.goto("/");
  await bring(page, data);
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

test("the key to press stands out from the board on the dark page and on the light one", async ({ page }) => {
  await demoLearn(page);
  const lit = page.locator("[data-key].now");
  await expect(lit).toHaveCount(1);
  const contrast = () =>
    lit.evaluate((el) => {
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
      // its face, or on the light page its side under it
      const [face = 0, side = 0, tray = 0] = [
        el.querySelector(".face"),
        el.querySelector(".rail"),
        el.closest(".board"),
      ].map((of) => light(of ? getComputedStyle(of).backgroundColor : ""));
      const to = (one: number) => Math.max(one, tray) / Math.min(one, tray);
      return Math.max(to(face), to(side));
    });
  expect(await contrast(), "dark").toBeGreaterThanOrEqual(3);
  await page.getByRole("button", { name: /theme$/ }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await expect.poll(contrast, "light").toBeGreaterThanOrEqual(3);
});

test("a new letter's card comes in above the board, which stands still", async ({ page }) => {
  test.slow(); // a whole round at a human pace, beside the other tests
  await opensLetter(page);
  await keep(page, { checkedIn: true, screen: "learn" });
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

test("the board has no handle where it is needed, and the button of the stats stays under the pointer that pressed it", async ({
  page,
}) => {
  const button = page.getByRole("button", { name: /the keyboard$/ });
  await page.goto("/");
  await expect(page.getByRole("heading", { name: QUESTION })).toBeVisible();
  await expect(button).toHaveCount(0);
  await page.keyboard.press("3");
  await expect(page.getByRole("region", { name: "Text to type" })).toHaveAttribute("aria-busy", "false");
  await expect(button).toBeVisible();
  const beside = page.getByRole("banner").getByRole("button", { name: "Stats" });
  const place = await beside.boundingBox();
  await beside.click();
  await expect(page.getByRole("region", { name: /Stats/ })).toBeVisible();
  await expect(button).toHaveCount(0);
  expect(await beside.boundingBox()).toEqual(place);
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

test("only what applies is offered with the data: no saving before any round, and no erasing", async ({ page }) => {
  await answered(page);
  await page.goto("/");
  await page.getByRole("button", { name: "Learn", exact: true }).click();
  await page.keyboard.press("Backquote");
  const data = await progress(page);
  await expect(data.getByRole("button")).toHaveText(["Load from a file"]);
  await bring(page);
  await page.reload();
  await page.keyboard.press("Backquote");
  await progress(page);
  await expect(data.getByRole("button")).toHaveText(["Save to a file", "Load from a file"]);
});

test("the words of the space bar keep their size when the countdown starts", async ({ page }) => {
  await answered(page);
  await page.goto("/");
  await page.getByRole("button", { name: "Reinforce", exact: true }).click();
  await pick(page, "Round: 15 seconds");
  const size = () =>
    bar(page)
      .locator(".legend")
      .evaluate((el) => getComputedStyle(el).fontSize);
  const before = await size();
  await page.keyboard.press((await untyped(page))[0] ?? "a");
  await expect(bar(page)).toHaveText(/^\s*1\d s\s*$/);
  expect(await size()).toBe(before);
});

test("the last round's line in the stats names the word nearest the pointer in the row above it", async ({ page }) => {
  test.slow(); // a whole round at a human pace, beside the other tests
  await answered(page);
  await page.goto("/");
  await page.getByRole("button", { name: "Reinforce", exact: true }).click();
  await expect(page.getByRole("region", { name: "Text to type" })).toHaveAttribute("aria-busy", "false");
  await typeRound(page);
  await page.keyboard.press("Backquote");
  const result = page.locator("[data-numbers]");
  const chart = result.locator("[data-plot]");
  const box = await chart.boundingBox();
  if (!box) throw new Error("no chart");
  const said = page.locator(".named").first();
  await expect(said).toHaveText("last round · speed");
  // a third of the way in and low down: on no mark. The word has the place of the round's name, and covers nothing
  await page.mouse.move(box.x + box.width / 3, box.y + box.height - 2);
  await expect(said).toHaveText(/^[a-z]+\s?\d+ wpm$/);
  await expect(result.locator("[data-point]")).toHaveCount(0);
  await page.mouse.move(1, 1);
  await expect(said).toHaveText("last round · speed");
});

test("the controls of the header look alike under the mouse, and so do the ones of the footer", async ({ page }) => {
  await answered(page);
  await page.goto("/");
  await page.getByRole("button", { name: "Reinforce", exact: true }).click();
  await expect(page.getByRole("region", { name: "Text to type" })).toHaveAttribute("aria-busy", "false");
  const look = async (loc: ReturnType<Page["locator"]>) => {
    await loc.hover();
    await page.waitForTimeout(200); // the colours ease in
    return loc.evaluate((el) => {
      const { color, backgroundColor, translate } = getComputedStyle(el);
      return [color, backgroundColor, translate].join(" / ");
    });
  };
  const footer = page.getByRole("contentinfo");
  const same = async (all: ReturnType<Page["locator"]>[]) => {
    const seen: string[] = [];
    for (const one of all) seen.push(await look(one));
    expect(new Set(seen).size, seen.join(" | ")).toBe(1);
    return seen[0] ?? "";
  };
  await same([
    page.getByRole("navigation", { name: "Modes" }).getByRole("button", { name: "Learn", exact: true }),
    page.getByRole("banner").getByRole("button", { name: "Settings", exact: true }),
    page.getByRole("banner").getByRole("button", { name: "Stats", exact: true }),
  ]);
  const all = [
    footer.getByRole("link"),
    ...(await footer.getByRole("button").and(page.locator(":not([data-reset] *)")).all()),
  ];
  const rest = await all[0]?.evaluate((el) => getComputedStyle(el).color);
  expect(await same(all)).not.toContain(rest);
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
            e.target instanceof Element && e.target.querySelector(":scope > section[aria-label='Learn Stats' i]");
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
  for (const name of ["Reinforce", "Learn"]) {
    await modes.getByRole("button", { name, exact: true }).hover();
    await expect(page.getByRole("tooltip")).toHaveCSS("opacity", "1");
    await page.mouse.move(5, 5);
    await expect(page.locator("#tip")).toHaveCSS("opacity", "0");
    await expect(page.getByRole("tooltip")).toHaveCount(0); // gone for a screen reader too
  }
  const fades = await page.evaluate(() => (window as unknown as { fades: number[] }).fades);
  expect(fades.length).toBeGreaterThanOrEqual(2);
  expect(
    fades.every((n) => n > 0),
    fades.join(" "),
  ).toBe(true);
});

test("a new theme fades in as one picture: nothing in it eases from the old colours", async ({ page }) => {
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
  await page.getByRole("button", { name: /theme$/ }).focus();
  await expect.poll(transitions).toEqual([]); // the board has filled its keys, and the tip has come
  await page.keyboard.press("Enter");
  expect(await transitions()).toEqual([]);
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await expect(page.locator("html")).not.toHaveClass(/vt-/); // the theme has faded in
});

// the light of the whole screen changes with the theme: fast, that is a flash
for (const reducedMotion of ["no-preference", "reduce"] as const)
  test(`a new theme fades in evenly, and no click cuts it short (motion: ${reducedMotion})`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion });
    await keep(page, { checkedIn: true, screen: "practice", theme: "dark" });
    await page.goto("/");
    await expect(page.getByRole("region", { name: "Text to type" })).toHaveAttribute("aria-busy", "false");
    const learn = await page.getByRole("button", { name: "Learn", exact: true }).boundingBox();
    const fade = page.evaluate(async () => {
      const frame = () => new Promise((r) => requestAnimationFrame(r));
      const find = () =>
        document
          .getAnimations()
          .map((a) => a.effect as KeyframeEffect)
          .find((e) => e.pseudoElement === "::view-transition-new(root)");
      const from = performance.now();
      while (!find() && performance.now() - from < 2000) await frame();
      const effect = find();
      const start = performance.now();
      while (find()) await frame();
      const props = effect?.getKeyframes().flatMap((k) => Object.keys(k)) ?? [];
      return {
        lasts: performance.now() - start,
        easing: effect?.getKeyframes()[0]?.easing,
        moves: props.includes("clipPath"),
      };
    });
    await page.getByRole("button", { name: /theme$/ }).click();
    await page.waitForTimeout(80);
    await page.mouse.click((learn?.x ?? 0) + 10, (learn?.y ?? 0) + 10);
    const { lasts, easing, moves } = await fade;
    expect(lasts).toBeGreaterThan(150);
    expect(lasts).toBeLessThan(600);
    expect(easing).toBe("linear");
    expect(moves).toBe(false);
    // the click was meant for a button, and it gets there
    await expect.poll(() => page.evaluate(() => localStorage.getItem("tt.screen"))).toBe('"learn"');
  });

test("a new letter's card waits for a key: no countdown starts the round by itself", async ({ page }) => {
  test.slow(); // a whole round at a human pace, beside the other tests
  await opensLetter(page);
  await keep(page, { checkedIn: true, screen: "learn" });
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

test("Learn's board says in words what its letter in work is for, on its key and before a round on the space bar, which then counts the round", async ({
  page,
}) => {
  await toLearn(page);
  // before the first round no letter is newer than another: the space bar speaks of them all, a key of its own letter
  await expect(bar(page)).toHaveAccessibleName("6 letters to start with. Bring each to 95% accuracy");
  const work = page.locator("[data-key].work");
  await expect(work).toHaveCount(1);
  const about = async (said: string) => {
    await page.mouse.move(1, 1);
    await work.hover();
    await expect(page.locator("#tip")).toHaveText(said);
  };
  await about("6 letters to start with. Bring each to 95% accuracy.");
  // later the newest letter opens the next at the mark, and any other takes the rounds until it reaches it
  await bring(page);
  await page.reload();
  await page.getByRole("button", { name: "Learn", exact: true }).click();
  await expect(bar(page)).toHaveAccessibleName(/accuracy/);
  const stats: LearnStats = await page.request.get("/api/learn/stats").then((r) => r.json());
  const l = ((await work.getAttribute("data-key")) ?? "").toUpperCase();
  const next = stats.letters[stats.unlocked]?.char.toUpperCase() ?? "";
  const m = stats.mastery;
  await expect(bar(page)).toHaveAccessibleName(
    new RegExp(`^${l}: \\d+% accuracy\\. (${next} opens at ${m}%|Rounds focus on it until ${m}%)$`),
  );
  const said = (await bar(page).locator(".legend").textContent()) ?? "";
  await expect(bar(page)).toHaveAccessibleName(said.trim());
  await about(`${said.trim()}.`);
  await page.keyboard.press((await untyped(page))[0] ?? "a");
  await expect(bar(page)).toHaveAccessibleName("0 / 30 words");
});

test("the panels of the data and the reset go with Esc or a click elsewhere, the data's with a key typed too, and erase nothing", async ({
  page,
}) => {
  await answered(page);
  await page.goto("/");
  await bring(page);
  const before = (await page.request.get("/api/export").then((r) => r.json())).rounds.length;
  await page.reload();
  await page.getByRole("button", { name: "Learn", exact: true }).click();
  const text = page.getByRole("region", { name: "Text to type" });
  await expect(text).toHaveAttribute("aria-busy", "false");
  await page.keyboard.press("Backquote");
  const stats = page.getByRole("region", { name: "Learn Stats" });
  await expect(stats).toBeVisible();
  for (const open of [progress, openReset]) {
    const panel = await open(page);
    await expect(panel).toBeVisible();
    // the first Esc is the panel's, not the stats' it stands over
    await page.keyboard.press("Escape");
    await expect(panel).toHaveCount(0);
    await expect(stats).toBeVisible();
    await open(page);
    await page.locator("[data-numbers]").click();
    await expect(panel).toHaveCount(0);
  }
  const panel = await progress(page);
  await page.keyboard.press("e"); // and the key goes on to the stats
  await expect(panel).toHaveCount(0);
  await expect(page.locator('[data-letter="e"]')).toBeVisible();
  expect((await page.request.get("/api/export").then((r) => r.json())).rounds.length).toBe(before);
});

test("the reset is a red word in the footer of every mode once there are rounds, and says what it erased", async ({
  page,
}) => {
  await answered(page);
  await page.goto("/");
  const word = page.getByRole("contentinfo").getByRole("button", { name: "Reset", exact: true });
  const rounds = async () => (await page.request.get("/api/export").then((r) => r.json())).rounds.length;
  await expect(page.getByRole("button", { name: "Basics", exact: true })).toHaveAttribute("aria-current", "page");
  await expect(word).toHaveCount(0); // nothing to erase
  await bring(page);
  await page.reload();
  for (const mode of ["Learn", "Reinforce", "Basics"]) {
    await page.getByRole("button", { name: mode, exact: true }).click();
    await expect(word, mode).toBeVisible();
    await expect(word, mode).toHaveCSS("color", "rgb(248, 96, 94)");
  }
  // another mode puts the panel away; nothing is erased before a click on one of the two ways
  const before = await rounds();
  const panel = await openReset(page);
  await expect(panel.getByRole("button", { name: "Cancel" })).toBeFocused();
  await expect(panel.getByRole("button", { name: "Reset Learn" })).toHaveAccessibleDescription(/can't undo/);
  await page.keyboard.press("Alt+3");
  await expect(panel).toHaveCount(0);
  await openReset(page);
  await expect(panel.getByRole("button", { name: "Cancel" })).toBeFocused();
  await page.keyboard.press("Enter"); // on the cancel
  await expect(panel).toHaveCount(0);
  expect(await rounds()).toBe(before);
  // Basics, whose progress only the browser keeps, begins again too
  await page.keyboard.press("Alt+1");
  await page.keyboard.press("ArrowRight");
  const step = page.locator("ol [aria-current=step]");
  await expect(step).toHaveAccessibleName("Wave");
  await (await openReset(page)).getByRole("button", { name: "Reset all" }).click();
  await expect(page.getByText("Everything has been reset.")).toBeVisible();
  await expect(step).toHaveAccessibleName("Fingers");
  await expect(word).toHaveCount(0);
  expect(await rounds()).toBe(0);
});

test("the reset opened with the mouse in the middle of a round gives the round back after Esc: no key is lost", async ({
  page,
}) => {
  await answered(page);
  await page.goto("/");
  await bring(page);
  await page.reload();
  await page.getByRole("button", { name: "Learn", exact: true }).click();
  await expect(page.getByRole("region", { name: "Text to type" })).toHaveAttribute("aria-busy", "false");
  const text = await untyped(page);
  const right = page.locator("[data-text] > span[data-m='1']");
  await page.keyboard.type(text.slice(0, 3), { delay: 60 });
  await expect(right).toHaveCount(3);
  const panel = await openReset(page);
  await expect(panel.getByRole("button", { name: "Cancel" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(panel).toHaveCount(0);
  await page.keyboard.type(text.slice(3, 12), { delay: 60 }); // with the space between two words
  await expect(right).toHaveCount(12);
  await expect(panel).toHaveCount(0);
});

test("a sprint stands still while the reset asks", async ({ page }) => {
  await answered(page);
  await page.goto("/");
  await bring(page);
  await page.reload();
  await page.getByRole("button", { name: "Reinforce", exact: true }).click();
  await pick(page, "Round: 15 seconds");
  await page.keyboard.type((await untyped(page)).slice(0, 4), { delay: 60 });
  const panel = await openReset(page);
  await expect(panel).toBeVisible();
  const left = await bar(page).textContent();
  await page.waitForTimeout(2500);
  expect(await bar(page).textContent()).toBe(left);
});

test("while a reset is on its way no letter is typed and it cannot be asked again, but the page can be reloaded", async ({
  page,
}) => {
  await answered(page);
  await page.goto("/");
  await bring(page);
  await page.reload();
  await page.getByRole("button", { name: "Learn", exact: true }).click();
  await expect(page.getByRole("region", { name: "Text to type" })).toHaveAttribute("aria-busy", "false");
  let answer = () => {};
  const held = new Promise<void>((resolve) => (answer = resolve));
  await page.route("**/api/learn/reset", async (route) => {
    await held;
    await route.continue();
  });
  const panel = await openReset(page);
  await panel.getByRole("button", { name: "Reset Learn" }).click();
  await expect(panel).toHaveCount(0);
  await page.keyboard.type((await untyped(page)).slice(0, 3));
  await page.getByRole("contentinfo").getByRole("button", { name: "Reset", exact: true }).click();
  await page.waitForTimeout(700); // longer than the panel waits before it changes again
  await expect(panel).toHaveCount(0);
  await expect(page.locator("[data-text] > span:is([data-m='1'], [data-m='2'])")).toHaveCount(0);
  const taken = await page.evaluate(
    () => !window.dispatchEvent(new KeyboardEvent("keydown", { key: "F5", cancelable: true, bubbles: true })),
  );
  expect(taken).toBe(false);
  answer();
  await expect(page.getByText("Learn has been reset.")).toBeVisible();
  const text = page.getByRole("region", { name: "Text to type" });
  await expect(text).toHaveAttribute("aria-busy", "false");
  await page.waitForTimeout(600); // the new text is on the page
  await page.keyboard.type((await untyped(page)).slice(0, 3), { delay: 60 });
  await expect(page.locator("[data-text] > span[data-m='1']")).toHaveCount(3);
});

test("a reset puts away the card of a new letter: the letter is gone", async ({ page }) => {
  test.slow(); // a whole round at a human pace, beside the other tests
  await opensLetter(page);
  await toLearn(page);
  await typeRound(page);
  const errors: string[] = [];
  page.on("pageerror", (err) => errors.push(String(err)));
  const card = page.getByRole("heading", { name: /^New letter/ });
  await expect(card).toBeVisible();
  await (await openReset(page)).getByRole("button", { name: "Reset Learn" }).click();
  await expect(page.getByText("Learn has been reset.")).toBeVisible();
  await expect(card).toHaveCount(0);
  await expect(page.getByRole("region", { name: "Text to type" })).toHaveAttribute("aria-busy", "false");
  expect(errors).toEqual([]);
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
      [...document.querySelectorAll("[data-plot], [data-board], [data-key]:not(.pick), header")].map((e) => {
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
  for (const c of slips) await expect(page.locator(`[data-key="${c.typed}"] ~ .slips`)).toHaveText(`${c.n}×`);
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

test("the keys hit instead of a letter in Reinforce are on the board too, in the stats of both modes", async ({
  page,
}) => {
  await open(page, "practice", {}, "");
  const word = [{ char: "i", typed: "o" }, { char: "n", typed: "m" }, { char: "k" }].map((k) => ({
    ...k,
    ms: 200,
    errors: k.typed ? 1 : 0,
  }));
  const round = { level: 1, length: "words-30", wpm: 40, accuracy: 60, keys: Array(4).fill(word).flat() };
  expect((await page.request.post("/api/practice/results", { data: round })).ok()).toBe(true);
  await page.reload();
  for (const mode of ["Reinforce", "Learn"]) {
    await page.keyboard.press(mode === "Learn" ? "Alt+2" : "Alt+3");
    await page.keyboard.press("Backquote");
    await expect(page.getByRole("region", { name: `${mode} Stats` })).toBeVisible();
    for (const [want, typed] of [
      ["i", "o"],
      ["n", "m"],
    ] as const) {
      await aimAt(page, want);
      await expect(page.locator("[data-key] ~ .slips")).toHaveText(["4×"]);
      await expect(page.locator(`[data-key="${typed}"] ~ .slips`)).toBeVisible();
      await expect(page.locator(".facts:not(.under)")).toContainText(`4×pressed instead of ${want.toUpperCase()}`);
    }
  }
});

test("a letter's weak pairs are on their other key while it is pointed at, with their time or their mistakes", async ({
  page,
}) => {
  const pairs = [
    { pair: "th", cost: 480 },
    { pair: "ee", cost: 390 },
    { pair: "he", cost: 4, misses: true }, // quick enough, and often wrong
  ];
  await namePairs(page, () => pairs);
  await demoLearn(page);
  await page.getByRole("button", { name: "Reinforce", exact: true }).click();
  await expect(page.getByRole("region", { name: "Text to type" })).toHaveAttribute("aria-busy", "false");
  await page.keyboard.press("Backquote");
  await expect(page.getByRole("region", { name: "Reinforce Stats" })).toBeVisible();
  await page.mouse.move(1, 1);
  const chips = () =>
    page
      .locator("[data-key] ~ .pair")
      .evaluateAll((els) =>
        els
          .map((e) => `${e.parentElement?.querySelector<HTMLElement>("[data-key]")?.dataset.key}: ${e.textContent}`)
          .sort(),
      );
  // at rest a pair is on the key it ends on; two pairs on one key are named there without their numbers
  await expect.poll(chips).toEqual(["e: ee he", "h: th 480"]);
  await aimAt(page, "h");
  await expect.poll(chips).toEqual(["e: he 4×", "t: th 480"]);
  await expect(page.locator(".facts:not(.under)").getByText("weak pairs, ms, mistakes")).toBeVisible();
  await aimAt(page, "e");
  await expect.poll(chips).toEqual(["e: ee 390", "h: he 4×"]);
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
  await page.getByRole("contentinfo").getByRole("link").focus(); // the control after the letters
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

test("the stats' chart is one tab stop, and the arrow keys go from round to round with the round's numbers and day", async ({
  page,
}) => {
  await demoLearn(page);
  await page.keyboard.press("Backquote");
  const chart = page.getByRole("region", { name: "Learn Stats" }).getByRole("slider", { name: /round by round/i });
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
  await expect(chart).toHaveAttribute("aria-valuetext", /^\d+ %, \d+ wpm, \w+ \d+/);
  // the rounds under the letters over the line are those that opened them
  const letters = page.locator("[data-opened]");
  const first = (await letters.first().getAttribute("data-opened")) ?? "";
  await letters.first().scrollIntoViewIfNeeded();
  const at = await letters.first().boundingBox();
  const box = await chart.boundingBox();
  if (!at || !box) throw new Error("no letter over the line");
  await page.mouse.move(at.x + at.width / 2, box.y + box.height / 2);
  await expect(point).toContainText(`New letter ${first.toUpperCase()}`);
  await expect(chart).toHaveAttribute("aria-valuetext", new RegExp(`New letter ${first.toUpperCase()}$`));
  await page.mouse.move(2, 2);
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
  await expect(stats).toBeVisible();
  await expect(stats.locator("[data-numbers]")).toHaveText("");
  await expect(stats.getByText("Finish a round and the numbers show up")).toHaveCount(0);
});

test("from the text Shift+Tab goes to the controls, and it says so; in the stats Tab does too", async ({ page }) => {
  await toPractice(page);
  const focused = () => page.evaluate(() => document.activeElement?.tagName);
  await expect(page.getByRole("region", { name: "Text to type" })).toHaveAccessibleDescription(
    /Shift\+Tab goes to the controls\.$/,
  );
  await page.keyboard.press("Backquote");
  const stats = page.getByRole("region", { name: "Reinforce Stats" });
  await expect(stats).toBeVisible();
  await page.keyboard.press("Tab");
  expect(await focused()).not.toBe("BODY");
  await page.waitForTimeout(600); // a screen that was asked to close is gone by now
  await expect(stats).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(stats).toHaveCount(0);
});

test("the stats say what the typist does on average now, and how that has changed", async ({ page }) => {
  const data = JSON.parse(demo());
  const learnt = data.rounds.filter((r: { mode: string }) => r.mode === "learn");
  for (const [i, round] of learnt.entries()) round.accuracy = i < learnt.length - 10 ? 91 : 95;
  await demoLearn(page, data);
  await page.keyboard.press("Backquote");
  const stats = page.getByRole("region", { name: "Learn Stats" });
  const average = stats.getByRole("img", { name: /^average: \d+%, [+−]\d+$/ });
  await expect(average).toHaveText(/^\s*average \d+%\s*[↑↓]\d+\s*$/);
  // which rounds it is of is in its tip, from the keyboard too
  await average.focus();
  await expect(average).toHaveAccessibleDescription(/^The average of the last 10 rounds/);
});

test("the stats before any round say what fills them, and show no number, no dash and no goal", async ({ page }) => {
  await toPractice(page);
  await page.keyboard.press("Backquote");
  const stats = page.getByRole("region", { name: "Reinforce Stats" });
  await expect(stats.getByText("Finish a round and the numbers show up")).toBeVisible();
  await expect(stats.locator("[data-numbers]")).toHaveText("");
  await expect(stats).not.toContainText(/–|goal|NaN|Infinity|undefined|Invalid/);
  await expect(stats.locator("[data-plot]")).not.toHaveAttribute("tabindex", "0"); // no point to step through
  await expect(page.locator("[data-key] .num")).toHaveCount(0);
});

for (const [kind, count, wpm, accuracy] of [
  ["one round", 1, 42, 93],
  ["two rounds", 2, 5, 0],
  ["five hundred rounds", 500, 250, 100],
] as const) {
  test(`the stats' texts stay clear of each other with ${kind}, at ${wpm} wpm and ${accuracy} %`, async ({ page }) => {
    const file = JSON.parse(demo());
    const one = ["learn", "practice"].map((mode) => file.rounds.find((r: { mode: string }) => r.mode === mode));
    file.rounds = Array.from({ length: count }, (_, i) => {
      const finishedAt = new Date(Date.now() - (count - i) * 3_600_000).toISOString();
      return one.map((round) => ({ ...round, keys: round.keys.slice(0, 60), wpm, accuracy, finishedAt }));
    }).flat();
    await keep(page, { checkedIn: true, lang: "ru" }); // its words are the longest
    await page.goto("/");
    await bring(page, file);
    for (const [width, height] of [
      [1320, 660],
      [1920, 1080],
    ] as const) {
      await page.setViewportSize({ width, height });
      for (const screen of ["learn", "practice"]) {
        await set(page, { screen });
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
