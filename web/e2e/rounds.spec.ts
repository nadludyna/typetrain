// What a round in progress survives: another mode opened and left, a slow or missing server, a key pressed out of habit.
// And what is shown of it when it is over.

import { expect, type Locator, type Page, test } from "@playwright/test";
import type { PracticeResult, PracticeStats } from "../src/core/api-types.ts";
import { en } from "../src/core/texts/en.ts";
import {
  count,
  lastRound,
  letters,
  open,
  openReset,
  options,
  pick,
  picked,
  play,
  still,
  typeLearn,
  untyped,
} from "./page.ts";

const DELAY = 40; // ms between presses: under the server's 400 wpm

/** right and wrong are the letters typed. */
const right = (page: Page) => page.locator("[data-text] > span[data-m='1']");
const wrong = (page: Page) => page.locator("[data-text] > span[data-m='2']");
const type = async (page: Page, n: number) => page.keyboard.type((await untyped(page)).slice(0, n), { delay: DELAY });
const result = lastRound;
/** onTheWay is a letter of the way over Learn's text: an open one is a button that picks it to practise. */
const onTheWay = (page: Page, letter: string) =>
  page.locator(".way").getByRole("button", { name: new RegExp(`^${letter}\\b`, "i") });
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
  await open(page, "practice");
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
  await expect(count(page)).toHaveText("0 / 15"); // no round begun
  await expect(onTheWay(page, "e")).toBeEnabled();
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
    await expect(count(page)).toHaveText("0 / 15");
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

test("the first key of a sprint starts its own time, though the text came before the stats", async ({ page }) => {
  await open(page, "practice", { kind: "sprint", sprint: 60 });
  await page.route("**/api/practice/stats?*", async (route) => {
    await new Promise((done) => setTimeout(done, 500));
    await route.continue();
  });
  await page.reload();
  await expect(letters(page).first()).toBeVisible();
  await page.evaluate(() => {
    const said = new Set<string>();
    const frame = () => {
      const now = document.querySelector("[data-count]")?.textContent?.trim();
      if (now) said.add(now);
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
    Object.assign(window, { said });
  });
  await type(page, 3);
  await page.waitForTimeout(400);
  const said = await page.evaluate(() => [...(window as unknown as { said: Set<string> }).said]);
  expect(said).toContain("60 s");
  expect(said.filter((s) => !/^(60|59)\ss$/.test(s))).toEqual([]);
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
  await open(page, "practice", { words: 15 });
  let saved = false;
  await page.route("**/results", async (route) => {
    await route.continue();
    saved = true;
  });
  await page.route("**/practice/stats?*", (route) => (saved ? route.abort() : route.continue()));
  await type(page, 1000);
  await expect(result(page)).toBeVisible();
  await expect(page.getByRole("region", { name: "Text to type" })).toHaveAttribute("aria-busy", "false");
  await page.waitForTimeout(1000); // the text came at once, and says nothing of the numbers, which are still the old ones
  await expect(page.getByText(en.server)).toBeVisible();
});

test("a message about something else than the text stays while the next words come", async ({ page }) => {
  await open(page, "practice", { words: 15 });
  await page.route("**/api/**", (route) => route.abort());
  await options(page).getByRole("button", { name: "+" }).click(); // the next goal
  const message = page.getByText(en.server);
  await expect(message).toBeVisible();
  for (let n = 0; n < 35; n++) await type(page, 1); // the round has all its words: it asks for none
  await expect(message).toBeVisible();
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

test("a click on an open letter in the middle of a round of Learn leaves the round", async ({ page }) => {
  await open(page, "learn");
  const letter = onTheWay(page, "e");
  await expect(letter).toBeEnabled();
  await type(page, 5);
  await expect(letter).toBeDisabled();
  await letter.click({ force: true });
  await page.locator('[data-key="e"]').click({ force: true });
  await type(page, 1);
  await expect(right(page)).toHaveCount(6);
  await expect(letter).toHaveAttribute("aria-pressed", "false");
});

test("a sprint stops while another mode is open", async ({ page }) => {
  await open(page, "practice", { kind: "sprint", sprint: 15 });
  await type(page, 5);
  await page.keyboard.press("Alt+2");
  await page.waitForTimeout(2500);
  await page.keyboard.press("Alt+3");
  await expect(safe(page)).toBeVisible();
  await type(page, 1);
  await expect(safe(page)).toHaveCount(0);
  expect(Number.parseInt((await count(page).textContent()) ?? "", 10)).toBeGreaterThanOrEqual(14);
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
  await open(page, "practice", { level: 2 });
  const said = page.locator("[data-news]");
  const settings = ["top 500 words", "30 words", "goal 30"];
  expect(await picked(page)).toEqual(settings);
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
  expect(await picked(page)).toEqual(settings);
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
    await standsAt(page, { level: 3, moved: 1 });
    const begun: number[] = []; // the word level of each round's first words
    page.on("request", (r) => {
      if (r.url().endsWith("/portion") && r.postDataJSON().start) begun.push(r.postDataJSON().level);
    });
    await open(page, "practice", { level: 2 });
    await type(page, 1000);
    const card = page.getByRole("status").filter({ has: page.getByRole("heading") });
    await expect(card.getByRole("heading", { name: "New words: top 1000" })).toBeVisible();
    expect(await picked(page)).toContain("top 1k words"); // the level is marked in one place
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
    expect(await picked(page)).toContain("top 1k words");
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
  test.slow(); // a sprint of fifteen seconds
  let answer = () => {};
  const held = new Promise<void>((done) => {
    answer = done;
  });
  await open(page, "practice");
  await pick(page, "15 seconds");
  await page.route("**/api/practice/results", async (route) => {
    await held;
    await route.continue();
  });
  const lit = page.locator(".board .cap.now");
  await expect(lit).toHaveCount(1);
  await type(page, 3);
  await page.waitForTimeout(7000); // no longer still than that: the clock of whoever is away stops
  await type(page, 1);
  await expect(lit).toHaveCount(0, { timeout: 12_000 }); // the time is up
  answer();
  await expect(lit).toHaveCount(1);
  // a text asked for in the middle of a round leaves the key lit while it is on its way
  await type(page, 3);
  let send = () => {};
  const waits = new Promise<void>((done) => {
    send = done;
  });
  await page.route("**/api/practice/portion", async (route) => {
    await waits;
    await route.continue();
  });
  const asked = page.waitForRequest("**/api/practice/portion");
  const came = page.waitForResponse("**/api/practice/portion");
  await page.keyboard.press("Tab");
  await asked;
  await page.waitForTimeout(300);
  await expect(lit).toHaveCount(1);
  send();
  await came;
  await expect(right(page)).toHaveCount(0);
  await expect(lit).toHaveCount(1);
});

test("a round of 15 words is 15 words long, and counts like one of 30", async ({ page }) => {
  await open(page, "practice");
  const left = async () =>
    (await page.request.get("/api/practice/stats?since=0").then((r): Promise<PracticeStats> => r.json())).standing
      .passes;
  const before = await left();
  const sent = page.waitForRequest("**/api/practice/results");
  await pick(page, "15 words");
  expect(await picked(page)).toEqual(["top 200 words", "15 words", "goal 30"]);
  await type(page, 1);
  await expect(count(page)).toHaveText("0 / 15");
  await finish(page);
  expect((await sent).postDataJSON()).toMatchObject({ length: "words-15" });
  await expect.poll(left).toBe(before - 1); // one round less to the next words
});

/** lineRuns notes how far these lines are, frame by frame, until the returned function is called. */
async function lineRuns(page: Page, lines: string) {
  await page.evaluate((lines) => {
    const seen: { line: number; at: number }[] = [];
    const known: Element[] = [];
    const frame = () => {
      for (const line of document.querySelectorAll<HTMLElement>(lines)) {
        if (!line.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
        if (!known.includes(line)) known.push(line);
        const [bar, track] = [line.getBoundingClientRect(), (line.parentElement ?? line).getBoundingClientRect()];
        seen.push({ line: known.indexOf(line), at: ((bar.right - track.left) / track.width) * 100 });
      }
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
    Object.assign(window, { seen });
  }, lines);
  return () =>
    page.evaluate(() => {
      const { seen } = window as unknown as { seen: { line: number; at: number }[] };
      const last = new Map<number, number>();
      const back = seen.filter(({ line, at }) => {
        const before = last.get(line);
        last.set(line, at);
        // at the very start of its way at once is a new way, not a run back
        return before !== undefined && at > 0.1 && at < before - 0.1;
      });
      return { ran: Math.max(...seen.map(({ at }) => at)), back };
    });
}

test("the bar of a letter in Learn never runs back in a round with no mistake, nor when it is saved", async ({
  page,
}) => {
  await open(page, "learn");
  const runs = await lineRuns(page, "[data-marks] .bar i");
  await typeLearn(page, { delay: DELAY });
  await expect(page.locator("[data-marks] [data-accuracy]")).toBeVisible();
  await page.waitForTimeout(600);
  const { ran, back } = await runs();
  expect(ran).toBeGreaterThan(20);
  expect(back).toEqual([]);
});

test("the bars of Learn move twice a second at most, however fast the keys are", async ({ page }) => {
  await open(page, "learn", {}, ""); // six letters at 0 %, so every press moves one
  await page.evaluate(() => {
    const times: Record<string, number[]> = {};
    Object.assign(window, { times });
    const line = document.querySelector("[data-marks]");
    if (!line) return;
    new MutationObserver((all) => {
      for (const { target } of all) {
        const name = (target as Element).getAttribute("aria-label") ?? "";
        times[name] = [...(times[name] ?? []), performance.now()];
      }
    }).observe(line, { subtree: true, attributeFilter: ["aria-valuenow"] });
  });
  // right and wrong in turn: every press would move a bar, one way and back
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
  await expect(page.locator("[data-marks]")).toHaveCount(0); // Learn has left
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
  await open(page, "practice");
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
  test.slow(); // a sprint of fifteen seconds
  await open(page, "practice", { kind: "sprint", sprint: 15 });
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
  await open(page, "practice");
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
  await open(page, "practice");
  await finish(page);
  await page.waitForTimeout(800); // the hands were still
  for (const key of ["Shift", "Escape", "Backspace"]) await page.keyboard.press(key);
  await type(page, 1);
  await expect(right(page)).toHaveCount(1);
});
