// What a person does on the site, typed in a real browser. Every test is a
// new browser, so a new guest with no rounds.

import { expect, type Locator, type Page, test } from "@playwright/test";
import type { LearnResult, LearnStats, Portions, PracticeStats } from "../src/core/api-types.ts";
import type { Step } from "../src/core/basics.ts";
import { en, type Key } from "../src/core/texts/en.ts";
import { pl } from "../src/core/texts/pl.ts";
import { ru } from "../src/core/texts/ru.ts";
import {
  AT_GAMES,
  asked,
  bring,
  choice,
  count,
  demo,
  finishes,
  foot,
  keep,
  lastRound,
  learnt,
  letters,
  loadFile,
  open,
  openReset,
  opensLetter,
  options,
  pick,
  play,
  STEPS,
  set,
  still,
  typeLearn,
  untyped,
} from "./page.ts";

const DELAY = 70; // ms between presses: about 170 wpm, under the server's 400

/** named is the name a screen reader hears for a part of the page, in whatever language the page is in. */
const named = (key: Key) => new RegExp(`^(${[en, pl, ru].map((t) => t[key]).join("|")})$`);

/** The first visit's question. */
const QUESTION = en["checkin.title"];

/** lesson is the name of a step of Basics over its picture. */
const lesson = (page: Page, step: Step = "hands") =>
  page.getByRole("heading", { name: en[`basics.name.${step}`], exact: true });
/** stepBar is the ring that opens a step of Basics. */
const stepBar = (page: Page, step: Step) =>
  page.getByRole("list", { name: en["page.steps"] }).getByRole("button", { name: en[`basics.name.${step}`] });
/** marks is the open letters over Learn's text with their accuracy: "s 40%". */
const marks = (page: Page) =>
  way(page)
    .getByRole("button")
    .evaluateAll((all) => all.map((el) => el.getAttribute("aria-label")?.toLowerCase()));
/** closed is how much of the ring in an element is drawn, 0 to 1. */
const closed = (of: Locator) =>
  of.locator(".run").evaluate((el) => 1 - Number.parseFloat(getComputedStyle(el).strokeDashoffset) / 100);

/** space is the space bar on the board. */
const space = (page: Page) => page.locator('[data-key=" "]');
/** way is the 26 letters over Learn's text. */
const way = (page: Page) => page.getByRole("list", { name: /^\d+ of 26 letters open$/ });
/** onWay is an open letter of them: a button. */
const onWay = (page: Page, letter: string) =>
  way(page).getByRole("button", { name: new RegExp(`^${letter.toUpperCase()}( \\d+%)?$`) });

/** typeRound types a round of Reinforce to its end: until its numbers stand under the next text, or a card shows. */
async function typeRound(page: Page) {
  const over = lastRound(page).or(page.getByRole("status"));
  for (let tries = 0; tries < 40 && !(await over.count()); tries++) {
    for (const c of await untyped(page)) {
      await page.keyboard.press(c === " " ? "Space" : c);
      await page.waitForTimeout(DELAY);
    }
    await page.waitForTimeout(100); // the next words, or the round's numbers, come
  }
  // a round that has ended is busy until it is saved and the next text is there; a card holds that one back
  await expect(page.getByRole("status").or(page.locator("section[aria-busy=false]")).first()).toBeAttached();
}

/** counter is how far the round is, under its text. */
const counter = async (page: Page) => ((await count(page).textContent()) ?? "").trim();

/** tires makes Practice's stats say that the typist is getting tired. */
const tires = (page: Page) =>
  page.route("**/api/practice/stats?*", async (route) => {
    const response = await route.fetch();
    const body: PracticeStats = await response.json();
    body.tired = true;
    await route.fulfill({ response, json: body });
  });

/** learnRounds is how many rounds of Learn the server has. */
const learnRounds = async (page: Page): Promise<number> =>
  (await page.request.get("/api/learn/stats").then((r) => r.json())).history.count;

/** skilled makes the end of the next rounds of Learn say that the typist types already, which shows a card. */
const skilled = (page: Page) =>
  page.route("**/api/learn/results", async (route) => {
    const response = await route.fetch();
    const body: LearnResult = await response.json();
    await route.fulfill({ response, json: { ...body, skilled: true } });
  });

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
  await expect(lesson(page, "ladder")).toBeVisible();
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
  await page.keyboard.press("ArrowRight");
  await expect(choice(page)).toBeVisible();
  await page.keyboard.press("ArrowLeft"); // back to the last step, and on again
  await expect(lesson(page, "words")).toBeVisible();
  await page.keyboard.press("ArrowRight");
  await expect(choice(page)).toBeVisible();
  await page.waitForTimeout(600); // the choice takes no Enter in its first half second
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
      await expect(choice(page, table)).toBeVisible();
      for (const _ of STEPS) await page.keyboard.press("ArrowLeft");
    }
  });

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
  await expect.poll(() => asked(page)).toBe("plkj fdsa");
  await expect.poll(() => closed(stepBar(page, "wave"))).toBeCloseTo(1 / 4, 2);
  await expect(lesson(page, "wave")).toBeVisible();
});

test("Basics: a look at another mode, or a reload, keeps the open step, its round and the finished steps", async ({
  page,
}) => {
  await answered(page);
  await page.goto("/");
  await set(page, { basics: { step: "hands", round: 2, done: [] } });
  await page.reload();
  await play(page); // the last round of the first step
  await expect(lesson(page, "wave")).toBeVisible();
  await play(page);
  const kept = async (when: string) => {
    await expect(lesson(page, "wave"), when).toBeVisible();
    await expect.poll(() => asked(page), when).toBe("plkj fdsa"); // the second round
    await expect.poll(() => closed(stepBar(page, "wave")), when).toBeCloseTo(1 / 4, 2); // one round of four
    await expect(stepBar(page, "hands"), when).toHaveAccessibleName("Fingers. done");
  };
  await kept("before");
  await page.keyboard.press("Alt+2");
  await expect(page.locator("[data-text]")).toBeVisible();
  await page.keyboard.press("Alt+1");
  await kept("after Learn");
  await page.reload();
  await kept("after a reload");
  // left at once, before the next round has come: the round typed through still counts
  await play(page);
  await page.keyboard.press("Alt+2");
  await expect(page.locator("[data-text]")).toBeVisible();
  await page.keyboard.press("Alt+1");
  await expect.poll(() => closed(stepBar(page, "wave"))).toBeCloseTo(2 / 4, 2);
});

test("Basics says at its end what comes next and that a step can be done again, in every window", async ({ page }) => {
  for (const [lang, table] of Object.entries({ en, pl, ru })) {
    for (const [width, height] of [
      [1920, 1080],
      [1366, 650],
      [1280, 600],
      [1100, 520],
      [900, 620],
      [683, 325],
      [620, 700],
    ] as const) {
      const size = `${lang} ${width}x${height}`;
      await page.setViewportSize({ width, height });
      await open(
        page,
        "basics",
        { lang, basics: { step: "games", round: 0, done: ["hands", "wave", "ladder", "words"] } },
        "",
      );
      await expect(page.getByRole("heading", { name: table["basics.end.title"] }), size).toBeVisible();
      if (height >= 480) await expect(page.getByText(table["basics.end.next"]), size).toBeVisible();
      if (height >= 480 && width >= 640) await expect(page.getByText(table["basics.end.again"]), size).toBeVisible();
      await still(page);
      const { top, tray, board, rows } = await page.evaluate(() => {
        const box = (of: string) => document.querySelector(of)?.getBoundingClientRect().toJSON();
        const how = document.querySelector<HTMLElement>(".lesson .how");
        return {
          top: box(".lesson .top"),
          tray: box(".choice"),
          board: box(".board"),
          rows: (how?.offsetHeight ?? 0) / 24,
        };
      });
      expect(rows, `${size}: rows of the message`).toBeLessThan(1.5);
      expect(top.bottom, `${size}: the message over the games`).toBeLessThanOrEqual(tray.top);
      expect(tray.bottom, `${size}: the games over the keyboard`).toBeLessThanOrEqual(board.top + 1);
    }
  }
});

test("Basics without a step done says nothing of its end", async ({ page }) => {
  await open(page, "basics", { basics: { step: "games", round: 0, done: ["hands", "wave", "ladder"] } }, "");
  await expect(choice(page)).toBeVisible();
  await expect(page.getByText(en["basics.end.again"])).toHaveCount(0);
});

test("Basics opens at the games again after a reload and after Learn, and its steps are there from them", async ({
  page,
}) => {
  await answered(page);
  await page.goto("/");
  await stepBar(page, "words").click();
  await expect(lesson(page, "words")).toBeVisible();
  await page.keyboard.press("ArrowRight");
  await expect(choice(page)).toBeVisible();
  await page.reload();
  await expect(choice(page)).toBeVisible();
  await page.waitForTimeout(600); // the choice takes no Enter in its first half second
  await page.keyboard.press("Enter");
  await expect(page.locator("[data-text]")).toBeVisible();
  await page.keyboard.press("Alt+1");
  await expect(choice(page)).toBeVisible();
  await stepBar(page, "hands").click();
  await expect(lesson(page)).toBeVisible();
});

test("Basics kept by the version with six numbered steps begins from the first one", async ({ page }) => {
  await keep(page, { checkedIn: true, basics: { step: 4, round: 1, done: [0, 1, 2, 3] } });
  await page.goto("/");
  await expect(lesson(page)).toBeVisible();
  for (const step of STEPS) {
    const name = en[`basics.name.${step}`];
    await expect(stepBar(page, step)).toHaveAccessibleName(step === "hands" ? `${name}. 1 / 3` : name);
    expect(await closed(stepBar(page, step)), step).toBe(0);
  }
});

test("Basics: the ring of a step closes with every key, and the space bar counts nothing", async ({ page }) => {
  await answered(page);
  await page.goto("/");
  await expect(lesson(page)).toBeVisible();
  const done = () => closed(stepBar(page, "hands"));
  expect(await done()).toBe(0);
  await page.keyboard.press("f");
  await expect.poll(done).toBeCloseTo(1 / 24, 2);
  await page.keyboard.type("jdkslap", { delay: 30 });
  await expect.poll(done).toBeCloseTo(1 / 3, 2);
  // the round before is over and the next one there: the ring has not gone back
  await expect.poll(() => asked(page)).not.toBe("fjdkslap");
  expect(await done()).toBeCloseTo(1 / 3, 2);
  for (const step of STEPS.slice(1)) expect(await closed(stepBar(page, step)), step).toBe(0);
  await expect(space(page)).toHaveText("");
  // a finished step keeps its bar full
  await set(page, { basics: { step: "wave", round: 0, done: ["hands"] } });
  await page.reload();
  await expect(lesson(page, "wave")).toBeVisible();
  expect(await done()).toBe(1);
});

test("Basics: the finger of every key to press lies on it, from its place on the board, and no other moves", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1536, height: 664 });
  await answered(page);
  await page.goto("/");
  await stepBar(page, "wave").click();
  await expect(lesson(page, "wave")).toBeVisible();
  const fingers = page.locator(".board [data-finger]");
  await expect(fingers).toHaveCount(8);
  /** away is the fingers that are not at home, and what each one's tip lies on */
  const on = () =>
    fingers.evaluateAll((all) => {
      const keys = [...document.querySelectorAll<HTMLElement>(".board .cap")];
      const under = (el: Element | null) => {
        const box = el?.getBoundingClientRect();
        if (!box) return "";
        const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
        const key = keys.find((k) => {
          const r = k.getBoundingClientRect();
          return x > r.left && x < r.right && y > r.top && y < r.bottom;
        });
        return key?.dataset.key ?? "";
      };
      return all.map((el) => ({
        lit: el.classList.contains("lit"),
        home: under(el.querySelector(".home")),
        tip: under(el.querySelector(".tip")),
      }));
    });
  await still(page);
  const homes = (await on()).map((f) => f.home);
  expect([...homes].sort()).toEqual([..."asdfjkl;"].sort());
  // a space has no finger lit: either thumb types it
  for (const key of "asdf jklp") {
    const home = key === "p" ? ";" : key;
    await expect
      .poll(async () => (await on()).filter((f) => f.lit || f.tip !== f.home), `the finger of "${key}"`)
      .toEqual(key === " " ? [] : [{ lit: true, home, tip: key }]);
    expect((await on()).map((f) => f.home)).toEqual(homes);
    await page.keyboard.press(key === " " ? "Space" : key);
  }
});

test("Basics: the key to press and its key on the board have one colour, and a pressed key stays visible", async ({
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
    const [tray, past] = [
      await drawn(".line.tray", "background-color"),
      await drawn(".path .key.past", "background-color"),
    ];
    const apart = Math.max(...tray.map((c, i) => Math.abs(c - (past[i] ?? 0))));
    expect(apart, `${theme}: a pressed key on its tray`).toBeGreaterThanOrEqual(12);
  }
});

test("the line under the text holds a round and its news in a narrow window, in Russian", async ({ page }) => {
  test.slow(); // a whole round at a human pace, beside the other tests
  await page.setViewportSize({ width: 400, height: 720 }); // Chrome's narrowest window at 125 % zoom
  await keep(page, { lang: "ru", screen: "practice", checkedIn: true });
  await tires(page); // the longest news there is
  await page.goto("/");
  await expect(page.getByRole("region", { name: named("name.text") })).toHaveAttribute("aria-busy", "false");
  await typeRound(page);
  await expect(page.locator("[data-news]")).toHaveText(ru.tired);
  const out = await lastRound(page).evaluate((line) =>
    [...line.querySelectorAll("span, p")]
      .map((el) => ({ said: el.textContent, box: el.getBoundingClientRect() }))
      .filter(({ box }) => box.width > 0 && (box.left < 0 || box.right > innerWidth))
      .map(({ said }) => said),
  );
  expect(out, "nothing sticks out of the window").toEqual([]);
  expect(await lastRound(page).evaluate(textProblems)).toEqual([]);
});

test("Learn: a round moves the accuracy of its letters as it is typed, and the next text is there at its end", async ({
  page,
}) => {
  test.slow(); // a whole round at a human pace, beside the other tests
  await toLearn(page);
  const text = await untyped(page);
  expect(await marks(page)).toEqual([..."saldfe"].map((c) => `${c} 0%`));
  // a right press adds 5, a miss takes 10 but never below nothing
  const first = text[0] ?? "";
  await page.keyboard.press(first);
  await expect.poll(() => marks(page)).toContain(`${first} 5%`);
  await page.keyboard.press("Backspace");
  await page.keyboard.press("x");
  await expect.poll(() => marks(page)).toContain(`${first} 0%`);
  const sent = page.waitForRequest("**/api/learn/results");
  await typeLearn(page);
  const { accuracy, length } = (await sent).postDataJSON();
  expect(length).toBe("words-30");
  expect(accuracy).toBeLessThan(100);
  // no card and no key to press: the round's accuracy, the numbers as the server has them, and a new text
  await expect(learnt(page)).toHaveText(`${Math.floor(accuracy)}%`);
  await expect(page.locator("section[aria-busy=false]")).toBeAttached();
  await expect(page.getByRole("status")).toHaveCount(0);
  const s: LearnStats = await page.request.get("/api/learn/stats").then((r) => r.json());
  expect(s.history.count).toBe(1);
  await expect.poll(() => marks(page)).toEqual(s.letters.filter((l) => l.open).map((l) => `${l.char} ${l.level}%`));
  await expect(page.locator("[data-text] > span:not([data-m='0'])")).toHaveCount(0);
  await page.keyboard.press((await untyped(page))[0] ?? "a");
  await expect(page.locator("[data-text-block] [data-speed]")).toHaveCount(0); // Learn is about accuracy
});

test("Learn: a right press fills its letter only in the typist's tempo, and the line under the text shows how fast it was", async ({
  page,
}) => {
  await page.route("**/api/learn/stats?*", async (route) => {
    const response = await route.fetch();
    const body: LearnStats = await response.json();
    await route.fulfill({
      response,
      json: { ...body, tempo: Object.fromEntries(body.letters.map((l) => [l.char, { inside: 500, start: 60_000 }])) },
    });
  });
  await toLearn(page);
  const line = page.locator("[data-tempo]");
  const level = async (char: string) =>
    Number((await marks(page)).find((m) => m?.startsWith(`${char} `))?.match(/\d+/)?.[0]);
  const [first = "", second = ""] = await untyped(page);
  await page.keyboard.press(first);
  await expect.poll(() => level(first)).toBe(5);
  await expect(line.locator(".lit")).toHaveCount(1);
  await expect(page.locator("[data-text] .lit")).toHaveText([first]);
  await page.waitForTimeout(900);
  const before = await level(second);
  await page.keyboard.press(second); // right, and slow
  await expect(line.locator(".slot i")).toHaveCount(2);
  await expect(line.locator(".lit")).toHaveCount(1);
  expect(await level(second)).toBe(before);
  await expect(page.locator("[data-text] .lit")).toHaveCount(1);
  if ((await untyped(page))[0] === " ") await page.keyboard.press("Space");
  await page.keyboard.press((await untyped(page))[0] === "x" ? "z" : "x");
  await expect(page.locator("[data-tempo] .miss")).toHaveCount(1);
});

/** checks makes Learn's next rounds checks, with a second caret at the speed given. */
const checks = (page: Page, wpm: number, lives = 3) =>
  page.route("**/api/learn/stats?*", async (route) => {
    const response = await route.fetch();
    const body: LearnStats = await response.json();
    await route.fulfill({ response, json: { ...body, check: { ready: true, words: 15, wpm, lives } } });
  });

test("Learn: a check races a second caret, and is lost with the last life or when that caret is first", async ({
  page,
}) => {
  await checks(page, 60, 2);
  const asked = page.waitForRequest("**/api/learn/portion");
  await toLearn(page);
  expect((await asked).postDataJSON().kind).toBe("check");
  expect((await untyped(page)).split(" ")).toHaveLength(15);
  const [lives, lost] = [page.locator("[data-tempo] .lives svg"), page.locator("[data-tempo] .lives .lost")];
  const rival = page.locator("[data-rival]");
  // the letter it opens is the one that stands out
  await expect(way(page).locator(".about")).toHaveText("t");
  await expect(lives).toHaveCount(2);
  await expect(rival).toHaveCount(0); // it starts with the first key
  await page.keyboard.press((await untyped(page))[0] ?? "a");
  await expect(rival).toBeVisible();
  const at = async () => (await rival.boundingBox())?.x ?? 0;
  const from = await at();
  await expect.poll(at).toBeGreaterThan(from + 20);
  // two misses
  let sent = page.waitForRequest("**/api/learn/results");
  await page.keyboard.press("x");
  await expect(lost).toHaveCount(1);
  await page.keyboard.press("x");
  expect((await sent).postDataJSON()).toMatchObject({ kind: "check", struck: true, length: "words-15" });
  await expect(page.locator("[data-news]")).toHaveText("Not passed: 2 mistakes");
  await expect(page.locator("section[aria-busy=false]")).toBeAttached();
  await expect(lost).toHaveCount(0);
  // one key, and the other caret goes to the end alone
  await page.unroute("**/api/learn/stats?*");
  await checks(page, 300);
  await page.reload();
  await expect(page.locator("section[aria-busy=false]")).toBeAttached();
  sent = page.waitForRequest("**/api/learn/results");
  await page.keyboard.press((await untyped(page))[0] ?? "a");
  expect((await sent).postDataJSON()).toMatchObject({ kind: "check", struck: true });
  await expect(page.locator("[data-news]")).toHaveText("Not passed: too slow");
  await expect(way(page).getByRole("button")).toHaveCount(6);
});

test("Learn: six letters mastered bring a check, and the check opens the seventh", async ({ page }) => {
  test.slow(); // two whole rounds or more at a human pace
  await keep(page, { offered: true }); // or the third round this fast brings the card that says so, over the line
  await toLearn(page);
  const lives = page.locator("[data-tempo] .lives");
  await expect(lives).toHaveCount(0);
  for (let n = 0; n < 6 && !(await lives.count()); n++) {
    await typeLearn(page);
    await expect(page.locator("section[aria-busy=false]")).toBeAttached();
    await page.waitForTimeout(700);
  }
  await expect(lives).toBeVisible();
  await typeLearn(page, { delay: 45 }); // ahead of the typist's own speed; the server takes no round over 400 wpm
  await expect(page.getByRole("status").getByRole("heading")).toHaveText("New letter t");
  await expect(way(page).getByRole("button")).toHaveCount(7);
});

test("Learn: a round that opens a letter shows it on the board, and its key or Escape begins the next round", async ({
  page,
}) => {
  test.slow(); // two whole rounds at a human pace, beside the other tests
  await opensLetter(page, "t");
  await page.route("**/api/learn/stats?*", async (route) => {
    const response = await route.fetch();
    const body: LearnStats = await response.json();
    for (const l of body.letters) l.open ||= body.history.count > 0 && l.char === "t";
    body.unlocked = body.letters.filter((l) => l.open).length;
    await route.fulfill({ response, json: body });
  });
  await toLearn(page);
  const open = page.locator(".board .cap.open");
  await expect(open).toHaveCount(6);
  const card = page.getByRole("status");
  for (const [n, key] of ["t", "Escape"].entries()) {
    await typeLearn(page);
    await expect(card.getByRole("heading")).toHaveText("New letter t"); // drawn as a capital
    await expect(card).toContainText("Left index finger");
    await expect(card).not.toContainText("%");
    await expect(open).toHaveCount(7);
    await expect(page.locator("[data-key].now")).toHaveAttribute("data-key", "t");
    await expect(way(page)).toHaveAccessibleName("7 of 26 letters open");
    await expect(way(page).locator(".about")).toHaveText(["t"]);
    await expect(page.locator(".board .arrived")).toHaveCount(1);
    await expect(page.locator(".board .arrived [data-key=t]")).toHaveCount(1);
    await page.waitForTimeout(600); // the card takes no key in its first half second
    for (const other of ["Space", "a"]) await page.keyboard.press(other);
    await page.waitForTimeout(600); // and none so soon after a letter typed on
    await expect(card).toBeVisible();
    await page.keyboard.press(key);
    await expect(card).toHaveCount(0);
    await expect(page.locator("section[aria-busy=false]")).toBeAttached();
    // the key that began the round is none of its text
    await expect(page.locator("[data-text] > span:not([data-m='0'])")).toHaveCount(0);
    expect(await learnRounds(page)).toBe(n + 1);
  }
});

test("a round whose save the connection drops is saved when the browser is online again", async ({ page, context }) => {
  test.slow(); // a whole round at a human pace, beside the other tests
  await toLearn(page);
  // online while the words come, which are all there after the first few, then the connection drops
  const words = page.waitForResponse((r) => r.url().endsWith("/portion") && !r.request().postDataJSON().start);
  while (!(await Promise.race([words.then(() => true), page.waitForTimeout(1).then(() => false)])))
    await page.keyboard.type((await untyped(page)).slice(0, 5), { delay: DELAY });
  await context.setOffline(true);
  await typeLearn(page);
  await expect(page.getByText("You're offline. The round will be saved later.")).toBeVisible();
  await expect(page.getByRole("status")).toHaveCount(0);
  await context.setOffline(false);
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();
  expect(await learnRounds(page)).toBe(1);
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
  await typeLearn(page);
  await expect(page.getByText("You're offline. The round will be saved later.")).toBeVisible();
  await expect(page.getByText(/too many requests/)).toHaveCount(0);
  busy = false;
  // it is tried again while the next round is typed, which has all its words: no reload, no "online" event
  const typed = (await untyped(page)).split(" ")[0] ?? "";
  await page.keyboard.type(typed, { delay: DELAY });
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();
  await expect(page.getByText(/saved later/)).toHaveCount(0);
  await expect(page.locator("[data-text] > span[data-m='1']")).toHaveCount(typed.length);
  expect(await learnRounds(page)).toBe(1);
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
  await typeLearn(page);
  await expect(page.getByText("No connection to the server.")).toBeVisible();
  await expect(page.getByText(/saved later|isn't saved/)).toHaveCount(0);
  await expect(learnt(page)).toHaveText("100%");
  expect(await learnRounds(page)).toBe(1);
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
  await expect(page.getByText("14 wpm, 96% accuracy")).toBeVisible();
  await page.waitForTimeout(600); // the card takes no key in its first half second
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("navigation", { name: "Modes" }).getByRole("button", { name: "Learn", exact: true }),
  ).toHaveAttribute("aria-current", "page");
});

test("Practice: what is typed on from a round leaves its numbers, and a letter after a pause begins the next one", async ({
  page,
}) => {
  test.slow(); // a whole round at a human pace, beside the other tests
  await toPractice(page);
  const typed = page.locator("[data-text] > span[data-m='1']");
  await typeRound(page);
  await expect(lastRound(page)).toBeVisible();
  // the next round is there and its first letter is lit, but a letter, a space, Enter and Escape pressed on from the
  // last one do nothing, so its numbers stay to be read
  const first = (await untyped(page))[0] ?? "a";
  await expect(page.locator("[data-key].now")).toHaveAttribute("data-key", first);
  for (const key of [first, "Space", "Enter", "Escape", first]) await page.keyboard.press(key);
  await expect(lastRound(page)).toBeVisible();
  await expect(typed).toHaveCount(0);
  // a bar for each of its words, and what it changed
  await expect(lastRound(page).locator("[data-word]")).toHaveCount(30);
  await page.waitForTimeout(750); // the hands were still
  await page.keyboard.press(first);
  await expect(typed).toHaveCount(1);
  await expect(lastRound(page)).toHaveCount(0);
  await expect(page.locator("[data-word]")).toHaveCount(0);
  await expect.poll(() => counter(page)).toBe("0 / 30");
});

test("Practice: Tab begins the next round at once, also while the last one is being saved", async ({ page }) => {
  test.slow(); // two whole rounds at a human pace, beside the other tests
  await toPractice(page);
  const typed = page.locator("[data-text] > span[data-m='1']");
  const line = lastRound(page);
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
  const paused = page.getByText("Paused");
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
  [400, 720], // Chrome's narrowest window at 125 % zoom
  [500, 900],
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
  await expect(options(page)).toHaveCount(0); // Learn's text is on the screen, not Practice's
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

test("while you type only the text and the board stay: the settings step back, the count runs, and nothing moves", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: QUESTION })).toBeVisible();
  await page.keyboard.press("3"); // the first visit's question: yes, so Practice
  await expect(page.getByRole("region", { name: "Text to type" })).toHaveAttribute("aria-busy", "false");
  await still(page); // the screen has come in
  const parts = { options: ".options", text: ":has(> [data-text])", line: "[data-pace]", board: ".board" };
  const boxes = () =>
    page.evaluate(
      (parts) =>
        Object.fromEntries(
          Object.entries(parts).map(([name, q]) => {
            const r = document.querySelector(q)?.getBoundingClientRect();
            return [name, [r?.left, r?.top, r?.right, r?.bottom].map((v) => Math.round(v ?? 0))];
          }),
        ),
      parts,
    );
  const before = await boxes();
  await expect(options(page)).toHaveCSS("opacity", "1");
  await expect(count(page)).toHaveText("0 / 30"); // the line under the text is there from the start
  await page.mouse.move(1, 1);
  for (const c of (await untyped(page)).slice(0, 4)) await page.keyboard.press(c === " " ? "Space" : c);
  await expect(count(page)).toHaveText(/^[01] \/ 30$/);
  await expect(options(page)).toHaveCSS("opacity", "0.3");
  await expect(page.locator("[data-board]")).toHaveCSS("opacity", "1");
  expect(await boxes()).toEqual(before);
  // Tab: a new round, and the settings are back
  await page.keyboard.press("Tab");
  await expect(options(page)).toHaveCSS("opacity", "1");
  await expect(count(page)).toHaveText("0 / 30");
  expect(await boxes()).toEqual(before);
});

test("Learn: a click on an open letter over the text makes the rounds lean on it, and a click on it again gives the choice back", async ({
  page,
}) => {
  await toLearn(page);
  const letter = onWay(page, "a");
  const round = (focus: string) =>
    page.waitForResponse((r) => {
      const body = r.url().endsWith("/api/learn/portion") ? r.request().postDataJSON() : null;
      return body?.start === true && body.focus === focus;
    });
  await expect(letter).toHaveAttribute("aria-pressed", "false");
  const picked = round("a");
  await letter.click();
  expect((await (await picked).json()).focus).toBe("a");
  await expect(letter).toHaveAttribute("aria-pressed", "true");
  // the pick is kept: the next visit leans on the same letter
  const again = round("a");
  await page.reload();
  await again;
  await expect(letter).toHaveAttribute("aria-pressed", "true");
  const back = round("");
  await letter.click();
  await back;
  await expect(letter).toHaveAttribute("aria-pressed", "false");
  // a letter that is not open yet is no switch, and neither is a key of the board
  await expect(way(page).getByRole("button")).toHaveCount(6);
  await expect(onWay(page, "q")).toHaveCount(0);
  await expect(page.locator('[data-key="a"]')).not.toHaveRole("button");
});

test("Learn: a letter picked by hand is let go once it is mastered, and the check comes", async ({ page }) => {
  await open(page, "learn", { learnPick: "a" }); // every open letter is mastered
  await expect(onWay(page, "a")).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("[data-tempo] .lives")).toHaveCount(0);
  await typeLearn(page);
  await expect(onWay(page, "a")).toHaveAttribute("aria-pressed", "false");
  await expect(page.locator("[data-tempo] .lives")).toBeVisible();
});

test("Learn: while a round is typed no letter can be picked, so a stray click does not lose the round", async ({
  page,
}) => {
  await toLearn(page);
  await expect(onWay(page, "a")).toBeEnabled();
  await page.keyboard.press((await untyped(page))[0] ?? "a");
  await expect(way(page).locator("button:enabled")).toHaveCount(0);
  await onWay(page, "a").click({ force: true });
  await page.waitForTimeout(600); // a pick would give a new text by now
  await expect(onWay(page, "a")).toHaveAttribute("aria-pressed", "false");
  await expect(page.locator("[data-text] > span[data-m='1']")).toHaveCount(1);
  await page.keyboard.press("Tab");
  await expect(way(page).locator("button:enabled")).toHaveCount(6);
});

test("an open key and its letter are tinted in its finger's colour, the key is whole in it as the next one, and its letter reads on both", async ({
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
          now: el.classList.contains("now"),
          face: rgb(getComputedStyle(el.querySelector(".face") ?? el).backgroundColor),
          looks: {
            open: [v("--tint-face"), v("--tint")],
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
    expect(keys.length).toBeGreaterThan(1);
    expect(keys.filter((k) => k.now).length).toBe(1);
    // any open key may be the next one: it must read then too, not only when the round happens to start with it
    for (const { key, now, face, looks } of keys) {
      expect.soft(face, `${theme}: ${key} as it is drawn`).toEqual(looks[now ? "next" : "open"][0]);
      for (const [look, [face = [], ink = []]] of Object.entries(looks)) {
        // the key to press is the one in full colour; the others are quieter, and their letters say the finger too
        if (look === "open") {
          expect.soft(chroma(face), `${theme}: ${key}, ${look}`).toBeGreaterThan(0.03);
          expect.soft(chroma(face), `${theme}: ${key}, ${look}`).toBeLessThan(0.11);
          expect.soft(chroma(face), `${theme}: ${key} quieter than next`).toBeLessThan(chroma(looks.next?.[0] ?? []));
          expect.soft(chroma(ink), `${theme}: the letter of ${key}`).toBeGreaterThan(0.05);
        } else expect.soft(chroma(face), `${theme}: ${key}, ${look}`).toBeGreaterThan(0.08);
        expect.soft(ratio(face, ink), `${theme}: ${key} on its key, ${look}`).toBeGreaterThanOrEqual(4.5);
      }
    }
  }
});

test("the modes' tips name the keys that open them, and the key that hides the keyboard its shortcut", async ({
  page,
}) => {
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

test("Learn: the 26 letters stand over the text in opening order, the open ones filled to their accuracy, and the keys say nothing of it", async ({
  page,
}) => {
  await demoLearn(page);
  const s: LearnStats = await page.request.get("/api/learn/stats").then((r) => r.json());
  await expect(way(page)).toHaveAccessibleName(`${s.unlocked} of 26 letters open`);
  const items = way(page).getByRole("listitem");
  await expect(items).toHaveText(s.letters.map((l) => l.char));
  // a level on every open letter typed, none on the others
  for (const [i, l] of s.letters.entries()) {
    const item = items.nth(i);
    const named = l.count ? `${l.char.toUpperCase()} ${Math.floor(l.level)}%` : l.char.toUpperCase();
    if (l.open) await expect(item.getByRole("button")).toHaveAccessibleName(named);
    else await expect(item.getByRole("button")).toHaveCount(0);
  }
  // filled from the bottom as far as the letter is
  await still(page);
  const filled = await way(page)
    .getByRole("button")
    .evaluateAll((all) =>
      all.map((el) => 100 - Number.parseFloat(getComputedStyle(el.querySelector(".fill") ?? el).clipPath.slice(6))),
    );
  const levels = s.letters.filter((l) => l.open).map((l) => l.level);
  expect(filled).toHaveLength(levels.length);
  for (const [i, level] of levels.entries()) expect(Math.abs((filled[i] ?? 0) - level)).toBeLessThanOrEqual(4);
  await onWay(page, s.focus).hover();
  const focus = s.letters.find((l) => l.char === s.focus);
  await expect(page.locator("#tip")).toHaveText(`${Math.floor(focus?.level ?? 0)}%`);
  // a key has its letter and nothing else; of the signs and the space bar, nothing
  const keys = page.getByRole("region", { name: "Keyboard" }).locator("[data-key]");
  const said = await keys.evaluateAll((all) =>
    all.map((el) => {
      const face = el.querySelector(".face");
      const seen = face?.checkVisibility({ visibilityProperty: true });
      return [el.getAttribute("data-key") ?? "", seen ? face?.textContent?.trim() : ""];
    }),
  );
  expect(said.length).toBeGreaterThan(26);
  for (const [key = "", text] of said) expect(text, `on the key "${key}"`).toBe(/[a-z]/.test(key) ? key : "");
});

test("Learn: a round given up counts nothing, and the space bar says nothing", async ({ page }) => {
  await toLearn(page);
  const before = await marks(page);
  const text = await untyped(page);
  for (const c of text.slice(0, text.indexOf(" ") + 1)) await page.keyboard.press(c === " " ? "Space" : c);
  const bars = page.locator("[data-tempo] .slot i");
  await expect(bars).not.toHaveCount(0);
  await expect(space(page)).toHaveText("");
  await expect(space(page)).toHaveRole("img"); // it opens nothing: a space is a letter of the text
  await page.keyboard.press("Tab");
  await expect(bars).toHaveCount(0);
  await expect.poll(() => marks(page), "a round given up counts nothing").toEqual(before);
});

test("Basics ends with the way on to Learn, with how many letters are open for whoever has begun", async ({ page }) => {
  await answered(page);
  await keep(page, AT_GAMES);
  await page.goto("/");
  await expect(choice(page)).toBeVisible();
  await expect(page.getByRole("button", { name: "Start Learn letter by letter" })).toBeVisible();
  await expect(page.locator("[data-key][data-lit]")).toHaveCount(6); // as Learn shows them a moment later
  await bring(page);
  await page.reload();
  const { unlocked } = await page.request.get("/api/learn/stats").then((r) => r.json());
  expect(unlocked).toBeGreaterThan(6);
  await expect(page.getByRole("button", { name: `Go to Learn ${unlocked} of 26 letters open` })).toBeVisible();
  await expect(page.locator("[data-key][data-lit]")).toHaveCount(unlocked);
  // the digits open games here, but with alt still a mode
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
  { width: 500, height: 900 }, // as narrow as Chrome's window gets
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
    await expect(options(page)).toBeVisible();
    await expect(page.getByRole("region", { name: "Text to type" })).toHaveAttribute("aria-busy", "false");
    expect(await top(".board"), "Reinforce").toBe(place);
    expect(await top("[data-text]"), "Practice's text").toBe(text);
  });
}

for (const [name, title, comes] of [
  ["a new letter", /^Nowa litera k$/i, (page: Page) => opensLetter(page)],
  ["for who types already", pl["skilled.title"], (page: Page) => skilled(page)],
] as const)
  test(`a card holds its words in a narrow window, in Polish: none spill out of their place, ${name}`, async ({
    page,
  }) => {
    test.slow(); // a whole round at a human pace, beside the other tests
    await page.setViewportSize({ width: 500, height: 900 });
    await keep(page, { lang: "pl", screen: "learn", checkedIn: true });
    await comes(page);
    await page.goto("/");
    await expect(page.getByRole("region", { name: named("name.text") })).toHaveAttribute("aria-busy", "false");
    await typeLearn(page);
    const card = page.getByRole("status");
    await expect(card.getByRole("heading")).toHaveText(title);
    // the key named on the button that is itself as a key: seen whole, not only by its lower edge
    const fill = (s: string) => card.locator(s).evaluate((el) => getComputedStyle(el).backgroundColor);
    expect(await fill("button.chosen .kbd")).not.toBe(await fill("button.chosen"));
    // no block of the card is too small for its words: they would spill over what stands under it. Polled: the
    // card may still be coming in
    const over = () =>
      card.evaluate((el) =>
        [...el.querySelectorAll("div")]
          .filter(
            (e) =>
              e.scrollHeight > e.clientHeight + 1 && e.clientHeight > 0 && getComputedStyle(e).display !== "inline",
          )
          .map((e) => `${e.className.slice(0, 30)}: ${e.scrollHeight} in ${e.clientHeight}`),
      );
    await expect.poll(over).toEqual([]);
  });

test("the board and a card's rows are in the same places on every card of Learn, and at its end", async ({ page }) => {
  test.slow(); // two whole rounds at a human pace, beside the other tests
  await skilled(page);
  await toLearn(page);
  const top = () =>
    page.getByRole("region", { name: "Keyboard" }).evaluate((el) => Math.round(el.getBoundingClientRect().top));
  await still(page);
  const typing = await top();
  // a card's three rows: the headline, the note, the actions
  const rows = () =>
    page
      .getByRole("status")
      .evaluate((el) => [...el.children].map((row) => Math.round(row.getBoundingClientRect().top)));
  await typeLearn(page);
  await expect(page.getByRole("status")).toBeVisible();
  await expect.poll(top, { message: "a card" }).toBe(typing);
  await still(page);
  const first = await rows();
  expect(first).toHaveLength(3);
  await page.waitForTimeout(600); // the card takes no key in its first half second: it waits to be seen
  await page.keyboard.press("Escape");
  await expect(page.getByRole("status")).toHaveCount(0);
  await expect(page.locator("section[aria-busy=false]")).toBeAttached();
  // the next round masters the last letter
  await page.unroute("**/api/learn/results");
  await finishes(page);
  await typeLearn(page);
  await expect(page.getByRole("heading", { name: "All 26 letters are yours" })).toBeVisible();
  await expect.poll(top, { message: "Learn's end" }).toBe(typing);
  await still(page);
  expect(await rows(), "the rows of Learn's end").toEqual(first);
});

test("after a round the letters over the text have the saved numbers, counted once", async ({ page }) => {
  test.slow(); // a whole round at a human pace, beside the other tests
  await toLearn(page);
  // every number the row shows from the round's last word on: one counted twice would stand there for a moment
  await page.evaluate(() => {
    const seen = new Set<string>();
    Reflect.set(window, "seen", seen);
    const look = () => {
      for (const m of document.querySelectorAll("[data-letters] button")) seen.add(m.getAttribute("aria-label") ?? "");
      requestAnimationFrame(look);
    };
    look();
  });
  await typeLearn(page, { wrongAt: 3 });
  await expect(learnt(page)).toBeVisible();
  const stats: LearnStats = await page.request.get("/api/learn/stats").then((r) => r.json());
  const open = stats.letters.filter((l) => l.open);
  expect(open.filter((l) => l.count > 0).length).toBeGreaterThan(3);
  await expect.poll(() => marks(page)).toEqual(open.map((l) => `${l.char} ${l.level}%`));
  const seen: string[] = await page.evaluate(() => [...Reflect.get(window, "seen")]);
  for (const l of open) {
    const most = Math.max(
      ...seen.filter((x) => x.startsWith(`${l.char.toUpperCase()} `)).map((x) => Number.parseInt(x.slice(2), 10)),
    );
    expect(most, l.char).toBeLessThanOrEqual(l.level + stats.loss); // one miss may have taken some
  }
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
  await typeLearn(page);
  // the new letter first, then the advice
  await expect(page.getByRole("heading", { name: "New letter t" })).toBeVisible();
  await page.waitForTimeout(600); // the card takes no key in its first half second
  await page.keyboard.press("Enter");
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
  await bring(page);
  await page.reload();
  await page.keyboard.press("Alt+3");
  await expect(options(page).locator("[data-goal]")).toBeVisible();
  expect(await english(), "what Reinforce's rounds are made of").toEqual([]);
  await page.keyboard.press("Alt+2");
  await expect(openLetters(page)).toBeVisible();
  await page.reload();
  await page.locator("[data-reset] button").click();
  await expect(page.locator("#reset")).toBeVisible();
  expect(await english(), "the reset").toEqual([]);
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
      expect(await seen(page.getByRole(part).locator("button:enabled")), part).toBe(1);
    expect(await seen(page.locator(".board .cap.open .legend"))).toBe(1);
    expect(await seen(openLetters(page).locator("button, .closed")), "the letters over the text").toBe(1);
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
  await expect(page.getByText("No connection to the server")).toBeVisible();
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

test("Practice: a word level is picked, and no number of mistakes ends a round", async ({ page }) => {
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
  await set(page, { difficulty: "master" }); // a limit of mistakes, as an older version of the site kept it
  await page.reload();
  await pick(page, "top 500 words");
  await onPage();
  for (let i = 0; i < 5; i++) await miss();
  await page.waitForTimeout(500); // a round that has ended is on the page as such by now
  await expect(page.locator("[data-text] > span[data-m='2']").first()).toBeVisible();
  await expect(lastRound(page)).toHaveCount(0);
});

/** repick picks one of Reinforce's options, and waits for the new round it makes. */
async function repick(page: Page, name: string) {
  const text = page.waitForResponse(
    (r) => r.url().endsWith("/api/practice/portion") && r.request().postDataJSON()?.start === true,
  );
  await pick(page, name);
  await text;
  await expect(page.locator("section[aria-busy=false]")).toHaveCount(1);
}

/** secondsLeft is a sprint's countdown under the text. */
const secondsLeft = async (page: Page) => {
  const left = (await count(page).textContent()) ?? "";
  expect(left).toMatch(/^\d+\ss$/);
  return Number.parseInt(left, 10);
};

test("Practice: a sprint ends when its time is up, and its speed is over all of that time", async ({ page }) => {
  test.slow(); // a whole round at a human pace, beside the other tests
  await answered(page);
  await page.goto("/");
  await page.getByRole("button", { name: "Reinforce", exact: true }).click();
  await repick(page, "15 seconds");
  await page.keyboard.press((await untyped(page))[0] ?? "a");
  // half of it is typed, then nothing: up to the last key alone it would be twice the speed
  let typed = 1;
  while ((await secondsLeft(page)) > 7) {
    await page.keyboard.press((await untyped(page))[0] ?? "a");
    typed++;
    await page.waitForTimeout(250);
  }
  await expect(lastRound(page)).toBeVisible({ timeout: 10_000 });
  await expect(page.locator("[data-speed]")).toHaveText(`${Math.floor((typed / 5) * 4)}`);
  await expect(page.locator("[data-accuracy]")).toHaveText("100%");
});

test("Practice: a round's length is one choice, words or a time, kept, and the round runs that long", async ({
  page,
}) => {
  await toPractice(page);
  const lengths = options(page).getByRole("radiogroup", { name: "Round" }).getByRole("radio");
  const names = () => lengths.evaluateAll((all) => all.map((el) => el.getAttribute("aria-label")));
  await expect
    .poll(names)
    .toEqual(["15 words", "30 words", "60 words", "15 seconds", "30 seconds", "60 seconds", "chase"]);
  await expect(lengths.and(page.locator(":checked"))).toHaveAccessibleName("30 words");
  const first = async () => page.keyboard.press((await untyped(page))[0] ?? "a");
  await first();
  await expect(count(page)).toHaveText("0 / 30");
  await page.keyboard.press("Tab");
  await expect(count(page)).toHaveText("0 / 30");
  await repick(page, "30 seconds");
  await expect(lengths.and(page.locator(":checked"))).toHaveAccessibleName("30 seconds");
  // the first letter starts the clock at the time picked
  await first();
  await expect(count(page)).toHaveText(/^(30|29)\ss$/);
  await page.reload();
  await expect(lengths.and(page.locator(":checked"))).toHaveAccessibleName("30 seconds");
  await expect(page.locator("section[aria-busy=false]")).toBeVisible();
  await first();
  await expect(count(page)).toHaveText(/^(30|29)\ss$/);
});

test("Practice: a sprint's seconds are written in the page's language", async ({ page }) => {
  await keep(page, { checkedIn: true, lang: "ru" });
  await page.goto("/");
  await page.getByRole("button", { name: "Отработка", exact: true }).click();
  await expect(options(page).locator(".unit", { hasText: /^с$/ })).toBeVisible();
  await repick(page, "15 секунд");
  await page.keyboard.press((await untyped(page))[0] ?? "a");
  await expect(count(page)).toHaveText(/^1[45]\sс$/);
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
  const said = page.locator("[data-news]");
  await page.waitForTimeout(3000); // the clock has stopped by now
  await expect(said).toHaveText("");
  await expect(said).toHaveText("Paused", { timeout: 11000 });
  await page.keyboard.press((await untyped(page))[0] ?? "a");
  await expect(said).toHaveText("");
});

test("a sprint's clock runs through a still moment: it is a race against the time", async ({ page }) => {
  await answered(page);
  await page.goto("/");
  await page.getByRole("button", { name: "Reinforce", exact: true }).click();
  await repick(page, "15 seconds");
  for (let i = 0; i < 3; i++) await page.keyboard.press((await untyped(page))[0] ?? "a");
  await page.waitForTimeout(3500);
  expect(await secondsLeft(page)).toBeLessThanOrEqual(12);
});

test("Reinforce: a chase ends when the other caret catches the typist, and is as long as that took", async ({
  page,
}) => {
  await open(page, "practice", { kind: "chase" }, "");
  const rival = page.locator("[data-rival]");
  await expect(rival).toHaveCount(0);
  const sent = page.waitForRequest("**/api/practice/results");
  for (let i = 0; i < 15; i++) await page.keyboard.press((await untyped(page))[0] ?? "a", { delay: 60 });
  await expect(rival).toBeVisible();
  // the letters it has passed are its own
  await expect.poll(() => page.locator("[data-text] .taken").count()).toBeGreaterThan(2);
  const { kind, length } = (await sent).postDataJSON();
  expect(kind).toBe("chase");
  expect(length).toMatch(/^time-\d+$/);
  // up to the moment it caught the typist, not to the last key, a second and a half in
  expect(Number(length.slice(5))).toBeGreaterThan(4);
  await expect(page.locator("[data-news]")).toHaveText(`caught after ${length.slice(5)} s`);
});

test("a sprint left for another window goes on from where it stood, not ended by the time away", async ({ page }) => {
  test.slow(); // longer away than the sprint
  await answered(page);
  await page.goto("/");
  await page.getByRole("button", { name: "Reinforce", exact: true }).click();
  await repick(page, "15 seconds");
  for (let i = 0; i < 3; i++) await page.keyboard.press((await untyped(page))[0] ?? "a");
  await page.evaluate(() => window.dispatchEvent(new Event("blur")));
  await page.waitForTimeout(16_000);
  for (let i = 0; i < 2; i++) await page.keyboard.press((await untyped(page))[0] ?? "a");
  // the same round goes on: its five letters typed, not a new round with the last two
  const typed = () => page.locator("[data-text] > span:not([data-m='0'])").count();
  await expect.poll(typed).toBeGreaterThanOrEqual(5);
  await expect(lastRound(page)).toHaveCount(0);
  expect(await secondsLeft(page)).toBeGreaterThanOrEqual(12);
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

test("a key of the board hides the keyboard, as alt+k does, and stays in its place to show it again", async ({
  page,
}) => {
  await toLearn(page);
  const region = page.getByRole("region", { name: "Keyboard" });
  const key = page.getByRole("button", { name: /the keyboard$/ });
  await expect(key).toHaveAccessibleName("Hide the keyboard");
  const place = await key.boundingBox();
  await page.keyboard.press("Alt+k");
  await expect(region).toBeHidden();
  await expect(key).toHaveAccessibleName("Show the keyboard");
  await expect(key).toBeInViewport({ ratio: 1 });
  // nothing else of the board is left on the page
  const whole = page.locator("[data-board] > *").first();
  await expect(whole).toHaveCSS("opacity", "0");
  expect(await key.boundingBox()).toEqual(place);
  await key.click();
  await expect(region).toBeVisible();
  await expect(key).toHaveAccessibleName("Hide the keyboard");
  expect(await key.boundingBox()).toEqual(place);
  await key.click();
  await expect(region).toBeHidden();
});

test("a key of the board hides the fingertips in Learn, as alt+h does, and the page remembers it", async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 700 });
  await toLearn(page);
  const fingers = page.locator(".board [data-finger]");
  const key = page.getByRole("button", { name: /the hands$/ });
  await expect(fingers).toHaveCount(8);
  await expect(page.locator(".board [data-finger].lit")).toHaveCount(1);
  await expect(key).toHaveAccessibleName("Hide the hands");
  await page.keyboard.press("Alt+h");
  await expect(fingers).toHaveCount(0);
  await expect(key).toHaveAccessibleName("Show the hands");
  await page.reload();
  await expect(key).toHaveAccessibleName("Show the hands");
  await expect(fingers).toHaveCount(0);
  await key.click();
  await expect(fingers).toHaveCount(8);
  // they lie on the board, so they go with it, and their key too
  await page.keyboard.press("Alt+k");
  await expect(page.locator(".board .tip").first()).toBeHidden();
  await expect(key).toBeHidden();
  await page.keyboard.press("Alt+k");
  await expect(page.locator(".board .tip").first()).toBeVisible();
  // only Learn has them
  await page.getByRole("button", { name: "Reinforce", exact: true }).click();
  await expect(page.locator("[data-text]")).toBeVisible();
  await expect(fingers).toHaveCount(0);
  await expect(key).toHaveCount(0);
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

test("a double click opens what a click opens, and does not close it again", async ({ page }) => {
  await open(page, "learn");
  await page.waitForTimeout(700);
  // the keyboard's key says what a click does next
  await page.getByRole("button", { name: "Hide the keyboard" }).dblclick();
  await page.waitForTimeout(700); // the page would have changed back by now
  await page.getByRole("button", { name: "Show the keyboard" }).click();
  await expect(page.getByRole("button", { name: "Hide the keyboard" })).toBeVisible();
  await page.waitForTimeout(700);
  await foot(page, "Reset").dblclick();
  await page.waitForTimeout(700);
  await expect(foot(page, "Reset")).toHaveAttribute("aria-expanded", "true");
});

test("the progress can be saved to a file, loaded and erased from the footer, with the keyboard too", async ({
  page,
}) => {
  await open(page, "learn");
  const [download] = await Promise.all([page.waitForEvent("download"), foot(page, "Save progress").click()]);
  expect(download.suggestedFilename()).toMatch(/^typetrain-.*\.json$/);
  // listen first, as the browser gives a file dialog to a listener only once it is set up
  const chooser = page.waitForEvent("filechooser");
  await foot(page, "Save progress").focus();
  await page.keyboard.press("Tab");
  await expect(foot(page, "Load progress")).toBeFocused();
  await page.keyboard.press("Enter");
  await chooser;
  // the reset: the panel says what each way erases, and a click on one is the yes
  const panel = await openReset(page);
  await expect(panel.getByText("can't undo").first()).toBeVisible();
  await panel.getByRole("button", { name: "Reset Learn" }).click();
  await expect(panel).toHaveCount(0);
  await expect.poll(() => learnRounds(page)).toBe(0);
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
  const question = page.getByRole("alertdialog", { name: "Load progress" });
  // another app's JSON is no backup, not even with a "progress" of its own: said at once, nothing asked or replaced
  await loadFile(page, '{"name":"my-app","progress":{"done":12,"of":40}}', "package.json");
  await expect(page.getByText("isn't a typetrain file")).toBeVisible();
  await expect(question).toHaveCount(0);
  expect(await rounds()).toBe(mine);
  await loadFile(page, empty);
  await expect(question.getByText(`${mine} rounds`)).toBeVisible();
  await question.getByRole("button", { name: "Cancel" }).click();
  expect(await rounds()).toBe(mine);
  await loadFile(page, empty);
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
  await expect(foot(page, "Save progress")).toBeDisabled(); // the page knows of no round
  await bring(page);
  const rounds = async () => (await page.request.get("/api/export").then((r) => r.json())).rounds.length;
  const mine = await rounds();
  const pick = () => loadFile(page, JSON.stringify({ ...JSON.parse(demo()), rounds: [] }));
  // the count does not come: nothing is asked with a wrong number, and nothing is replaced
  await page.route("**/api/practice/stats?*", (route) => route.abort());
  await pick();
  await expect(page.getByText("No connection to the server")).toBeVisible();
  expect(await rounds()).toBe(mine);
  await page.unroute("**/api/practice/stats?*");
  await pick();
  await expect(page.getByRole("alertdialog", { name: "Load progress" })).toContainText(`${mine} rounds`);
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
  const pick = () => loadFile(page, demo());
  const question = page.getByRole("alertdialog", { name: "Load progress" });
  await pick();
  await expect(question).toHaveAccessibleDescription(/will replace your \d+ rounds/);
  await expect(question.getByRole("button", { name: "Cancel" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(question.getByRole("button", { name: "Replace" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(question).toHaveCount(0);
  await expect(foot(page, "Load progress")).toBeFocused();

  // the server fails: the file is not blamed
  const wrong = page.getByText("isn't a typetrain file");
  await page.route("**/api/import", (route) => route.fulfill({ status: 500, json: { error: "internal error" } }));
  await pick();
  await question.getByRole("button", { name: "Replace" }).click();
  await expect(page.getByText("No connection to the server")).toBeVisible();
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

test("a tab that comes back to the front shows the rounds another one saved", async ({ page }) => {
  await answered(page);
  await page.goto("/");
  await page.getByRole("button", { name: "Learn", exact: true }).click();
  await expect(page.getByRole("region", { name: "Text to type" })).toHaveAttribute("aria-busy", "false");
  await expect(foot(page, "Save progress")).toBeDisabled(); // no rounds yet
  await bring(page);
  // a headless page is always in front: only the event of coming back to it
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await expect(foot(page, "Save progress")).toBeEnabled();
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
  await expect(lastRound(page)).toBeVisible();
  // the whole page is the new guest's: Learn has no rounds, not the old guest's
  await page.keyboard.press("Alt+2");
  await expect(page.locator(".board .cap.open")).toHaveCount(6);
});

test("a round whose next words do not come ends with what is typed and is saved, not stuck at its text's end", async ({
  page,
}) => {
  test.slow(); // a whole round at a human pace, beside the other tests
  await toPractice(page);
  // the round's first words came; every later portion fails
  await page.route("**/api/practice/portion", (route) => route.abort());
  // type to the end of the words there are
  for (let n = 0; n < 400; n++) {
    const next = (await untyped(page))[0];
    if (!next) break;
    await page.keyboard.press(next === " " ? "Space" : next, { delay: 0 });
    await page.waitForTimeout(DELAY);
  }
  // the round, shorter than its 30 words, is saved
  const saved = () => page.request.get("/api/practice/stats").then(async (r) => (await r.json()).history.count);
  await expect.poll(saved).toBe(1);
  // its text is gone, as it takes no more letters and the next round cannot come
  await expect(page.locator("[data-text] > span[data-m]")).toHaveCount(0);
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
  await expect(lastRound(page)).toBeVisible();
  await expect(saving).toBeHidden();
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

test.describe("on a tablet", () => {
  test.use({ viewport: { width: 1180, height: 820 }, isMobile: true, hasTouch: true });
  const NEEDS = "typetrain needs real keys.";

  test("there is room for a round, and the page says it needs a keyboard when the text is tapped", async ({ page }) => {
    await keep(page, { screen: "learn", checkedIn: true });
    await page.goto("/");
    await expect(page.getByRole("region", { name: "Text to type" })).toHaveAttribute("aria-busy", "false");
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
  await expect(options(page)).toBeVisible();
  await page.keyboard.press("Alt+2");
  // the typist left it, and has not fallen asleep over it
  await expect(page.getByText("Paused", { exact: true })).toBeVisible();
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
  const said = page.getByText("No connection to the server.");
  await page.keyboard.press("1");
  await expect(said).toBeVisible();
  await expect(page.getByRole("heading", { name: QUESTION })).toBeVisible();
  // it stays for the slow reader until a key or a click
  await page.waitForTimeout(5500);
  await expect(said).toBeVisible();
  // the server back for a moment: the question answered, then gone again
  await page.unroute("**/api/**");
  await page.keyboard.press("2");
  await expect(said).toHaveCount(0);
  await expect(page.getByRole("region", { name: "Text to type" })).toHaveAttribute("aria-busy", "false");
  // rounds to export and reset: neither is offered before any round
  await bring(page);
  await page.reload();
  await expect(page.getByRole("region", { name: "Text to type" })).toHaveAttribute("aria-busy", "false");
  await page.route("**/api/**", (route) => route.fulfill({ status: 500, json: { error: "internal error" } }));
  await foot(page, "Save progress").click();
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
  await typeLearn(page);
  await page.keyboard.press("Alt+3");
  let after = 0;
  page.on("request", (r) => {
    if (r.url().includes("/api/learn/portion")) after++;
  });
  await expect(page.getByRole("region", { name: "Text to type" })).toHaveAttribute("aria-busy", "false");
  await page.waitForTimeout(2500);
  expect(after, "Learn asked for a next round from behind Practice").toBe(0);
  expect(await learnRounds(page)).toBe(1);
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

/** openLetters is the way over Learn's text: the letters in the order they open. */
const openLetters = (page: Page) => page.locator("[data-letters]");

test("over Learn's text an open letter answers the mouse, and a closed one does not", async ({ page }) => {
  await demoLearn(page);
  const letter = (char: string) => openLetters(page).getByRole("listitem").filter({ hasText: char });
  const look = (char: string) =>
    letter(char)
      .locator("button, .closed")
      .evaluate((el) => `${getComputedStyle(el).backgroundColor} ${getComputedStyle(el).translate}`);
  await expect(letter("e").getByRole("button")).toBeEnabled();
  const rest = await look("e");
  await letter("e").hover();
  await expect.poll(() => look("e")).not.toBe(rest);
  await expect(letter("q").getByRole("button")).toHaveCount(0);
  const closed = await look("q");
  await letter("q").hover();
  await page.waitForTimeout(300);
  expect(await look("q")).toBe(closed);
});

test("no key of the board is a button in Learn and Reinforce, and a click on the space bar does nothing", async ({
  page,
}) => {
  await open(page, "learn");
  for (const mode of ["Alt+2", "Alt+3"]) {
    await page.keyboard.press(mode);
    await expect(page.getByRole("region", { name: "Text to type" })).toHaveAttribute("aria-busy", "false");
    await expect(page.locator("[data-key][role=button]")).toHaveCount(0);
    const space = page.locator('[data-key=" "]');
    await expect(space).toHaveText("");
    const text = await untyped(page);
    await space.click();
    await page.waitForTimeout(600); // the board would have changed by now
    await expect(space).toHaveText("");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    expect(await untyped(page)).toBe(text);
  }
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
      const fill = (of: Element | null) => light(of ? getComputedStyle(of).backgroundColor : "");
      const [face, tray] = [fill(el.querySelector(".face")), fill(el.closest(".board"))];
      const probe = el.appendChild(document.createElement("i"));
      probe.style.background = "var(--side)";
      const side = fill(probe);
      probe.remove();
      const to = (one: number) => Math.max(one, tray) / Math.min(one, tray);
      return Math.max(to(face), to(side));
    });
  expect(await contrast(), "dark").toBeGreaterThanOrEqual(3);
  await page.getByRole("button", { name: /theme$/ }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await expect.poll(contrast, "light").toBeGreaterThanOrEqual(3);
});

test("a card comes in above the board, which stands still", async ({ page }) => {
  test.slow(); // a whole round at a human pace, beside the other tests
  await skilled(page);
  await keep(page, { checkedIn: true, screen: "learn" });
  await page.goto("/");
  await expect(page.getByRole("region", { name: "Text to type" })).toHaveAttribute("aria-busy", "false");
  await typeLearn(page);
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

test("the first visit's question has the whole board: no key hides it", async ({ page }) => {
  const key = page.getByRole("button", { name: /the keyboard$/ });
  await page.goto("/");
  await expect(page.getByRole("heading", { name: QUESTION })).toBeVisible();
  await expect(key).toHaveCount(0);
  await page.keyboard.press("3");
  await expect(page.getByRole("region", { name: "Text to type" })).toHaveAttribute("aria-busy", "false");
  await expect(key).toBeVisible();
});

test("the way over Learn's text has the letters in the order they open, and how many are open", async ({ page }) => {
  await demoLearn(page);
  const s: LearnStats = await page.request.get("/api/learn/stats").then((r) => r.json());
  const all = openLetters(page).getByRole("listitem");
  await expect(all).toHaveText(s.letters.map((l) => l.char));
  await expect(all.filter({ has: page.getByRole("button") })).toHaveCount(s.unlocked);
  await expect(openLetters(page)).toHaveAccessibleName(`${s.unlocked} of 26 letters open`);
});

test("the way over Learn's text is one stop of the Tab key, and the arrow keys walk its open letters", async ({
  page,
}) => {
  await demoLearn(page);
  const buttons = openLetters(page).getByRole("button");
  await expect(openLetters(page).locator('button[tabindex="0"]')).toHaveCount(1);
  await openLetters(page).locator('button[tabindex="0"]').focus();
  await expect(buttons.last()).toBeFocused(); // the newest letter
  await page.keyboard.press("ArrowRight");
  await expect(buttons.last()).toBeFocused(); // no closed letter takes the focus
  await page.keyboard.press("ArrowLeft");
  await expect(buttons.nth(-2)).toBeFocused();
  await page.keyboard.press("Home");
  await expect(buttons.first()).toBeFocused();
  await expect(openLetters(page).locator('button[tabindex="0"]')).toHaveCount(1);
});

test("before any round there is nothing to save or to erase, only a file to load", async ({ page }) => {
  await open(page, "learn", {}, "");
  await expect(foot(page, "Save progress")).toBeDisabled();
  await expect(foot(page, "Reset")).toBeDisabled();
  await expect(foot(page, "Load progress")).toBeEnabled();
  await bring(page);
  await page.reload();
  for (const name of ["Save progress", "Load progress", "Reset"] as const) await expect(foot(page, name)).toBeEnabled();
});

test("the count under the text keeps its size and its right edge while it runs", async ({ page }) => {
  await toPractice(page);
  const place = () =>
    count(page).evaluate((el) => {
      const { right, top, height } = el.getBoundingClientRect();
      return [getComputedStyle(el).fontSize, right, top, height].join(" ");
    });
  const counts = async (first: RegExp, then: RegExp) => {
    await expect(count(page)).toHaveText(first);
    const before = await place();
    for (let i = 0; i < 200 && !then.test((await count(page).textContent()) ?? ""); i++) {
      await page.keyboard.press((await untyped(page))[0] === " " ? "Space" : ((await untyped(page))[0] ?? "a"));
      await page.waitForTimeout(DELAY);
    }
    await expect(count(page)).toHaveText(then);
    expect(await place()).toBe(before);
  };
  await counts(/^0 \/ 30$/, /^10 \/ 30$/);
  await page.keyboard.press("Tab");
  await repick(page, "15 seconds");
  await page.keyboard.press((await untyped(page))[0] ?? "a");
  await counts(/^1\d\ss$/, /^[89]\ss$/);
});

test("the controls of the header look alike under the mouse, and so do the ones of the footer", async ({ page }) => {
  await open(page, "practice");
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
    page.getByRole("banner").getByRole("button", { name: /^Language/ }),
    page.getByRole("banner").getByRole("button", { name: /theme$/ }),
  ]);
  const all = [footer.getByRole("link"), foot(page, "Save progress"), foot(page, "Load progress"), foot(page, "Reset")];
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

test("Learn's letters say their number over the text, to a screen reader and in a tip; the keys do not repeat it", async ({
  page,
}) => {
  await demoLearn(page);
  const stats: LearnStats = await page.request.get("/api/learn/stats").then((r) => r.json());
  const focus = stats.letters.find((l) => l.char === stats.focus);
  const percent = `${Math.floor(focus?.level ?? 0)}%`;
  const work = onWay(page, stats.focus);
  await expect(work).toHaveAccessibleName(`${stats.focus.toUpperCase()} ${percent}`);
  const tip = page.locator("#tip");
  // a closed letter has no number, in its place on the way and on its key
  const next = stats.letters[stats.unlocked]?.char ?? "";
  for (const closed of [
    openLetters(page).getByRole("listitem").filter({ hasText: next }),
    page.locator(`[data-key="${next}"]`),
  ]) {
    await expect(closed).toHaveText(next, { ignoreCase: true });
    await closed.hover();
    await page.waitForTimeout(600);
    await expect(tip).toHaveCount(0);
  }
  await work.hover();
  await expect(tip).toHaveText(percent);
  await expect(page.locator("[data-board]")).not.toContainText(/\d/);
  const names = await page
    .locator("[data-key]")
    .evaluateAll((all) => all.map((el) => el.getAttribute("aria-label") ?? ""));
  expect(names.filter((name) => name.includes("%"))).toEqual([]);
});

test("the reset's panel goes with Esc or a click elsewhere and erases nothing", async ({ page }) => {
  await open(page, "learn");
  const rounds = async () => (await page.request.get("/api/export").then((r) => r.json())).rounds.length;
  const before = await rounds();
  const panel = await openReset(page);
  await expect(panel).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(panel).toHaveCount(0);
  await openReset(page);
  await page.locator("[data-text-window]").click();
  await expect(panel).toHaveCount(0);
  expect(await rounds()).toBe(before);
});

test("the reset is a quiet word in the footer of every mode once there are rounds, and says what it erased", async ({
  page,
}) => {
  await answered(page);
  await page.goto("/");
  const reset = foot(page, "Reset");
  const rounds = async () => (await page.request.get("/api/export").then((r) => r.json())).rounds.length;
  await expect(page.getByRole("button", { name: "Basics", exact: true })).toHaveAttribute("aria-current", "page");
  await expect(reset).toBeDisabled(); // nothing to erase
  await bring(page);
  await page.reload();
  for (const mode of ["Learn", "Reinforce", "Basics"]) {
    await page.getByRole("button", { name: mode, exact: true }).click();
    await expect(reset, mode).toBeEnabled();
    // as quiet as the buttons beside it: only the ways in its panel are red
    const quiet = await foot(page, "Save progress").evaluate((el) => getComputedStyle(el).color);
    await expect(reset, mode).toHaveCSS("color", quiet);
  }
  // another mode puts the panel away; nothing is erased before a click on one of the two ways
  const before = await rounds();
  const panel = await openReset(page);
  await expect(panel.getByRole("button", { name: "Cancel" })).toBeFocused();
  await expect(panel.getByRole("button", { name: "Reset Learn" })).toHaveAccessibleName(/can't undo/);
  for (const way of ["Reset Learn", "Reset all"])
    await expect(panel.getByText(way, { exact: true })).toHaveCSS("color", "rgb(248, 96, 94)");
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
  await expect(step).toHaveAccessibleName("Wave. 1 / 4");
  await (await openReset(page)).getByRole("button", { name: "Reset all" }).click();
  await expect(page.getByText("Everything has been reset.")).toBeVisible();
  await expect(step).toHaveAccessibleName("Fingers. 1 / 3");
  await expect(reset).toBeDisabled();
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
  await repick(page, "15 seconds");
  const text = await untyped(page);
  await page.keyboard.type(text.slice(0, 4), { delay: 60 });
  const left = await secondsLeft(page);
  const panel = await openReset(page);
  await expect(panel).toBeVisible();
  await expect(page.locator("[data-news]")).toHaveText("Paused"); // in place of the count
  await page.waitForTimeout(3500);
  await page.keyboard.press("Escape");
  await expect(panel).toHaveCount(0);
  await page.keyboard.press(text[4] === " " ? "Space" : (text[4] ?? "a"));
  // the same round goes on, at most the second that had begun before the question later
  await expect(page.locator("[data-text] > span[data-m='1']")).toHaveCount(5);
  expect(await secondsLeft(page)).toBeGreaterThanOrEqual(left - 1);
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
  await foot(page, "Reset").click();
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

test("a reset puts away a card between two rounds", async ({ page }) => {
  test.slow(); // a whole round at a human pace, beside the other tests
  await skilled(page);
  await toLearn(page);
  await typeLearn(page);
  const errors: string[] = [];
  page.on("pageerror", (err) => errors.push(String(err)));
  const card = page.getByRole("heading", { name: "You already type well" });
  await expect(card).toBeVisible();
  await (await openReset(page)).getByRole("button", { name: "Reset Learn" }).click();
  await expect(page.getByText("Learn has been reset.")).toBeVisible();
  await expect(card).toHaveCount(0);
  await expect(page.getByRole("region", { name: "Text to type" })).toHaveAttribute("aria-busy", "false");
  expect(errors).toEqual([]);
});

test("a key's tip names the keys hit instead of it, in both modes, and not on a card", async ({ page }) => {
  test.slow(); // a whole round at a human pace, beside the other tests
  await open(page, "practice", {}, "");
  const word = [{ char: "s", typed: "a" }, { char: "d", typed: "f" }, { char: "e" }].map((k) => ({
    ...k,
    ms: 200,
    errors: k.typed ? 1 : 0,
  }));
  const round = { level: 1, length: "words-30", wpm: 40, accuracy: 60, keys: Array(4).fill(word).flat() };
  expect((await page.request.post("/api/practice/results", { data: round })).ok()).toBe(true);
  await page.reload();
  for (const mode of ["Alt+3", "Alt+2"]) {
    await page.keyboard.press(mode);
    await expect(page.getByRole("region", { name: "Text to type" })).toHaveAttribute("aria-busy", "false");
    for (const [want, typed] of [
      ["S", "A"],
      ["D", "F"],
    ] as const) {
      await page.locator(`[data-key="${want.toLowerCase()}"]`).hover();
      await expect(page.locator("#tip")).toContainText(`Instead of ${want}: ${typed} 4×.`);
    }
  }
  await opensLetter(page);
  await typeLearn(page);
  await expect(page.getByRole("status")).toBeVisible();
  const key = page.locator('[data-key="s"]');
  await expect(key).toHaveAccessibleName("s");
  await page.mouse.move(1, 1);
  await key.hover();
  await page.waitForTimeout(600);
  await expect(page.getByRole("tooltip")).toHaveCount(0);
});

test("from the text Shift+Tab goes to the controls, and it says so", async ({ page }) => {
  await toPractice(page);
  await expect(page.getByRole("region", { name: "Text to type" })).toHaveAccessibleDescription(
    /Shift\+Tab goes to the controls\.$/,
  );
  await page.keyboard.press("Shift+Tab");
  expect(await page.evaluate(() => document.activeElement?.tagName)).not.toBe("BODY");
});

test("before a round the line under the text has the speed day by day, up to the newest day's in the number", async ({
  page,
}) => {
  await open(page, "practice");
  const line = page.locator("[data-pace]");
  const days = line.locator(".day");
  await expect(days).toHaveCount(21); // the demo has a round on each
  await days.last().hover();
  await expect(page.locator("#tip")).toHaveText(/^\w+ \d+ \d\d wpm$/);
  const speed = (await page.locator("#tip").textContent())?.split(" ").at(-2) ?? "";
  await expect(line.locator("[data-speed]")).toHaveText(speed);
  await days.first().hover();
  await expect(page.locator("#tip")).not.toHaveText(new RegExp(` ${speed} wpm$`));
  // the round takes its place, and a new text brings it back
  await page.keyboard.type((await untyped(page)).slice(0, 3), { delay: DELAY });
  await expect(days).toHaveCount(0);
  await page.keyboard.press("Tab");
  await expect(days).toHaveCount(21);
  await expect(line.locator("[data-speed]")).toHaveText(speed);
});

test("with no rounds the line under the text has a place for every word; then a bar comes with each, red with a mistake", async ({
  page,
}) => {
  await open(page, "practice", {}, "");
  const line = page.locator("[data-pace]");
  await expect(line.locator("[data-speed]")).toHaveText("0");
  const words = line.locator("[data-word]");
  const text = await untyped(page);
  await expect(line.locator(".empty")).toHaveCount(30);
  await expect(words).toHaveCount(0);
  const [one = "", two = "", ...rest] = text.split(" ");
  await page.keyboard.type(`${one} `, { delay: DELAY });
  await expect(words).toHaveCount(1);
  await page.keyboard.type(`${two.slice(0, -1)}${two.endsWith("x") ? "z" : "x"} `, { delay: DELAY });
  await expect(words).toHaveCount(2);
  await expect(line.locator(".empty")).toHaveCount(28);
  await expect(words.nth(0)).not.toHaveClass(/miss/);
  await expect(words.nth(1)).toHaveClass(/miss/);
  // the numbers come once there are three words, and a second, to tell from
  await page.keyboard.type(`${rest.slice(0, 5).join(" ")} `, { delay: DELAY });
  await expect.poll(async () => Number(await line.locator("[data-speed]").textContent())).toBeGreaterThan(20);
  await expect(line.locator("[data-accuracy]")).toHaveText(/^\d\d%$/);
  // the speed of a word is told where it is pointed at
  await words.nth(0).hover();
  await expect(page.locator("#tip")).toHaveText(new RegExp(`^${one} \\d+ wpm$`));
});

for (const [width, height] of [
  [1366, 768],
  [1320, 660],
  [1920, 1080],
  [1366, 480],
] as const)
  test(`the numbers of a round are as far from the text over them as from the keyboard, ${width}×${height}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await open(page, "practice");
    await page.keyboard.type((await untyped(page)).slice(0, 20), { delay: DELAY });
    await expect(page.locator("[data-word]").nth(2)).toBeVisible();
    await still(page);
    const { over, under } = await page.evaluate(() => {
      const box = (q: string) => document.querySelector(q)?.getBoundingClientRect() ?? new DOMRect();
      const pane = document.querySelector("[data-text-window]") ?? document.body;
      const { lineHeight, fontSize } = getComputedStyle(pane);
      const scale = pane.getBoundingClientRect().height / (pane as HTMLElement).offsetHeight;
      // the bars are as high as the digits, and the letters of a line stand this far over the end of its box (app.css)
      const size = Number.parseFloat(fontSize);
      const foot = ((Number.parseFloat(lineHeight) - size) / 2 + size * 0.07) * scale;
      return {
        over: box(".bars").top - box("[data-text-window]").bottom + foot,
        under: box(".board").top - box(".bars").bottom,
      };
    });
    expect(Math.abs(over - under), `${over.toFixed(1)} over, ${under.toFixed(1)} under`).toBeLessThanOrEqual(5);
  });

for (const [width, height] of [
  [1320, 660],
  [1920, 1080],
] as const)
  test(`the texts of the line under a round stay clear of each other, ${width}×${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.route(
      "**/portion",
      (route) => (route.request().postDataJSON().start ? route.continue() : route.abort()), // the round ends where its first words do
    );
    await tires(page); // the longest news there is
    await open(page, "practice", { lang: "ru", level: 9 }); // its words are the longest
    await typeRound(page);
    await expect(page.locator("[data-news]")).toHaveText(ru.tired);
    expect(await lastRound(page).evaluate(textProblems)).toEqual([]);
  });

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
    if (box.width < 2) continue;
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
