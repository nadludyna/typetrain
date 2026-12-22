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

test("a Learn round whose save is slow does not come over the next one, begun meanwhile", async ({ page }) => {
  await open(page, "learn");
  const release = await holdSave(page);
  // a round whose next words do not come ends where its text does, which is sooner
  await page.route("**/portion", (route) => (route.request().postDataJSON().start ? route.continue() : route.abort()));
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
  await page.getByRole("button", { name: "Start over" }).click();
  await page.getByRole("button", { name: "Reset all" }).click();
  await expect(page.locator("#reset")).toHaveCount(0);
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
  await open(page, "practice", { kind: { learn: "", practice: "sprint" }, sprint: 60 });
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

test("opening a round's result and closing it moves no hint in the footer", async ({ page }) => {
  await open(page, "practice", { difficulty: "master", lang: "ru" }); // the two hints differ most in length
  await strike(page);
  const keys = page.locator("[data-keys]");
  const left = () =>
    keys
      .locator("kbd")
      .first()
      .evaluate((el) => el.getBoundingClientRect().left);
  await expect(keys.locator("kbd").filter({ hasText: "enter", visible: true })).toBeVisible();
  const before = await left();
  await page.keyboard.press("Enter");
  await expect(keys.locator("kbd").filter({ hasText: "esc", visible: true })).toBeVisible();
  expect(await left()).toBeCloseTo(before, 0);
  await page.keyboard.press("Escape");
  await expect(keys.locator("kbd").filter({ hasText: "enter", visible: true })).toBeVisible();
  expect(await left()).toBeCloseTo(before, 0);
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

test("the settings that the last round changed stand out from the others, on the dark page and on the light one", async ({
  page,
}) => {
  // the round typed below ends its text early, passes a low goal and raises the level
  await page.route("**/portion", (route) => (route.request().postDataJSON().start ? route.continue() : route.abort()));
  await page.route("**/api/practice/stats?*", async (route) => {
    const response = await route.fetch();
    const body: PracticeStats = await response.json();
    body.standing = { ...body.standing, level: 3, moved: 1 };
    await route.fulfill({ response, json: body });
  });
  await open(page, "practice", { level: 2 });
  await type(page, 1000);
  await expect(result(page)).toBeVisible();
  const looks = () =>
    page.locator("[data-switches] .chosen").evaluateAll((all) =>
      all.map((el) => {
        const { color, backgroundColor } = getComputedStyle(el);
        return `${color} on ${backgroundColor}`;
      }),
    );
  for (const theme of ["dark", "light"]) {
    if (theme === "light") {
      await page.getByRole("button", { name: "Switch theme" }).click();
      await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    }
    await expect.poll(async () => new Set(await looks()).size, theme).toBe(2);
    const [goal, level, length, mistakes] = await looks();
    expect([goal, length], theme).toEqual([level, mistakes]);
  }
});

for (const lang of ["pl", "ru"])
  test(`a result that raises the word level names the pairs on its keys (${lang})`, async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    // the round typed below ends its text early, passes a low goal and raises the level
    await page.route("**/portion", (route) =>
      route.request().postDataJSON().start ? route.continue() : route.abort(),
    );
    await page.route("**/api/practice/stats?*", async (route) => {
      const response = await route.fetch();
      const body: PracticeStats = await response.json();
      body.standing = { ...body.standing, level: 3, moved: 1 };
      body.goal = 240; // near the round's speed, so the chart draws its line and the row names it
      await route.fulfill({ response, json: body });
    });
    await open(page, "practice", { lang, level: 2 });
    await type(page, 1000);
    await expect(result(page)).toBeVisible();
    await page.keyboard.press("Enter");
    const facts = page.locator(".facts:not(.under) > *");
    await expect(facts).toHaveCount(3); // the new level, the goal reached, the pairs
    await expect(page.locator(".facts:not(.under) .border-dashed")).toHaveCount(1);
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
  await page.keyboard.press("Enter");
  const shown = page.getByRole("region", { name: "Result" });
  await expect(shown).toContainText(en["result.struck"]);
  await expect(shown.getByRole("img", { name: "accuracy: 50 %" })).toBeVisible();
  await expect(shown.getByRole("slider", { name: en["result.byWord"] })).toHaveCount(0); // nor has its one word
  await expect(shown).not.toContainText("best of");
  expect(await history()).toEqual({ ...before, count: before.count + 1 });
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
  const facts = page.locator(".facts:not(.under) > *");
  await expect(facts.last()).toHaveText(/ 1\d\d$/);
  await expect.poll(() => cutFacts(page)).toEqual([]);
});
