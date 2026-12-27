// What a round in progress survives: another mode opened and left, a slow or missing server, the stats over it, a key
// pressed out of habit. And what the stats show of it when it is over.

import { expect, type Page, test } from "@playwright/test";
import type { PracticeResult, PracticeStats } from "../src/core/api-types.ts";
import { en } from "../src/core/texts/en.ts";
import { bar, demo, letters, namePairs, open, pick, says, set, startOver, still, untyped } from "./page.ts";

const DELAY = 40; // ms between presses: under the server's 400 wpm

/** right and wrong are the letters typed. */
const right = (page: Page) => page.locator("[data-text] > span[data-m='1']");
const wrong = (page: Page) => page.locator("[data-text] > span[data-m='2']");
const type = async (page: Page, n: number) => page.keyboard.type((await untyped(page)).slice(0, n), { delay: DELAY });
const result = (page: Page) => page.locator("[data-last-round]");
const stats = (page: Page) => page.getByRole("region", { name: "Reinforce Stats" });
const count = (page: Page) => page.locator("[data-count]");
/** safe is what a round says that waited while something else was on the screen. */
const safe = (page: Page) => page.getByText(en["pause.kept"], { exact: true });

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

/** cutFacts is the facts above the chart that have no room in their one line, so they are not shown. */
const cutFacts = (page: Page) =>
  page
    .locator(".facts:not(.under)")
    .evaluate((row) =>
      [...row.children]
        .filter((fact) => fact.getBoundingClientRect().top >= row.getBoundingClientRect().bottom)
        .map((fact) => fact.textContent),
    );

/** strike ends a round of the hardest difficulty with a wrong letter. */
async function strike(page: Page) {
  await page.keyboard.press((await untyped(page)).startsWith("x") ? "z" : "x");
  await expect(result(page)).toBeVisible();
}

test("Learn: a space typed out of habit after the last word leaves the round's numbers", async ({ page }) => {
  await open(page, "learn");
  await wordsEnd(page);
  await page.route("**/api/learn/results", async (route) => {
    const response = await route.fetch();
    await route.fulfill({ response, json: { ...(await response.json()), newLetter: "" } }); // no card after it
  });
  await type(page, 1000);
  await expect(result(page)).toBeVisible();
  await page.keyboard.press("Space");
  await expect(page.locator("section[aria-busy=false]")).toBeVisible();
  await page.keyboard.press("Space");
  await expect(result(page)).toBeVisible();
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
  await expect(page.locator('[data-key="e"]')).toHaveRole("button"); // Learn's board: no round begun
  await expect(right(page)).toHaveCount(0);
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
    await page.keyboard.press("Alt+3");
    await expect(bar(page)).toHaveAccessibleName(/Round settings$/);
    await page.keyboard.press("Alt+2");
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
  await open(page, "learn");
  const words = await holdWords(page);
  await type(page, 1000);
  await page.evaluate(() => window.dispatchEvent(new Event("blur")));
  await expect(page.getByText(en["pause.words"])).toBeVisible();
  await expect(page.getByText("Your round is safe")).toHaveCount(0);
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
  await page.keyboard.press("Backquote");
  await page.locator('[data-key="r"]').click();
  await expect(page.getByText(en["save.saving"])).toHaveCount(0);
  await expect(page.locator("section[aria-busy=false]")).toBeVisible();
  await type(page, 6);
  const saved = page.waitForResponse("**/api/learn/stats?*");
  release();
  await saved;
  await page.waitForTimeout(300);
  await expect(page.getByRole("status")).toHaveCount(0); // no card of a new letter
  await expect(result(page)).toHaveCount(0);
  await type(page, 4);
  await expect(right(page)).toHaveCount(10);
});

test("a Practice round whose save is slow leaves the keys to the next one, begun meanwhile", async ({ page }) => {
  await open(page, "practice", { difficulty: "master" });
  const release = await holdSave(page);
  await page.keyboard.press((await untyped(page)).startsWith("x") ? "z" : "x");
  await expect(page.getByText(en["save.saving"])).toBeVisible();
  await page.keyboard.press("Backquote");
  await (await startOver(page)).getByRole("button", { name: "Reset all" }).click();
  await expect(page.locator("#progress")).toHaveCount(0);
  await page.keyboard.press("Escape");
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
  await expect(page.locator('[data-key=" "]')).toContainText("60 s");
  await expect(letters(page).first()).toBeVisible();
  await page.evaluate(() => {
    const said = new Set<string>();
    const frame = () => {
      said.add(document.querySelector("[data-count]")?.textContent?.trim() ?? "");
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
    Object.assign(window, { said });
  });
  await type(page, 3);
  await page.waitForTimeout(400);
  const said = await page.evaluate(() => [...(window as unknown as { said: Set<string> }).said]);
  expect(said.filter((s) => s !== "60 s" && s !== "59 s")).toEqual([]);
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
  await bar(page).click();
  await page.getByRole("button", { name: "Speed goal: 40 wpm", exact: true }).click();
  const message = page.getByText(en.server);
  await expect(message).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(bar(page)).toHaveAccessibleName(/Round settings$/);
  for (let n = 0; n < 35; n++) await type(page, 1); // the round has all its words: it asks for none
  await expect(message).toBeVisible();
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

test("a click on the board in the middle of a Learn round leaves the round", async ({ page }) => {
  await open(page, "learn");
  const key = page.locator('[data-key="e"]');
  await expect(key).toHaveRole("button");
  await type(page, 5);
  await expect(key).not.toHaveRole("button");
  await key.click({ force: true });
  await type(page, 1);
  await expect(right(page)).toHaveCount(6);
});

test("a sprint stops under the stats and the guide, as it does for another mode", async ({ page }) => {
  await open(page, "practice", { kind: "sprint", sprint: 15 });
  await type(page, 5);
  await page.keyboard.press("Backquote");
  await page.waitForTimeout(2500);
  await page.keyboard.press("Escape");
  await expect(safe(page)).toBeVisible();
  expect(Number.parseInt((await count(page).textContent()) ?? "", 10)).toBeGreaterThanOrEqual(14);
  await type(page, 1);
  await expect(safe(page)).toHaveCount(0);
  await expect(right(page)).toHaveCount(6);
  await page.getByRole("button", { name: "What's what" }).click();
  await page.keyboard.press("Escape");
  await expect(safe(page)).toBeVisible();
});

test("a round ended by its mistake limit is saved at once, and the stats say why it ended and how far it got", async ({
  page,
}) => {
  await open(page, "practice", { difficulty: "master" });
  await holdWords(page); // words on their way hold nothing up
  await type(page, (await untyped(page)).split(" ").slice(0, 7).join(" ").length + 1);
  await strike(page);
  await page.keyboard.press("Backquote");
  const said = stats(page).getByText(en["stats.struck"], { exact: true }).locator("..");
  // as it is drawn: in one line, the space after the dot kept
  await expect(said).toHaveText(new RegExp(`^last round · ${en["stats.struck"]}$`), { useInnerText: true });
  // seven words and the one it ended in, on a line that goes a quarter of its way
  const words = stats(page).getByRole("slider", { name: en["result.byWord"] });
  await expect(words).toHaveAttribute("aria-valuemax", /^[78]$/);
  const reach = () =>
    words.evaluate((el) => {
      const line = el.querySelector<SVGPathElement>("svg .main")?.getBBox();
      return ((line?.x ?? 0) + (line?.width ?? 0)) / el.clientWidth;
    });
  await expect.poll(reach).toBeGreaterThan(0.2);
  expect(await reach()).toBeLessThan(0.35);
  // the round is not one of those on the chart: no dot stands for it there
  await expect(stats(page).locator("[data-newest]")).toHaveCount(0);
  // the stats need the board: the key that hides it does nothing here, and nothing later
  await page.keyboard.press("Alt+k");
  await page.keyboard.press("Escape");
  await expect(stats(page)).toHaveCount(0);
  await expect(page.locator(".board")).toBeVisible();
});

test("the last round stands in the stats word by word, its mistakes marked, and is still there after a reload", async ({
  page,
}) => {
  await open(page, "practice");
  // the third letter of the first word typed wrong, and the second word left after its first letter
  const text = await untyped(page);
  const [one = "", two = ""] = text.split(" ");
  const last = one.length - 1;
  await page.keyboard.type(one.slice(0, last) + (one[last] === "x" ? "z" : "x"), { delay: DELAY });
  await page.keyboard.type(` ${two[0]} `, { delay: DELAY });
  for (let n = 0; n < 40 && !(await result(page).count()); n++) {
    await type(page, 1000);
    await page.waitForTimeout(100); // the next words, or the round's numbers, come
  }
  await expect(result(page)).toBeVisible();
  const speed = await result(page).locator("b").first().textContent();
  for (const again of [false, true]) {
    if (again) {
      await page.reload();
      await expect(letters(page).first()).toBeVisible();
    }
    await page.keyboard.press("Backquote");
    await expect(stats(page).locator("[data-numbers]")).toContainText(`${speed}wpm`);
    await expect(stats(page).locator("[data-newest]")).toHaveCount(1);
    await expect(stats(page).locator("[data-miss]")).toHaveCount(2);
    const words = stats(page).getByRole("slider", { name: en["result.byWord"] });
    await words.focus();
    await page.keyboard.press("Home");
    await expect(words).toHaveAttribute("aria-valuetext", new RegExp(`^${one}: \\d+ wpm, \\d\\d %$`));
    await page.keyboard.press("ArrowRight");
    await expect(words).toHaveAttribute("aria-valuetext", new RegExp(`^${two}: \\d+ wpm, \\d\\d %$`));
  }
});

test("with the board hidden Learn still names the letter in work and its level", async ({ page }) => {
  await open(page, "learn");
  const line = page.locator("[data-count] + span");
  await expect(line).toBeHidden();
  await page.keyboard.press("Alt+k");
  await expect(page.locator(".board")).toBeHidden();
  await expect(count(page)).toHaveText("0 / 30 words");
  await expect(line).toBeVisible();
  await expect(line.getByText(/^\d+%$/)).toBeVisible();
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

test("the space bar says what the last round changed, in the accent, until the next one begins", async ({ page }) => {
  await wordsEnd(page);
  await standsAt(page, { level: 2, moved: 0, passes: 2 }, { level: 2, passes: 1 });
  await open(page, "practice", { level: 2 });
  const said = says(page);
  const color = () => said.evaluate((el) => getComputedStyle(el).color);
  const quiet = await color();
  await expect(said).toHaveText("goal 30 wpm top 500 words 30 words");
  await type(page, 1000);
  await expect(result(page)).toBeVisible();
  await expect(said).toHaveText(/more like this opens? the top 1000 words/);
  for (const theme of ["dark", "light"]) {
    if (theme === "light") {
      await page.getByRole("button", { name: /theme$/ }).click();
      await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    }
    expect(await color(), theme).not.toBe(quiet);
  }
  // it is still the way to the settings; sooner after the round's last key a space opens nothing
  await page.waitForTimeout(750);
  await page.keyboard.press("Space");
  await expect(page.getByRole("button", { name: "top words: 500" })).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Space");
  // whoever opened the settings has seen the news: from then on it says what is in use
  await expect(said).toHaveText("goal 30 wpm top 500 words 30 words");
  await type(page, 1);
  await expect(said).toHaveText("0 / 30 words");
});

for (const size of [
  { width: 1320, height: 660 },
  { width: 1920, height: 1080 },
])
  test(`a new word level is a card of its own: the line of levels, the train at the new one, some of its words, ${size.width}×${size.height}`, async ({
    page,
  }) => {
    await page.setViewportSize(size);
    await wordsEnd(page);
    await standsAt(page, { level: 3, moved: 1 });
    await open(page, "practice", { level: 2 });
    await type(page, 1000);
    const card = page.getByRole("status").filter({ has: page.getByRole("heading") });
    await expect(card.getByRole("heading", { name: "New words: top 1000" })).toBeVisible();
    const stops = card.getByRole("list", { name: "top words" }).getByRole("listitem");
    await expect(stops).toHaveCount(10);
    await expect(stops.filter({ has: page.locator("[aria-current]") })).toHaveText("1k"); // the train has come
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
    // the words, the line and the button have their own room: the line is no wider than the board, which covers nothing
    const board = await page.locator("[data-board]").boundingBox();
    const go = card.getByRole("button", { name: "Start" });
    for (const part of [card.getByRole("list"), some, go]) {
      const box = await part.boundingBox();
      expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual((board?.x ?? 0) + (board?.width ?? 0) + 1);
      expect((box?.y ?? 0) + (box?.height ?? 0)).toBeLessThanOrEqual(board?.y ?? 0);
    }
    // it stays until it is closed, and then the round is of the new words
    await page.waitForTimeout(600);
    await page.keyboard.press("Enter");
    await expect(card).toHaveCount(0);
    await page.waitForTimeout(750);
    await page.keyboard.press("Space");
    await expect(page.getByRole("button", { name: "top words: 1k" })).toHaveAttribute("aria-pressed", "true");
  });

test("Practice lights the key to press and its finger through the whole round, and the settings turn it off", async ({
  page,
}) => {
  await open(page, "practice");
  const lit = page.locator(".board .cap.now");
  const hand = page.locator("svg.hand :is(.finger.lit, .thumb.out)");
  const next = async () => {
    const ch = (await untyped(page))[0] ?? "";
    await expect(lit).toHaveAttribute("data-key", ch);
    await expect(hand).toHaveCount(ch === " " ? 2 : 1); // either thumb types the space
    return ch;
  };
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press(await next());
    await page.waitForTimeout(550); // one key lights twice a second at most
  }
  // with the keyboard hidden the letter does not say its finger either
  const coloured = () =>
    page.evaluate(() => {
      const [now, next] = document.querySelectorAll("[data-text] > span[data-m='0']");
      return !!now && !!next && getComputedStyle(now).color !== getComputedStyle(next).color;
    });
  expect(await coloured()).toBe(true);
  await page.keyboard.press("Alt+k");
  await expect.poll(coloured).toBe(false);
  await page.keyboard.press("Alt+k");
  await expect.poll(coloured).toBe(true);
  await page.keyboard.press("Tab");
  await page.waitForTimeout(750);
  await page.keyboard.press("Space");
  await page.getByRole("button", { name: "Key light: on" }).click();
  await expect(page.getByRole("button", { name: "Key light: off" })).toHaveAttribute("aria-pressed", "false");
  await page.keyboard.press("Escape");
  await expect(page.locator(".cap.turned")).toHaveCount(0);
  await expect(lit).toHaveCount(0);
  await type(page, 3);
  await expect(lit).toHaveCount(0);
  await page.reload(); // kept
  await expect(letters(page).first()).toBeVisible();
  await expect(lit).toHaveCount(0);
});

test("a round that ends in the middle of its text has no key to press until the next text is there", async ({
  page,
}) => {
  let answer = () => {};
  const held = new Promise<void>((done) => {
    answer = done;
  });
  await open(page, "practice");
  await pick(page, "Mistakes: 0");
  await page.route("**/api/practice/results", async (route) => {
    await held;
    await route.continue();
  });
  const lit = page.locator(".board .cap.now");
  await expect(lit).toHaveCount(1);
  await type(page, 3);
  await page.keyboard.press((await untyped(page)).startsWith("q") ? "z" : "q"); // no mistake is allowed: the end
  await expect(lit).toHaveCount(0);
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
  const sent = page.waitForRequest("**/api/practice/results");
  await pick(page, "Round: 15 words");
  await expect(says(page)).toHaveText("goal 30 wpm top 200 words 15 words");
  await expect(count(page)).toHaveText("0 / 15 words");
  await finish(page);
  expect((await sent).postDataJSON()).toMatchObject({ length: "words-15" });
  await expect(says(page)).not.toHaveText(/15 words/); // it moved something: the goal's or the level's count
});

test("the first visit to Practice asks nothing where the question would stand on the text", async ({ page }) => {
  await page.setViewportSize({ width: 384, height: 166 }); // 1536×664 at 400 %
  await open(page, "practice", { keysAsked: false, keyboard: { learn: true, practice: true } });
  await page.waitForTimeout(600);
  const question = page.getByRole("region", { name: /^Still need the keyboard/ });
  await expect(question).toHaveCount(0); // neither seen nor read out
  // rounds typed without having seen it are no answer to it
  await set(page, { words: 15 });
  await page.reload();
  for (let i = 0; i < 2; i++) {
    await type(page, 1000);
    await expect(result(page)).toBeVisible();
    await page.keyboard.press("Tab");
    await expect(result(page)).toHaveCount(0);
  }
  // a narrow window has room for it, though not in the gap alone
  for (const [width, height] of [
    [480, 900],
    [390, 844],
    [1536, 664],
  ] as const) {
    await page.setViewportSize({ width, height });
    await expect(question, `${width}×${height}`).toBeVisible();
    const [text, asked] = [await page.locator("[data-text-window]").boundingBox(), await question.boundingBox()];
    expect(asked?.y ?? 0, "under the text").toBeGreaterThanOrEqual((text?.y ?? 0) + (text?.height ?? 0) - 13);
  }
});

test("the first visit to Practice asks whether the keyboard is still needed, over no text, and once", async ({
  page,
}) => {
  for (const [answer, shown] of [
    ["Keep it", true],
    ["Hide it", false],
  ] as const) {
    await open(page, "practice", { keysAsked: false, keyboard: { learn: true, practice: true } });
    const question = page.getByRole("region", { name: /^Still need the keyboard/ });
    await expect(question).toBeVisible();
    const [text, asked] = [await page.locator("[data-text-block]").boundingBox(), await question.boundingBox()];
    expect(asked?.y ?? 0, "under the text").toBeGreaterThanOrEqual((text?.y ?? 0) + (text?.height ?? 0) - 1);
    // it stops nothing: the round is typed under it
    await type(page, 3);
    await expect(right(page)).toHaveCount(3);
    await expect(question).toBeVisible();
    await question.getByRole("button", { name: answer }).click();
    await expect(question).toHaveCount(0);
    await expect(right(page)).toHaveCount(3);
    await expect(page.locator(".board")).toBeVisible({ visible: shown });
    // the stats are on the keys, so they have the board, and give the round back as it was
    await page.keyboard.press("Backquote");
    await expect(page.locator(".board")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.locator(".board")).toBeVisible({ visible: shown });
    await page.evaluate(() => localStorage.removeItem("tt.screen")); // the choice is kept, not the page
    await page.reload();
    await page.keyboard.press("Alt+3");
    await expect(letters(page).first()).toBeVisible();
    await expect(question).toHaveCount(0);
    await expect(page.locator(".board")).toBeVisible({ visible: shown });
  }
});

test("the board's label says what the line on a key is and where it ends, while typing too", async ({ page }) => {
  const label = page.locator("section.label");
  await open(page, "learn");
  await expect(label).toHaveText(/^letter accuracy\s*mastered: 95%$/);
  await type(page, 3);
  await expect(label).toBeVisible();
  // the drawn keys are the board's: one line on its way, one run to the end
  const ways = await label
    .locator(".key")
    .evaluateAll((all) =>
      all.map((el) => (el.querySelector("i")?.getBoundingClientRect().width ?? 0) / el.getBoundingClientRect().width),
    );
  expect(ways.map((w) => w > 0.99)).toEqual([false, true]);
  await open(page, "practice");
  await expect(label).toHaveText(/^letter speed\s*goal: 30 wpm$/);
  // the lines are on the keys of the stats too
  await page.keyboard.press("Backquote");
  await expect(stats(page)).toBeVisible();
  await page.waitForTimeout(600);
  await expect(label).toHaveText(/^letter speed\s*goal: 30 wpm$/);
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "What's what" }).click();
  await expect(label).toHaveText(/^letter accuracy/); // the guide's example is of Learn
  await page.keyboard.press("Escape");
  await expect(label).toHaveText(/^letter speed/);
  // with every letter open the line counts the speed in too, and the guide's example still does not
  const all = JSON.parse(demo());
  all.progress.unlocked = 26;
  await open(page, "learn", {}, JSON.stringify(all));
  await expect(label).toHaveText(/^letter mastery\s*mastered: 95%$/);
  await page.getByRole("button", { name: "What's what" }).click();
  await expect(label).toHaveText(/^letter accuracy/);
  await page.keyboard.press("Escape");
  // while the first rounds measure the speed there is no goal to name
  await page.context().clearCookies();
  await open(page, "practice", {}, "");
  await expect(label).toHaveCount(0);
});

test("what the stats say of a letter pointed at has room in its line, weak pairs of both kinds too", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1536, height: 664 });
  await namePairs(page, () => [
    { pair: "te", cost: 14, misses: true },
    { pair: "he", cost: 480 },
  ]);
  for (const lang of ["en", "pl", "ru"]) {
    await open(page, "practice", { lang });
    await page.keyboard.press("Backquote");
    await page.locator('[data-key="e"]').hover();
    const facts = page.locator(".facts:not(.under) > *");
    await expect(facts).toHaveCount(3); // the goal, what is hit instead of it, the pairs
    const tops = await facts.evaluateAll((all) => all.map((el) => el.getBoundingClientRect().top));
    expect(new Set(tops).size, `${lang}: ${await facts.allTextContents()}`).toBe(1); // one with no room is a line lower, out of sight
  }
});

test("two rounds typed past the question about the keyboard answer it: the keyboard stays", async ({ page }) => {
  await open(page, "practice", { keysAsked: false, words: 15 });
  const question = page.getByRole("region", { name: /^Still need the keyboard/ });
  for (const asks of [1, 0]) {
    await expect(question).toBeVisible();
    await type(page, 1000);
    await expect(result(page)).toBeVisible();
    await expect(question).toHaveCount(asks);
  }
  await expect(page.locator(".board")).toBeVisible();
  await page.reload();
  await expect(letters(page).first()).toBeVisible();
  await expect(question).toHaveCount(0);
});

/** trainRuns notes where the train on the space bar is, frame by frame, until the returned function is called. */
async function trainRuns(page: Page) {
  await page.evaluate(() => {
    const seen: { train: number; at: number }[] = [];
    const trains: Element[] = [];
    const frame = () => {
      const space = document.querySelector('[data-key=" "]');
      const [train, way] = [".way i", ".way"].map((s) => space?.querySelector(s));
      if (train && way) {
        if (!trains.includes(train)) trains.push(train);
        const [front, all] = [train.getBoundingClientRect(), way.getBoundingClientRect()];
        // how much of the way is behind its front, in percent
        seen.push({ train: trains.indexOf(train), at: ((front.right - all.left) / all.width) * 100 });
      }
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
    Object.assign(window, { seen });
  });
  return () =>
    page.evaluate(() => {
      const { seen } = window as unknown as { seen: { train: number; at: number }[] };
      const back = seen.filter(({ train, at }, i) => {
        const before = seen[i - 1];
        return before?.train === train && at < before.at - 0.1;
      });
      return { ran: Math.max(...seen.map(({ at }) => at)), back };
    });
}

test("the train on the space bar never runs back: what a round changed does not glide out of its count", async ({
  page,
}) => {
  await open(page, "practice");
  const runs = await trainRuns(page);
  await finish(page);
  await expect(bar(page)).toHaveText(/more like this open/);
  await page.waitForTimeout(600);
  const { ran, back } = await runs();
  expect(ran).toBeGreaterThan(90);
  expect(back).toEqual([]);
});

test("the next step of Basics has its own train on the space bar: the last one does not run back", async ({ page }) => {
  await open(page, "basics", { basics: { step: 0, reps: 4, done: [] } });
  const runs = await trainRuns(page);
  const line = page.locator("main p[aria-label]");
  await page.keyboard.type((await line.getAttribute("aria-label")) ?? "", { delay: DELAY }); // the step's fifth line
  await expect(bar(page)).toHaveText("0 of 5 lines");
  await page.waitForTimeout(600);
  const { ran, back } = await runs();
  expect(ran).toBeGreaterThan(80);
  expect(back).toEqual([]);
});

test("a round better than every one before is signed as in the stats, and one no better is not", async ({ page }) => {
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
  await open(page, "practice", { difficulty: "master" });
  await type(page, 40); // over a second: a shorter round has no speed, and any pause after it is a short one
  await strike(page);
  const numbers = (await result(page).textContent()) ?? "";
  for (const key of ["x", "j", "Backspace", "Backspace", "Backspace", "Backspace", "d", "g"]) {
    await page.keyboard.press(key);
    await page.waitForTimeout(190);
  }
  await expect(result(page)).toHaveText(numbers);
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

for (const lang of ["pl", "ru"])
  test(`a round that raises the goal: the stats have room for every fact over the chart (${lang})`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await wordsEnd(page);
    await namePairs(page, () => [{ pair: "th", cost: 420 }]);
    // the round typed below passes a low goal
    await page.route("**/api/practice/results", async (route) => {
      const response = await route.fetch();
      const body: PracticeResult = await response.json();
      body.newGoal = 115;
      await route.fulfill({ response, json: body });
    });
    await open(page, "practice", { lang });
    await type(page, 1000);
    await expect(result(page)).toBeVisible();
    await page.keyboard.press("Backquote");
    const facts = page.locator(".facts:not(.under) > *");
    await expect(facts).toHaveCount(4); // the average, the record, the new goal, the slow pairs
    await expect(facts.filter({ hasText: "→ 115" })).toHaveCount(1);
    await expect.poll(() => cutFacts(page)).toEqual([]);
  });

test("a round its mistake limit ends at once is saved with no speed, and the stats' numbers stay", async ({ page }) => {
  await open(page, "practice", { difficulty: "master" });
  const history = async () => (await page.request.get("/api/practice/stats").then((r) => r.json())).history;
  const before = await history();
  // a right key and a wrong one at once: as a speed, thousands of words a minute, and the server takes 400
  const [first = "", second = ""] = await untyped(page);
  await page.keyboard.type(first + (second === "x" ? "z" : "x"));
  await expect(result(page)).toHaveText("50%");
  await page.keyboard.press("Backquote");
  await expect(stats(page)).toContainText(en["stats.struck"]);
  await expect(stats(page).getByRole("img", { name: "speed: –" })).toBeVisible();
  await expect(stats(page).locator("[data-numbers]")).toContainText(/50%\s*accuracy/);
  // it is the last one and counted: the record and the rounds on the chart are the whole ones only
  const after = await history();
  expect(after.last.struck).toBe(true);
  expect(after).toEqual({ ...before, last: after.last, count: before.count + 1 });
});

test("the stats name the ring of the best round, a speed of three digits too, in Russian", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.route("**/api/practice/stats?*", async (route) => {
    const response = await route.fetch();
    const body: PracticeStats = await response.json();
    for (const r of body.history.rounds) r.wpm *= 2.1;
    body.history.best *= 2.1;
    await route.fulfill({ response, json: body });
  });
  await open(page, "practice", { lang: "ru" });
  await page.keyboard.press("Backquote");
  await expect(page.locator(".facts:not(.under) > *", { hasText: "рекорд" })).toHaveText(/ 1\d\d$/);
  await expect.poll(() => cutFacts(page)).toEqual([]);
});
