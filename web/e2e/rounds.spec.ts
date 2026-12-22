// What a round in progress survives: another mode opened and left, a slow or missing server, the stats over it, a key
// pressed out of habit. And what its result shows.

import { execFileSync } from "node:child_process";
import { expect, type Page, test } from "@playwright/test";
import type { PracticeStats } from "../src/core/api-types.ts";
import { en } from "../src/core/texts/en.ts";

let demo = "";
test.beforeAll(() => {
  demo = execFileSync("go", ["-C", "..", "run", "./tools/demo"], { encoding: "utf8" });
});

const DELAY = 40; // ms between presses: under the server's 400 wpm

/** open opens a mode on the demo's rounds, with the first visit's question answered. */
async function open(page: Page, screen: "learn" | "practice", kept: Record<string, unknown> = {}) {
  await page.addInitScript(
    (all) => {
      for (const [k, v] of Object.entries(all))
        if (localStorage.getItem(`tt.${k}`) === null) localStorage.setItem(`tt.${k}`, JSON.stringify(v));
    },
    { checkedIn: true, screen, ...kept },
  );
  await page.goto("/");
  expect((await page.request.post("/api/import", { data: demo })).ok()).toBe(true);
  await page.reload();
  await expect(page.locator(".board")).toBeVisible();
  await expect(letters(page).first()).toBeVisible();
}

/** letters is the letters of the text; right and wrong are those typed. */
const letters = (page: Page) => page.locator("[data-text] > span[data-m]");
const right = (page: Page) => page.locator("[data-text] > span[data-m='1']");
const wrong = (page: Page) => page.locator("[data-text] > span[data-m='2']");
const untyped = async (page: Page) => (await page.locator("[data-text] > span[data-m='0']").allTextContents()).join("");
const type = async (page: Page, n: number) => page.keyboard.type((await untyped(page)).slice(0, n), { delay: DELAY });
const result = (page: Page) => page.locator("[data-last-round]");
const count = (page: Page) => page.locator("[data-count]");
const away = (page: Page) => page.getByText(en["pause.away"], { exact: true });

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
  // a round whose next words do not come ends where its text does, which is sooner
  await page.route("**/portion", (route) => (route.request().postDataJSON().start ? route.continue() : route.abort()));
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
    await expect(page.locator("[data-switches]").getByRole("spinbutton").first()).toBeVisible();
    await page.keyboard.press("Alt+2");
    await expect(away(page).or(page.getByText(en["pause.words"]))).toBeVisible();
    await expect(right(page)).toHaveCount(typed);
    const before = await letters(page).count();
    words.release();
    await expect.poll(() => letters(page).count()).toBeGreaterThan(before);
    await type(page, 3);
    await expect(right(page)).toHaveCount(typed + 3);
  });

test("at the end of the text the page says that the next words are on their way, not to press a key", async ({
  page,
}) => {
  await open(page, "learn");
  const words = await holdWords(page);
  await type(page, 1000);
  await page.evaluate(() => window.dispatchEvent(new Event("blur")));
  await expect(page.getByText(en["pause.words"])).toBeVisible();
  await expect(away(page)).toHaveCount(0);
  words.release();
  await expect(page.getByText(en["pause.words"])).toHaveCount(0);
  const typed = await right(page).count();
  await type(page, 2);
  await expect(right(page)).toHaveCount(typed + 2);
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
  await open(page, "practice", { kind: { learn: "", practice: "sprint" }, sprint: 15 });
  await type(page, 5);
  await page.keyboard.press("Backquote");
  await page.waitForTimeout(2500);
  await page.keyboard.press("Escape");
  await expect(away(page)).toBeVisible();
  expect(Number.parseInt((await count(page).textContent()) ?? "", 10)).toBeGreaterThanOrEqual(14);
  await type(page, 1);
  await expect(away(page)).toHaveCount(0);
  await expect(right(page)).toHaveCount(6);
  await page.getByRole("button", { name: "How it works" }).click();
  await page.keyboard.press("Escape");
  await expect(away(page)).toBeVisible();
});

test("a round ended by its mistake limit is saved at once, and its result says how far it got", async ({ page }) => {
  await open(page, "practice", { difficulty: "master" });
  await holdWords(page); // words on their way hold nothing up
  await type(page, (await untyped(page)).split(" ").slice(0, 7).join(" ").length + 1);
  await strike(page);
  await page.keyboard.press("Enter");
  await expect(page.getByRole("region", { name: "Result" })).toBeVisible();
  await expect(page.locator('[data-key=" "]')).toContainText("7 / 30");
  // the result needs the board: the key that hides it does nothing here, and nothing later
  await page.keyboard.press("Alt+k");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("region", { name: "Result" })).toHaveCount(0);
  await expect(page.locator(".board")).toBeVisible();
});

test("Enter hammered on a result opens and closes it twice a second at most", async ({ page }) => {
  await open(page, "practice", { difficulty: "master" });
  await strike(page);
  await page.evaluate(() => {
    const times: number[] = [];
    let last = false;
    const frame = (t: number) => {
      const now = !!document.querySelector("[data-text-block].under");
      if (now !== last) times.push(t);
      last = now;
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
    Object.assign(window, { times });
  });
  for (let i = 0; i < 15; i++) {
    await page.keyboard.press("Enter");
    await page.waitForTimeout(80);
  }
  await expect(page.getByRole("region", { name: "Result" })).toBeVisible(); // an odd number of presses
  const times = await page.evaluate(() => (window as unknown as { times: number[] }).times);
  const gaps = times.slice(1).map((t, i) => t - (times[i] ?? 0));
  expect(gaps.length).toBeGreaterThan(0);
  expect(Math.min(...gaps)).toBeGreaterThan(430); // half a second, less a few frames
});

test("with the board hidden Learn still names the letter in work and its level", async ({ page }) => {
  await open(page, "learn");
  const line = page.locator("[data-count] + span");
  await expect(line).toBeHidden();
  await page.keyboard.press("Alt+k");
  await expect(page.locator(".board")).toBeHidden();
  await expect(count(page)).toHaveText("0 / 30");
  await expect(line).toBeVisible();
  await expect(line.getByText(/^\d+%$/)).toBeVisible();
});

for (const lang of ["pl", "ru"])
  test(`a result that raises the word level names the pairs on its keys (${lang})`, async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await open(page, "practice", { lang, level: 2 });
    // the round typed below ends its text early, passes a low goal and raises the level
    await page.route("**/portion", (route) =>
      route.request().postDataJSON().start ? route.continue() : route.abort(),
    );
    await page.route("**/api/practice/stats", async (route) => {
      const response = await route.fetch();
      const body: PracticeStats = await response.json();
      body.standing = { ...body.standing, level: 3, moved: 1 };
      await route.fulfill({ response, json: body });
    });
    await type(page, 1000);
    await expect(result(page)).toBeVisible();
    await page.keyboard.press("Enter");
    const facts = page.locator(".facts:not(.under) > *");
    await expect(facts).toHaveCount(3); // the new level, the goal reached, the pairs
    await expect.poll(() => cutFacts(page)).toEqual([]);
  });

test("the stats name the ring of the best round, a speed of three digits too, in Russian", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.route("**/api/practice/stats", async (route) => {
    const response = await route.fetch();
    const body: PracticeStats = await response.json();
    for (const r of body.history.rounds) r.wpm *= 2.1;
    await route.fulfill({ response, json: body });
  });
  await open(page, "practice", { lang: "ru" });
  await page.keyboard.press("Backquote");
  const facts = page.locator(".facts:not(.under) > *");
  await expect(facts.last()).toHaveText(/ 1\d\d$/);
  await expect.poll(() => cutFacts(page)).toEqual([]);
});
