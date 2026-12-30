// What a round in progress survives: another mode opened and left, a slow or missing server, a key pressed out of habit.
// And what is shown of it when it is over.

import { expect, type Locator, type Page, test } from "@playwright/test";
import type { PracticeResult, PracticeStats } from "../src/core/api-types.ts";
import { en } from "../src/core/texts/en.ts";
import {
  atLevel,
  count,
  lastRound,
  letters,
  open,
  openReset,
  options,
  play,
  settings,
  still,
  untyped,
} from "./page.ts";

const DELAY = 40; // ms between presses: under the server's 400 wpm

/** right and wrong are the letters typed. */
const right = (page: Page) => page.locator("[data-text] > span[data-m='1']");
const wrong = (page: Page) => page.locator("[data-text] > span[data-m='2']");
const type = async (page: Page, n: number) => page.keyboard.type((await untyped(page)).slice(0, n), { delay: DELAY });
const result = lastRound;
/** onTheWay is an open letter of the way over Learn's text. */
const onTheWay = (page: Page, letter: string) =>
  page.locator("[data-letters]").getByRole("img", { name: new RegExp(`^${letter}\\b`, "i") });
/** STEADY is rounds at the last word level: no round moves it up, so no card of new words comes after one. */
const STEADY = atLevel(10);
/** safe is what a round says that waited while something else was on the screen. */
const safe = (page: Page) => page.getByText(en["pause.away"], { exact: true });

/** wordsHere types on until every word of a round of 30 is on the page. */
async function wordsHere(page: Page) {
  const words = async () => (await letters(page).allTextContents()).join("").split(" ").length;
  while ((await words()) < 30) await type(page, 10);
}

/** holdWords keeps the words after a round's first ones on their way until the returned function is called. */
async function holdWords(page: Page) {
  let release = () => {};
  const held = new Promise<void>((done) => {
    release = done;
  });
  let asked = 0;
  await page.route("**/portion", async (route) => {
    if (!route.request().postDataJSON().start) {
      asked++;
      await held;
    }
    await route.continue().catch(() => {}); // the page may be closed by now
  });
  return { release, asked: () => asked };
}

/** wordsEnd lets only a round's first words come: the round ends where they do, which is sooner. */
const wordsEnd = (page: Page) =>
  page.route("**/portion", (route) => (route.request().postDataJSON().start ? route.continue() : route.abort()));

/** holdSave keeps the answer to a round's end on its way until the returned function is called. */
async function holdSave(page: Page) {
  let release = () => {};
  const held = new Promise<void>((done) => {
    release = done;
  });
  await page.route("**/results", async (route) => {
    const response = await route.fetch();
    const json = await response.json();
    await held;
    await route.fulfill({ response, json: "newLetter" in json ? { ...json, newLetter: "k" } : json }).catch(() => {});
  });
  return release;
}

/** finish types the round to its end, as its words come. */
async function finish(page: Page, delay = DELAY) {
  while (!(await result(page).isVisible())) {
    await page.keyboard.type(await untyped(page), { delay });
    await page.waitForTimeout(100); // the next words, or the round's numbers
  }
}

test("a space typed out of habit after the last word leaves the round's numbers", async ({ page }) => {
  await open(page, "practice", {}, STEADY);
  await wordsEnd(page);
  await page.keyboard.press("Tab"); // a round of the first words only
  await type(page, 1000);
  await expect(result(page)).toBeVisible();
  await page.keyboard.press("Space");
  await expect(page.locator("section[aria-busy=false]")).toBeVisible();
  await page.keyboard.press("Space");
  await expect(result(page)).toBeVisible();
  await page.waitForTimeout(750); // the hands were still
  await type(page, 1);
  await expect(result(page)).toHaveCount(0);
  await expect(right(page)).toHaveCount(1);
});

test("letters typed after a quick look at another mode go to the mode the header names", async ({ page }) => {
  await open(page, "practice");
  await type(page, 6);
  const next = (await untyped(page)).slice(0, 8);
  await page.keyboard.press("Alt+2");
  await page.waitForTimeout(200);
  await page.keyboard.press("Alt+3");
  await page.waitForTimeout(50);
  await page.keyboard.type(next, { delay: DELAY });
  await expect(right(page)).toHaveCount(14);
  await expect(wrong(page)).toHaveCount(0);
  await page.waitForTimeout(500); // the next change comes at once
  await page.keyboard.press("Alt+2");
  await expect(page.getByRole("button", { name: "Learn", exact: true })).toHaveAttribute("aria-current", "page");
  await expect(onTheWay(page, "e")).toBeVisible();
  await expect(right(page)).toHaveCount(0);
  await expect(wrong(page)).toHaveCount(0);
});

for (const all of [false, true])
  test(`a round left while its next words are on their way comes back${all ? ", at its text's end too" : ""}`, async ({
    page,
  }) => {
    await open(page, "practice");
    const words = await holdWords(page);
    if (all) await type(page, 1000);
    else while (!words.asked()) await type(page, 1);
    const typed = await right(page).count();
    expect(typed).toBeGreaterThan(3);
    await page.keyboard.press("Alt+2");
    await expect(options(page)).toHaveCount(0);
    await expect(page.locator("[data-letters]")).toBeVisible();
    await page.keyboard.press("Alt+3");
    await expect(safe(page).or(page.getByText(en["pause.words"]))).toBeVisible();
    await expect(right(page)).toHaveCount(typed);
    const before = await letters(page).count();
    words.release();
    await expect.poll(() => letters(page).count()).toBeGreaterThan(before);
    await type(page, 3);
    await expect(right(page)).toHaveCount(typed + 3);
  });

test("the text stops with its last lines in sight: it does not scroll on for lines that do not come", async ({
  page,
}) => {
  await open(page, "practice");
  /** shown is the letters in the window, and how many lines of it have none. */
  const shown = () =>
    page.evaluate(() => {
      const box = document.querySelector("[data-text-window]")?.getBoundingClientRect() ?? new DOMRect();
      const at = [...document.querySelectorAll("[data-text] > span[data-m]")].map((el) => el.getBoundingClientRect());
      const line = at[0]?.height ?? 1;
      const low = Math.max(...at.map((r) => r.bottom));
      return { empty: Math.max(0, Math.round((box.bottom - low) / line)), top: Math.round(at[0]?.top ?? 0) };
    });
  await wordsHere(page);
  const tops = await letters(page).evaluateAll((all) => all.map((el) => (el as HTMLElement).offsetTop));
  await type(page, tops.indexOf(Math.max(...tops)) - 2 - (await right(page).count())); // to the end of the line before the last one
  await still(page);
  const before = await shown();
  expect(before.empty).toBe(0);
  // over the line's end, and on in the last one, which may be a short word: its last letter would end the round
  await type(page, Math.min(8, (await untyped(page)).length - 1));
  await still(page);
  expect(await shown()).toEqual(before);
});

test("at the end of the text the page says that the next words are on their way, not to press a key", async ({
  page,
}) => {
  await open(page, "practice");
  const words = await holdWords(page);
  await type(page, 1000);
  await page.evaluate(() => window.dispatchEvent(new Event("blur")));
  await expect(page.getByText(en["pause.words"])).toBeVisible();
  await expect(page.getByText(en["pause.away"], { exact: true })).toHaveCount(0);
  words.release();
  await expect(page.getByText(en["pause.words"])).toHaveCount(0);
  const typed = await right(page).count();
  await type(page, 2);
  await expect(right(page)).toHaveCount(typed + 2);
});

test("a Learn round whose save is slow does not come over the next one, begun meanwhile", async ({ page }) => {
  await open(page, "learn");
  const release = await holdSave(page);
  await wordsEnd(page);
  await type(page, 1000);
  await expect(page.getByText(en["save.saving"])).toBeVisible();
  await (await openReset(page)).getByRole("button", { name: "Reset Learn" }).click();
  await expect(page.locator("#reset")).toHaveCount(0);
  await expect(page.getByText(en["save.saving"])).toHaveCount(0);
  await expect(page.locator("section[aria-busy=false]")).toBeVisible();
  await type(page, 6);
  const saved = page.waitForResponse("**/api/learn/stats?*");
  release();
  await saved;
  await page.waitForTimeout(300);
  await expect(page.locator(".arrived")).toHaveCount(0); // no key of a new letter
  await expect(page.getByRole("status")).toHaveCount(0); // and no card
  await type(page, 4);
  await expect(right(page)).toHaveCount(10);
});

test("a Practice round whose save is slow leaves the keys to the next one, begun meanwhile", async ({ page }) => {
  await open(page, "practice");
  await wordsEnd(page);
  const release = await holdSave(page);
  await page.keyboard.press("Tab"); // a round of the first words only
  await type(page, 1000);
  await expect(page.getByText(en["save.saving"])).toBeVisible();
  await (await openReset(page)).getByRole("button", { name: "Reset all" }).click();
  await expect(page.locator("#reset")).toHaveCount(0);
  await expect(page.locator("section[aria-busy=false]")).toBeVisible();
  await expect(wrong(page)).toHaveCount(0);
  await type(page, 6);
  const saved = page.waitForResponse("**/api/practice/stats?*");
  release();
  await saved;
  await page.waitForTimeout(300);
  await type(page, 4);
  await expect(right(page)).toHaveCount(10);
  await expect(result(page)).toHaveCount(0);
});

test("Tab with no server leaves the round in progress to be typed on", async ({ page }) => {
  await open(page, "learn");
  await type(page, 5);
  await page.route("**/portion", (route) => route.abort());
  await page.keyboard.press("Tab");
  await expect(page.getByText(en.server)).toBeVisible();
  await type(page, 3);
  await expect(right(page)).toHaveCount(8);
});

test("stats that do not come after a saved round are said for long enough to read, over the next text", async ({
  page,
}) => {
  test.slow(); // a whole round
  await open(page, "practice", {}, STEADY);
  let saved = false;
  await page.route("**/results", async (route) => {
    await route.continue();
    saved = true;
  });
  await page.route("**/practice/stats?*", (route) => (saved ? route.abort() : route.continue()));
  await finish(page);
  await expect(page.getByRole("region", { name: "Text to type" })).toHaveAttribute("aria-busy", "false");
  await page.waitForTimeout(1000); // the text came at once, and says nothing of the numbers, which are still the old ones
  await expect(page.getByText(en.server)).toBeVisible();
});

test("the server away for one portion of a round: the message about it goes once the next words are in", async ({
  page,
}) => {
  test.slow(); // most of a round
  await open(page, "practice");
  const message = page.getByText(en.server);
  let asked = 0;
  await page.route("**/portion", (route) => (++asked === 1 ? route.abort() : route.continue()));
  for (let n = 0; n < 200 && !(await message.count()); n++) await type(page, 1);
  await expect(message).toBeVisible();
  for (let n = 0; n < 200 && asked < 2; n++) await type(page, 1);
  await expect(message).toHaveCount(0); // in the middle of the round, over whose text it would stand to its end
  await expect(result(page)).toHaveCount(0);
});

test("a click on the way of letters or on a key in the middle of a round of Learn leaves the round", async ({
  page,
}) => {
  await open(page, "learn");
  await type(page, 5);
  await onTheWay(page, "e").click();
  await page.locator('[data-key="e"]').click({ force: true });
  await type(page, 1);
  await expect(right(page)).toHaveCount(6);
});

type Standing = Partial<PracticeStats["standing"]>;
/** standsAt gives the stats of Practice this standing once a round is typed, as the server says it then, and another one
 * until then. */
const standsAt = (page: Page, standing: Standing, before: Standing = {}) =>
  page.route("**/api/practice/stats?*", async (route) => {
    const response = await route.fetch();
    const body: PracticeStats = await response.json();
    const typed = await page.locator("[data-text] > span[data-m='1']").count();
    body.standing = { ...body.standing, ...(typed ? standing : before) };
    await route.fulfill({ response, json: body });
  });

test("a line beside the numbers says what the last round changed, in the accent, until the next one begins", async ({
  page,
}) => {
  await wordsEnd(page);
  await page.route("**/api/practice/results", async (route) => {
    const response = await route.fetch();
    const body: PracticeResult = await response.json();
    body.newGoal = 40;
    await route.fulfill({ response, json: body });
  });
  await standsAt(page, { level: 2, moved: 0, passes: 2 }, { level: 2, passes: 1 });
  await open(page, "practice");
  const said = page.locator("[data-news]");
  const row = ["top 500 words", "goal 30"];
  expect(await settings(page)).toEqual(row);
  await type(page, 1000);
  await expect(result(page)).toBeVisible();
  await expect(said).toHaveText("goal 30 → 40");
  const color = (of: Locator) => of.evaluate((el) => getComputedStyle(el).color);
  const plain = page.locator("[data-pace] .unit");
  for (const theme of ["dark", "light"]) {
    if (theme === "light") {
      await page.getByRole("button", { name: /theme$/ }).click();
      await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    }
    expect(await color(said), theme).not.toBe(await color(plain));
  }
  // what the rounds are made of stands over the text as before, and a space begins no round
  expect(await settings(page)).toEqual(row);
  await page.waitForTimeout(750);
  await page.keyboard.press("Space");
  await expect(said).toHaveText("goal 30 → 40");
  await expect(count(page)).toHaveCount(0);
  await type(page, 1);
  await expect(said).toBeEmpty();
  await expect(count(page)).toHaveText("0 / 30");
});

for (const size of [
  { width: 1320, height: 660 },
  { width: 1920, height: 1080 },
])
  test(`a new word level is a card of its own with some of its words, and the row over it marks the level, ${size.width}×${size.height}`, async ({
    page,
  }) => {
    await page.setViewportSize(size);
    await wordsEnd(page);
    await standsAt(page, { level: 3, moved: 1 }, { level: 2, moved: 0 });
    const begun: number[] = []; // the word level of each round's first words
    page.on("request", (r) => {
      if (r.url().endsWith("/portion") && r.postDataJSON().start) begun.push(r.postDataJSON().level);
    });
    await open(page, "practice");
    await type(page, 1000);
    const card = page.getByRole("status").filter({ has: page.getByRole("heading") });
    await expect(card.getByRole("heading", { name: "New words: top 1000" })).toBeVisible();
    expect(await settings(page)).toContain("top 1k words"); // the level is marked in one place
    await expect(card.getByRole("list")).toHaveCount(0);
    const some = card.locator("p");
    await expect(some).toHaveText(/^Among them: [a-z]+( [a-z]+){7}$/);
    await still(page);
    // the words open nothing, so they have no side, which is the sign of a key of the page
    expect(
      await some
        .locator(".word")
        .first()
        .evaluate((el) => getComputedStyle(el).boxShadow),
    ).toBe("none");
    // the words and the button have their own room, no wider than the board, which covers nothing
    const board = await page.locator("[data-board]").boundingBox();
    const go = card.getByRole("button", { name: "Start" });
    for (const part of [some, go]) {
      const box = await part.boundingBox();
      expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual((board?.x ?? 0) + (board?.width ?? 0) + 1);
      expect((box?.y ?? 0) + (box?.height ?? 0)).toBeLessThanOrEqual(board?.y ?? 0);
    }
    // it stays until it is closed, and then the round is of the new words
    await page.waitForTimeout(600);
    await page.keyboard.press("Enter");
    await expect(card).toHaveCount(0);
    expect(await settings(page)).toContain("top 1k words");
    expect(begun.at(-1)).toBe(3);
  });

test("Practice lights the key to press through the whole round, whatever an older version of the site kept", async ({
  page,
}) => {
  await open(page, "practice", { light: false });
  const lit = page.locator(".board .cap.now");
  for (let i = 0; i < 12; i++) {
    const next = (await untyped(page))[0] ?? "";
    await expect(lit).toHaveAttribute("data-key", next);
    await page.keyboard.press(next);
    await page.waitForTimeout(550); // one key lights twice a second at most
  }
});

test("a round that ends in the middle of its text has no key to press until the next text is there", async ({
  page,
}) => {
  let answer = () => {};
  const held = new Promise<void>((done) => {
    answer = done;
  });
  await page.route("**/api/learn/stats?*", async (route) => {
    const response = await route.fetch();
    const check = { ready: true, words: 15, wpm: 0, lives: 1 };
    await route.fulfill({ response, json: { ...(await response.json()), check } });
  });
  await open(page, "learn");
  await page.route("**/api/learn/results", async (route) => {
    await held;
    await route.continue();
  });
  const lit = page.locator(".board .cap.now");
  await expect(lit).toHaveCount(1);
  await type(page, 3);
  await page.keyboard.press((await untyped(page))[0] === "x" ? "q" : "x"); // the only life
  await expect(lit).toHaveCount(0);
  answer();
  await expect(lit).toHaveCount(1);
  // a text asked for in the middle of a round leaves the key lit while it is on its way
  await type(page, 3);
  let send = () => {};
  const waits = new Promise<void>((done) => {
    send = done;
  });
  await page.route("**/api/learn/portion", async (route) => {
    await waits;
    await route.continue();
  });
  const asked = page.waitForRequest("**/api/learn/portion");
  const came = page.waitForResponse("**/api/learn/portion");
  await page.keyboard.press("Tab");
  await asked;
  await page.waitForTimeout(300);
  await expect(lit).toHaveCount(1);
  send();
  await came;
  await expect(right(page)).toHaveCount(0);
  await expect(lit).toHaveCount(1);
});

test("the bars of the tempo in Learn change twice a second at most, however fast the keys are", async ({ page }) => {
  await open(page, "learn", {}, "");
  await page.evaluate(() => {
    const times: number[] = [];
    Object.assign(window, { times });
    const bars = document.querySelector("[data-tempo] .bars");
    if (!bars) return;
    new MutationObserver(() => times.push(performance.now())).observe(bars, { subtree: true, childList: true });
  });
  await type(page, 60);
  await page.waitForTimeout(600);
  const times = await page.evaluate(() => (window as unknown as { times: number[] }).times);
  expect(times.length).toBeGreaterThan(1);
  expect(Math.min(...times.slice(1).map((t, i) => t - (times[i] ?? 0)))).toBeGreaterThan(450);
});

test("the letters of Learn fill twice a second at most, however fast the keys are", async ({ page }) => {
  await open(page, "learn", {}, ""); // six letters at 0 %, so every press moves one
  await page.evaluate(() => {
    const times: Record<string, number[]> = {};
    Object.assign(window, { times });
    const line = document.querySelector("[data-letters]");
    if (!line) return;
    new MutationObserver((all) => {
      for (const { target } of all) {
        const name = (target as Element).getAttribute("aria-label")?.[0] ?? "";
        times[name] = [...(times[name] ?? []), performance.now()];
      }
    }).observe(line, { subtree: true, attributeFilter: ["aria-label"] });
  });
  // right and wrong in turn: every press would move a letter, one way and back
  for (let n = 0; n < 60; n++) {
    await page.keyboard.press(n % 2 ? "Backspace" : ((await untyped(page))[0] ?? "a").replace(" ", "Space"));
    await page.waitForTimeout(20);
  }
  await type(page, 20);
  await page.waitForTimeout(600);
  const times = await page.evaluate(() => (window as unknown as { times: Record<string, number[]> }).times);
  const gaps = Object.values(times).flatMap((at) => at.slice(1).map((t, i) => t - (at[i] ?? 0)));
  expect(gaps.length).toBeGreaterThan(0);
  expect(Math.min(...gaps)).toBeGreaterThan(450);
});

test("Reinforce's line stands under the text before a round as in it, and nothing under it moves", async ({ page }) => {
  await open(page, "practice", {}, "");
  const line = page.locator("[data-pace]");
  await expect(line).toBeVisible();
  await expect(line.locator("[data-speed]")).toHaveText("0");
  await expect(count(page)).toHaveText("0 / 30");
  const place = () =>
    line.evaluate((el) => {
      const { top, height, left, width } = el.getBoundingClientRect();
      return [top, height, left, width].map(Math.round);
    });
  const before = await place();
  expect(before[1]).toBeGreaterThan(20);
  await type(page, 12);
  await expect(line).toBeVisible();
  expect(await place()).toEqual(before);
});

test("the keys have their fingers' colours in Learn, and none in Reinforce but the next key's", async ({ page }) => {
  /** the colours of the keys but the next one, which is lit: the fingers they are for, and those drawn */
  const colours = () =>
    page.locator(".board .cap.open:not(.now)").evaluateAll((all) => {
      const fingers = new Set(all.map((el) => getComputedStyle(el).getPropertyValue("--c")));
      const drawn = new Set(all.map((el) => getComputedStyle(el.querySelector(".face") ?? el).backgroundColor));
      return { fingers: fingers.size, drawn: drawn.size };
    });
  const faces = async () => (await colours()).drawn;
  await open(page, "learn");
  const { fingers } = await colours();
  expect(fingers).toBeGreaterThanOrEqual(3); // the little finger has one key open, and it may be the lit one
  await expect.poll(faces).toBe(fingers);
  await page.keyboard.press("Alt+3");
  await expect(page.locator("[data-tempo]")).toHaveCount(0); // Learn has left
  await expect.poll(faces).toBe(1);
  await expect(page.locator(".board .cap.now")).toHaveCount(1);
});

test("each step of Basics has its own ring: the one just typed through is ticked as the next one begins empty", async ({
  page,
}) => {
  await open(page, "basics", { basics: { step: "hands", round: 2, done: [] } });
  const steps = page.getByRole("list", { name: "Steps" }).locator(".step");
  const left = () =>
    steps
      .locator(".run")
      .evaluateAll((all) => all.map((el) => Number.parseFloat(getComputedStyle(el).strokeDashoffset)));
  const ticks = () =>
    steps.locator(".tick").evaluateAll((all) => all.map((el) => getComputedStyle(el).display !== "none"));
  expect(await ticks()).toEqual([false, false, false, false]);
  await play(page); // the step's last round
  await expect(page.getByRole("list", { name: "Steps" }).locator("[aria-current=step]")).toHaveAccessibleName(
    `${en["basics.name.wave"]}. 1 / 4`,
  );
  await expect(steps.first()).toHaveAccessibleName("Fingers. done");
  await expect.poll(left).toEqual([0, 100, 100, 100]);
  expect(await ticks()).toEqual([true, false, false, false]);
});

test("a round better than every one before is called the best, and one no better is not", async ({ page }) => {
  test.slow(); // two whole rounds
  await open(page, "practice", {}, STEADY);
  await finish(page);
  await expect(result(page)).toContainText("best");
  await page.keyboard.press("Tab");
  await expect(result(page)).toHaveCount(0);
  await expect(page.locator("section[aria-busy=false]")).toBeVisible();
  await finish(page, 2 * DELAY);
  await expect(result(page)).not.toContainText("best");
});

test("whoever types slowly has longer gaps: a letter pressed on from the last round begins no new one", async ({
  page,
}) => {
  // a round of a few words, as it is typed slowly
  await page.route("**/portion", async (route) => {
    if (!route.request().postDataJSON().start) return route.abort();
    const response = await route.fetch();
    const body = await response.json();
    await route.fulfill({ response, json: { ...body, words: body.words.slice(0, 1) } });
  });
  await open(page, "practice", {}, STEADY);
  while (!(await result(page).isVisible())) {
    await type(page, 1);
    await page.waitForTimeout(720);
  }
  await type(page, 1);
  await expect(result(page)).toBeVisible();
  await expect(right(page)).toHaveCount(0);
  await page.waitForTimeout(2000); // a pause, even for them
  await type(page, 1);
  await expect(result(page)).toHaveCount(0);
  await expect(right(page)).toHaveCount(1);
});

test("whoever types the next text without a pause loses no letter of it", async ({ page }) => {
  test.slow(); // a whole round
  await open(page, "practice", {}, STEADY);
  await finish(page);
  const next = (await untyped(page)).slice(0, 20);
  await page.keyboard.type(`qz ${next}`, { delay: 120 }); // first what the hand types on from the last round
  await expect(result(page)).toHaveCount(0);
  await expect(right(page)).toHaveCount(next.length);
  await expect(wrong(page)).toHaveCount(0);
});

test("a hand that corrects as the round ends leaves its numbers", async ({ page }) => {
  await wordsEnd(page);
  await open(page, "practice");
  await type(page, 1000);
  await expect(result(page)).toBeVisible();
  // read out at once, while on the screen they still run up
  const said = page.locator("#controls + [aria-live]");
  const [speed = "", accuracy = ""] = ((await said.textContent()) ?? "").match(/\d+/g) ?? [];
  for (const key of ["x", "j", "Backspace", "Backspace", "Backspace", "Backspace", "d", "g"]) {
    await page.keyboard.press(key);
    await page.waitForTimeout(190);
  }
  await expect(result(page).locator("[data-speed]")).toHaveText(speed);
  await expect(result(page).locator("[data-accuracy]")).toHaveText(`${accuracy}%`);
  await expect(right(page)).toHaveCount(0);
  await expect(wrong(page)).toHaveCount(0);
});

test("after a pause a key that types nothing does not hold the next round back", async ({ page }) => {
  test.slow(); // a whole round
  await open(page, "practice", {}, STEADY);
  await finish(page);
  await page.waitForTimeout(800); // the hands were still
  for (const key of ["Shift", "Escape", "Backspace"]) await page.keyboard.press(key);
  await type(page, 1);
  await expect(right(page)).toHaveCount(1);
});
