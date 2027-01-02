// What a round in progress survives: another mode opened and left, a slow or missing server, a key pressed out of habit.
// And what is shown of it when it is over.

import { expect, type Page, test } from "@playwright/test";
import type { PracticeStats } from "../src/core/api-types.ts";
import { en } from "../src/core/texts/en.ts";
import {
  atLevel,
  back,
  count,
  goOn,
  letters,
  open,
  openReset,
  options,
  play,
  result,
  settings,
  still,
  text,
  toProgress,
  typeRound,
  untyped,
  visit,
  wordsEnd,
} from "./page.ts";

const DELAY = 40; // ms between presses: under the server's 400 wpm

/** right and wrong are the letters typed. */
const right = (page: Page) => page.locator("[data-text] > span[data-m='1']");
const wrong = (page: Page) => page.locator("[data-text] > span[data-m='2']");
const type = async (page: Page, n: number) => page.keyboard.type((await untyped(page)).slice(0, n), { delay: DELAY });
/** onTheWay is an open letter of the way over Learn's text. */
const onTheWay = (page: Page, letter: string) =>
  page.locator("[data-letters]").getByRole("img", { name: new RegExp(`^${letter}\\b`, "i") });
/** STEADY is rounds at the last word level: no round moves it up, so no card of new words comes after one. */
const STEADY = atLevel(10);

/** wordsHere types on until every word of a round is on the page. */
async function wordsHere(page: Page) {
  const words = async () => (await letters(page).allTextContents()).join("").trim().split(" ").length;
  while ((await words()) < 25) await type(page, 10);
}

/** holdWords keeps the words after a round's first ones (Learn) on their way until the returned function is called. */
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

test("a round over stays, whatever is typed on, until Enter begins the next one", async ({ page }) => {
  await open(page, "practice", {}, STEADY);
  await typeRound(page);
  for (const key of ["Space", "a", "Backspace", "Escape", "x"]) await page.keyboard.press(key);
  await page.keyboard.press("Enter"); // pressed on from the round: the hands were not still
  await expect(result(page)).toBeVisible();
  await page.waitForTimeout(3000); // nothing goes on by itself
  await expect(result(page)).toBeVisible();
  await goOn(page);
  await type(page, 1); // no pause is asked for after it
  await expect(right(page)).toHaveCount(1);
  await expect(count(page)).toHaveText("0 / 25");
});

test("the button of a finished round begins the next one, as Enter does", async ({ page }) => {
  await wordsEnd(page);
  await open(page, "practice", {}, STEADY);
  await typeRound(page);
  await result(page).getByRole("button", { name: en.go }).click();
  await expect(result(page)).toHaveCount(0);
  await type(page, 3);
  await expect(right(page)).toHaveCount(3);
});

test("a word with a mistake comes back at the end of the text until it is right, and the round then says which it was", async ({
  page,
}) => {
  await open(page, "learn", {}, "");
  const words = (await untyped(page)).trim().split(" ");
  expect(words).toHaveLength(24); // the last of the 25 comes while these are typed
  for (const word of words) expect(word).toContain("s");
  const [first = "", ...others] = words;
  const wrong = first.endsWith("s") ? "a" : "s";
  await page.keyboard.type(`${first.slice(0, -1)}${wrong} ${others.join(" ")} `, { delay: DELAY });
  await expect.poll(() => untyped(page)).not.toBe("");
  await page.keyboard.type(await untyped(page), { delay: DELAY }); // the 25th
  await expect(page.locator("[data-text] .back")).toHaveText([...first]);
  await expect(result(page)).toHaveCount(0);
  await expect(page.locator("[data-way] .miss")).toHaveCount(1);
  await typeRound(page, DELAY);
  await expect(result(page).getByRole("heading", { level: 2 })).toHaveText("24 of 25 words correct Mistakes come back");
  await expect(result(page).locator(".flaw")).toHaveText([first]);
  await expect(result(page).locator(".word"), "every word of the round").toHaveCount(25);
  await expect(result(page).getByText(`${en["result.mistakes"]}: ${first}`)).toBeAttached();
  await expect(result(page).locator(".bad")).toHaveText([first.slice(-1)]);
  await expect(page.locator("[data-way] .miss")).toHaveCount(1); // the result keeps the first attempt
  await expect(onTheWay(page, "s")).toHaveAccessibleName("S 50%");
});

test("a word with a mistake is seen to go to the end of the text, and can be typed there at once", async ({ page }) => {
  await open(page, "learn", {}, "");
  await page.evaluate(() => {
    const seen: string[] = [];
    new MutationObserver(() => {
      for (const one of document.querySelectorAll(".sky .flying")) seen.push(one.textContent?.trim() ?? "");
    }).observe(document.body, { subtree: true, childList: true });
    Object.assign(window, { seen });
  });
  await page.keyboard.type(await untyped(page), { delay: DELAY });
  await expect.poll(() => untyped(page)).not.toBe(""); // the 25th word
  const last = (await untyped(page)).trim();
  await page.keyboard.type(`${last.slice(0, -1)}q`, { delay: DELAY });
  await expect.poll(() => page.evaluate(() => Reflect.get(window, "seen"))).toContain(last);
  await page.keyboard.type(` ${last}`, { delay: DELAY });
  await expect(result(page)).toBeVisible();
  await expect(page.locator(".sky")).toHaveCount(0);
});

test("every word typed right moves the bar of the level on", async ({ page }) => {
  await open(page, "practice");
  const bar = page.locator("[data-standing] .track i");
  const wide = () => bar.evaluate((el) => Number.parseFloat(getComputedStyle(el).scale));
  const before = await wide();
  const text = await untyped(page);
  await page.keyboard.type(text.slice(0, text.indexOf(" ") + 1), { delay: DELAY });
  await expect.poll(wide).toBeCloseTo(before + 0.01, 3);
});

test("no letter begins the next text: what is typed on from a round is not taken for it", async ({ page }) => {
  await wordsEnd(page);
  await open(page, "learn", {}, "");
  let texts = 0;
  page.on("request", (r) => {
    if (r.url().endsWith("/portion") && r.postDataJSON().start) texts++; // not the last words of this round
  });
  await typeRound(page);
  await page.keyboard.type("sad lad ", { delay: DELAY });
  await expect(result(page)).toBeVisible();
  await expect(text(page)).toHaveAttribute("aria-busy", "false");
  expect(texts).toBe(0);
});

test("letters typed right after Progress is left go to the text that comes back", async ({ page }) => {
  await open(page, "practice");
  await type(page, 6);
  const next = (await untyped(page)).slice(0, 8);
  await toProgress(page); // the screen changes twice a second at most: the way back waits, and so do the letters
  await page.getByRole("button", { name: en["nav.back"], exact: true }).click();
  await page.keyboard.type(next, { delay: DELAY });
  await expect(right(page)).toHaveCount(14);
  await expect(wrong(page)).toHaveCount(0);
});

for (const all of [false, true])
  test(`a round left while its next words are on their way comes back${all ? ", at its text's end too" : ""}`, async ({
    page,
  }) => {
    await open(page, "learn");
    const words = await holdWords(page);
    if (all) await type(page, 1000);
    else while (!words.asked()) await type(page, 1);
    const typed = await right(page).count();
    expect(typed).toBeGreaterThan(3);
    await toProgress(page);
    await back(page);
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
  await open(page, "learn");
  const words = await holdWords(page);
  await type(page, 1000);
  await page.evaluate(() => window.dispatchEvent(new Event("blur")));
  await expect(page.getByText(en["pause.words"])).toBeVisible();
  words.release();
  await expect(page.getByText(en["pause.words"])).toHaveCount(0);
  const typed = await right(page).count();
  await type(page, 2);
  await expect(right(page)).toHaveCount(typed + 2);
});

for (const mode of ["learn", "practice"] as const)
  test(`a round whose save is slow does not come over the next one, begun meanwhile (${mode})`, async ({ page }) => {
    await wordsEnd(page);
    await open(page, mode);
    const release = await holdSave(page);
    while ((await untyped(page)) && !(await page.getByText(en["save.saving"]).count())) await type(page, 1000);
    await expect(page.getByText(en["save.saving"])).toBeVisible();
    await (await openReset(page)).getByRole("button", { name: en[`data.reset.${mode}`] }).click();
    await expect(page.locator("#reset")).toHaveCount(0);
    await expect(page.getByText(en["save.saving"])).toHaveCount(0);
    await expect(text(page)).toHaveAttribute("aria-busy", "false");
    await expect(wrong(page)).toHaveCount(0);
    await type(page, 6);
    const saved = page.waitForResponse(`**/api/${mode}/stats`);
    release();
    await saved;
    await page.waitForTimeout(300);
    await expect(page.getByRole("status")).toHaveCount(0); // no result and no card
    await type(page, 4);
    await expect(right(page)).toHaveCount(10);
  });

test("stats that do not come after a saved round are said, and the round is over all the same", async ({ page }) => {
  await wordsEnd(page);
  await open(page, "practice", {}, STEADY);
  await page.route("**/practice/stats", (route) => route.abort());
  await typeRound(page);
  await expect(page.getByText(en.server)).toBeVisible();
  await page.waitForTimeout(1000);
  await expect(page.getByText(en.server)).toBeVisible();
  await expect(result(page)).toBeVisible();
});

test("the server away for one portion of a round: the message about it goes once the next words are in", async ({
  page,
}) => {
  test.slow(); // most of a round
  await open(page, "learn");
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
  page.route("**/api/practice/stats", async (route) => {
    const response = await route.fetch();
    const body: PracticeStats = await response.json();
    const typed = await page.locator("[data-text] > span[data-m='1']").count();
    body.standing = { ...body.standing, ...(typed ? standing : before) };
    await route.fulfill({ response, json: body });
  });

test("each right word fills the level by a percent, a mistake takes nothing back, and the round keeps what it came to", async ({
  page,
}) => {
  await wordsEnd(page);
  await open(page, "practice", {}, "");
  const level = options(page).getByRole("progressbar", { name: "Level 1" });
  expect(await settings(page)).toEqual(["Level 1", "200 most common words"]);
  await expect(level).toHaveAttribute("aria-valuenow", "0");
  const [one = "", two = "", three = "", four = ""] = (await untyped(page)).split(" ");
  await page.keyboard.type(`${one} ${two} ${three} `, { delay: DELAY });
  await expect(level).toHaveAttribute("aria-valuenow", "3");
  expect((await settings(page)).at(-1)).toBe("200 most common words"); // the words of the row stay as they are
  await page.keyboard.type(`${four.slice(0, -1)}${four.endsWith("x") ? "z" : "x"} `, { delay: DELAY });
  await expect(level).toHaveAttribute("aria-valuenow", "3");
  await typeRound(page);
  await expect(result(page).getByRole("heading", { level: 2 })).toHaveText("24 of 25 words correct");
  // the page counts as the server does: what the round showed is what a fresh page says
  await still(page);
  await page.waitForTimeout(600); // the number changes twice a second at most
  const counted = (await level.getAttribute("aria-valuenow")) ?? "";
  expect(Number(counted)).toBeGreaterThan(3);
  await page.reload();
  await expect(level).toHaveAttribute("aria-valuenow", counted);
});

/** begun is the word level of each round's first words, as the page asks for them. */
function begun(page: Page) {
  const levels: number[] = [];
  page.on("request", (r) => {
    if (r.url().endsWith("/portion") && r.postDataJSON().start) levels.push(r.postDataJSON().level);
  });
  return levels;
}

test("a level passed is said once its round is over, and the next one begins with the next round", async ({ page }) => {
  await wordsEnd(page);
  await standsAt(page, { level: 3, fill: 0 }, { level: 2, fill: 80 });
  const levels = begun(page);
  await open(page, "practice");
  const starts = () =>
    page.evaluate(() => [".track", ".bars"].map((of) => document.querySelector(of)?.getBoundingClientRect().x));
  const before = await starts();
  await page.keyboard.type((await untyped(page)).split(" ").slice(0, 8).join(" "), { delay: 40 }); // a second or more: there is no speed before
  const speed = page.locator("[data-speed]");
  await expect(speed).not.toHaveText("25");
  expect(Number(await speed.textContent()), "a speed of three digits").toBeGreaterThan(99);
  // the number and the room kept after it are each rounded to 1/64 of a pixel
  for (const [i, x] of (await starts()).entries())
    expect(x, "the bars with 80% and 25 words, then with the speed").toBeCloseTo(before[i] ?? Number.NaN, 1);
  await typeRound(page);
  await expect(result(page).getByRole("heading", { level: 2 })).toHaveText("You finished level 2");
  await expect(speed, "the speed is in the result now").toHaveText("25");
  await expect(result(page).locator("[data-numbers]")).toHaveText(/^\d+ WPM\s+100% keys right\s+\d+ seconds$/);
  await expect(result(page).locator(".scale")).toHaveText(`${en["result.slowest"]}${en["result.fastest"]}`);
  await result(page).locator(".word").first().hover();
  await expect(page.getByRole("tooltip")).toHaveText(/^\d+ WPM$/);
  expect(await starts(), "the bars with 100%").toEqual(before);
  // the row stays with the round: its level, full
  expect(await settings(page)).toEqual(["Level 2", "500 most common words"]);
  await expect(options(page).getByRole("progressbar", { name: "Level 2" })).toHaveAttribute("aria-valuenow", "100");
  await goOn(page);
  expect(levels.at(-1)).toBe(3);
  expect(await settings(page)).toEqual(["Level 3", "1000 most common words"]);
  await expect(options(page).getByRole("progressbar", { name: "Level 3" })).toHaveAttribute("aria-valuenow", "0");
});

test("the last level is passed once, and its words go on", async ({ page }) => {
  await wordsEnd(page);
  await standsAt(page, { level: 10, fill: 100 }, { level: 10, fill: 80 });
  const levels = begun(page);
  await open(page, "practice");
  await typeRound(page);
  await expect(result(page).getByRole("heading", { level: 2 })).toHaveText("You finished level 10");
  await goOn(page);
  await expect(options(page).getByRole("progressbar", { name: "Level 10" })).toHaveAttribute("aria-valuenow", "100");
  expect(levels.at(-1)).toBe(10);
});

test("a round that is over has no key to press until the next text is there", async ({ page }) => {
  await open(page, "learn", {}, "");
  const lit = page.locator(".board .cap.now");
  await expect(lit).toHaveCount(1); // the letter is new
  await typeRound(page);
  await expect(lit).toHaveCount(0);
  await goOn(page);
  await expect(lit).toHaveCount(1); // from memory now, so once the typist stands still
});

test("the letters of Learn fill twice a second at most, however fast the keys are", async ({ page }) => {
  await open(page, "learn", {}, ""); // six letters at 0 %, and every word fills one of them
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
  await page.keyboard.type(await untyped(page), { delay: 25 }); // every word moves it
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
  await expect(line.locator("[data-speed]")).toHaveText("25");
  await expect(count(page)).toHaveText("0 / 25");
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

test("the keys have their fingers' colours in every mode, the same ones", async ({ page }) => {
  const colours = () =>
    page
      .locator(".board [data-key]")
      .evaluateAll((all) => all.map((el) => `${el.dataset.key} ${getComputedStyle(el).getPropertyValue("--c")}`));
  await open(page, "learn");
  const learn = await colours();
  const fingers = new Set(learn.filter((c) => /^[a-z] /.test(c)).map((c) => c.slice(2)));
  expect(fingers.size).toBe(4); // one for a finger, the same on both hands
  for (const stage of ["basics", "practice"] as const) {
    await visit(page, stage);
    await expect(page.locator("[data-way]")).toHaveCount(0); // Learn has left
    await expect.poll(colours).toEqual(learn);
  }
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
  expect(await ticks()).toEqual([false, false, false]);
  await play(page); // the step's last round
  await expect(page.getByRole("list", { name: "Steps" }).locator("[aria-current=step]")).toHaveAccessibleName(
    `${en["basics.name.ladder"]}. 1 / 7`,
  );
  await expect(steps.first()).toHaveAccessibleName("One key per finger. done");
  await expect.poll(left).toEqual([0, 100, 100]);
  expect(await ticks()).toEqual([true, false, false]);
});
