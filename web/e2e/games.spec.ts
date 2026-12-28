// The mini-games of Basics, played in a real browser: how each is chosen, how it goes and ends, and its record.

import { expect, type Page, test } from "@playwright/test";
import { en } from "../src/core/texts/en.ts";
import { AT_GAMES, asked, bar, bring, choice, GAMES, open, openReset, set, startGame, still } from "./page.ts";

/** toChoice opens Basics at the choice of games, with these records. */
const toChoice = (page: Page, games: Record<string, number> = {}) => open(page, "basics", { ...AT_GAMES, games }, "");

const score = (page: Page) => page.locator(".score .now");
const records = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem("tt.games") ?? "null"));
const result = (page: Page) => page.getByRole("status").getByRole("heading");
/** falling is the lowest letter that falls, "" for none; it waits for nothing, as the game may end at any moment. */
const falling = (page: Page) =>
  page.evaluate(() => document.querySelector(".field")?.getAttribute("aria-label")?.split(" ")[0] ?? "");
const named = async (page: Page) => (await page.locator(".ask").getAttribute("aria-label")) ?? "";
/** other is a letter that is none of these. */
const other = (...chars: string[]) => [..."qwz"].find((ch) => !chars.includes(ch)) ?? "p";

/** repeats waits for the end of the chain and repeats it. */
async function repeats(page: Page) {
  await expect(bar(page)).toHaveText(en["games.repeat"]);
  const chain = ((await page.locator(".chain").getAttribute("aria-label")) ?? "").replaceAll(" ", "");
  await page.keyboard.type(chain, { delay: 40 });
  return chain;
}

/** drown ends Rain without a catch: every wrong key pushes the letters down. */
async function drown(page: Page) {
  while (!(await result(page).count())) {
    const ch = await falling(page);
    if (ch) await page.keyboard.press(other(ch));
    await page.waitForTimeout(40);
  }
}

test("a game opens by its number or a click, with nothing locked, and Esc or its key on the board leads back", async ({
  page,
}) => {
  await open(page, "basics", {}, ""); // the exercises not done
  await page.getByRole("button", { name: en["games.tab"], exact: true }).click();
  for (const [, game] of GAMES) {
    await startGame(page, game);
    await page.keyboard.press("Escape");
  }
  await expect(choice(page)).toBeVisible();
  await page.getByRole("button", { name: en["games.name.rain"] }).click();
  await expect(page.locator(".field")).toBeVisible();
  // the arrow keys, which open the exercises, do nothing in a game
  await page.keyboard.press("ArrowLeft");
  await page.waitForTimeout(600);
  await expect(page.locator(".field")).toBeVisible();
  await page.getByRole("region", { name: "Keyboard" }).getByRole("button").first().click();
  await expect(choice(page)).toBeVisible();
});

test("the last word typed on does not open a game or Learn: the choice takes no key at first", async ({ page }) => {
  await open(page, "basics", { basics: { step: "words", round: 5, done: [] } }, "");
  await page.keyboard.type(await asked(page), { delay: 30 });
  await expect(choice(page)).toBeVisible();
  await page.keyboard.press("1");
  await page.keyboard.press("Enter");
  await page.waitForTimeout(600);
  await expect(choice(page)).toBeVisible();
});

test("Memory: a repeated chain comes back with one key more, a slip shows the right key and ends the game", async ({
  page,
}) => {
  test.slow(); // three chains are shown key by key
  await toChoice(page);
  await startGame(page, "echo");
  await expect(bar(page)).toHaveText(en["games.watch"]);
  await page.keyboard.press("q"); // while the chain is shown a key is no answer
  const first = await repeats(page);
  expect(first).toHaveLength(3);
  await expect(score(page)).toHaveText("3");
  await expect(bar(page)).toHaveText(en["games.watch"]);
  const second = await repeats(page);
  expect(second).toHaveLength(4);
  expect(second.startsWith(first)).toBe(true);
  await expect(score(page)).toHaveText("4");
  await expect(bar(page)).toHaveText(en["games.watch"]);
  await expect(bar(page)).toHaveText(en["games.repeat"]);
  const slip = other(first[0] ?? "");
  await page.keyboard.press(slip);
  const lit = page.locator(".chain .lit");
  await expect(lit).toContainText(first[0]?.toUpperCase() ?? "");
  await expect(page.locator(".chain .wrong")).toHaveText(slip.toUpperCase());
  await expect(result(page)).toHaveText("4 keys in a row");
  await expect(page.getByText(en["games.newBest"])).toBeVisible();
  expect(await records(page)).toMatchObject({ echo: 4 });
});

test("Memory: an answer may begin while the last key is still lit, and Space is none", async ({ page }) => {
  await toChoice(page);
  await startGame(page, "echo");
  const chain = ((await page.locator(".chain").getAttribute("aria-label")) ?? "").replaceAll(" ", "");
  await expect(page.locator(".chain .key").last()).toHaveClass(/\blit\b/);
  await page.keyboard.press("Space");
  await expect(bar(page)).toHaveText(en["games.watch"]);
  await page.keyboard.type(chain, { delay: 40 });
  await expect(score(page)).toHaveText("3");
});

test("Rain: a letter falls onto its own key, a press before that catches it, and the third to land ends the game", async ({
  page,
}) => {
  test.slow();
  await toChoice(page);
  await startGame(page, "rain");
  for (let n = 1; n <= 3; n++) {
    await expect.poll(() => falling(page)).not.toBe("");
    await page.keyboard.press(await falling(page));
    await expect(score(page)).toHaveText(`${n}`);
  }
  await expect.poll(() => falling(page)).not.toBe("");
  const ch = await falling(page);
  const wrong = other(ch);
  const y = async () => (await page.locator(".drop").first().boundingBox())?.y ?? 0;
  const before = await y();
  await page.keyboard.press(wrong); // pushed down by a wrong key, which is written on it
  await expect(page.locator(".drop .wrong")).toHaveText(wrong.toUpperCase());
  expect((await y()) - before).toBeGreaterThan(10);
  // it lies on its key when it has landed
  while (!(await page.locator(".drop.lain").count())) await page.keyboard.press(wrong);
  const [drop, key] = await Promise.all([
    page.locator(".drop.lain").first().boundingBox(),
    page
      .locator(
        `[data-key="${(await page.locator(".drop.lain .key").first().textContent())?.trim()[0]?.toLowerCase()}"]`,
      )
      .boundingBox(),
  ]);
  const middle = (b: typeof drop) => [(b?.x ?? 0) + (b?.width ?? 0) / 2, (b?.y ?? 0) + (b?.height ?? 0) / 2];
  const [dx = 99, dy = 99] = middle(drop).map((v, i) => Math.abs(v - (middle(key)[i] ?? 0)));
  expect(Math.max(dx, dy), "px between the middle of the letter and of its key").toBeLessThan(4);
  await expect(page.getByRole("img", { name: "2 lives left" })).toBeVisible();
  await drown(page);
  await expect(result(page)).toHaveText("3 letters caught");
  expect(await records(page)).toMatchObject({ rain: 3 });
});

test("Blindfold: a found letter leaves the board and counts, a wrong key shows the right one, and a minute ends it", async ({
  page,
}) => {
  await toChoice(page);
  await startGame(page, "blind");
  await page.clock.install();
  const letter = (ch: string) => page.locator(`[data-key="${ch}"] .legend`);
  for (const ch of "asdfjkl") await expect(letter(ch)).toHaveCount(0);
  await expect(letter("g")).toHaveText("g"); // shown as a capital by its style
  const ch = await named(page);
  await page.keyboard.press(ch);
  await expect(score(page)).toHaveText("1");
  await expect(letter(ch)).toHaveCount(0);
  // a letter that took a second key comes back to the board and does not count
  const slip = await named(page);
  await page.keyboard.press(other(slip));
  await expect(letter(slip)).toHaveText(slip);
  await expect(page.locator(`[data-key="${slip}"]`)).toHaveClass(/\bnow\b/);
  expect(await named(page)).toBe(slip);
  await page.keyboard.press(slip);
  await expect.poll(() => named(page)).not.toBe(slip);
  await expect(score(page)).toHaveText("1");
  await page.clock.runFor(61_000);
  await expect(result(page)).toHaveText("1 letter found");
  expect(await records(page)).toMatchObject({ blind: 1 });
});

test("Rain: the letters fall onto their keys after the window, or the text over them, has changed its size", async ({
  page,
}) => {
  await toChoice(page);
  await startGame(page, "rain");
  await expect.poll(() => falling(page)).not.toBe("");
  await page.setViewportSize({ width: 900, height: 520 });
  const ch = await falling(page);
  const places = () =>
    page.evaluate((key) => {
      const x = (el?: Element | null) => {
        const { left = 0, right = 0 } = el?.getBoundingClientRect() ?? {};
        return (left + right) / 2;
      };
      return Math.abs(x(document.querySelector(".drop")) - x(document.querySelector(`[data-key="${key}"]`)));
    }, ch);
  await expect.poll(places).toBeLessThan(1);
  // one more line of text, as a score of three digits makes in a narrow window: the field moves down, its size stays
  const add = (css: string) =>
    page.evaluate((css) => {
      const sheet = new CSSStyleSheet();
      sheet.replaceSync(css);
      document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
    }, css);
  await add(".lesson .exercise { flex: none }");
  await page.waitForTimeout(100);
  await add(".lesson .how { padding-bottom: 24px }");
  await page.locator(".drop.lain .key").first().waitFor({ timeout: 12_000 });
  const off = await page.evaluate(() => {
    const drop = document.querySelector(".drop.lain .key");
    const key = document.querySelector(`[data-key="${drop?.textContent?.trim().toLowerCase()}"]`);
    const y = (el?: Element | null) => {
      const { top = 0, bottom = 0 } = el?.getBoundingClientRect() ?? {};
      return (top + bottom) / 2;
    };
    return Math.abs(y(drop) - y(key));
  });
  expect(off, "a landed letter off its key").toBeLessThan(1);
});

test("Rain: a wrong key is written on the lowest letter of that moment, not on one that comes later", async ({
  page,
}) => {
  await toChoice(page);
  await startGame(page, "rain");
  await page.keyboard.press("z"); // before the first letter
  await expect.poll(() => falling(page)).not.toBe("");
  await expect(page.locator(".drop .wrong")).toHaveCount(0);
  await page.keyboard.press("z");
  await expect(page.locator(".drop .wrong")).toHaveText("Z");
  await page.keyboard.press(await falling(page));
  await expect.poll(() => falling(page)).not.toBe("");
  await expect(page.locator(".drop .wrong")).toHaveCount(0);
});

test("the result says whether the record is beaten, Enter starts the game again, and the choice shows the record", async ({
  page,
}) => {
  test.slow(); // two games
  await toChoice(page, { echo: 9, rain: 2 });
  await startGame(page, "rain");
  await expect(page.locator(".score .best")).toHaveText("best 2");
  await drown(page);
  await expect(result(page)).toHaveText("0 letters caught");
  await expect(page.getByText("Your record is 2.")).toBeVisible();
  await page.waitForTimeout(600); // the card takes no key in its first half second
  await page.keyboard.press("Enter");
  for (let n = 1; n <= 3; n++) {
    await expect.poll(() => falling(page)).not.toBe("");
    await page.keyboard.press(await falling(page));
    await expect(score(page)).toHaveText(`${n}`);
  }
  await drown(page);
  await expect(page.getByText(en["games.newBest"])).toBeVisible();
  await page.waitForTimeout(600);
  await page.keyboard.press("Escape");
  await expect(choice(page)).toBeVisible();
  await expect(page.getByRole("button", { name: "Rain" })).toContainText("best 3");
  await expect(page.getByRole("button", { name: /^Memory/ })).toContainText("best 9");
  expect(await records(page)).toEqual({ echo: 9, rain: 3, blind: 0 });
});

test("a record counts in a game that is left before its end", async ({ page }) => {
  await toChoice(page, { rain: 1 });
  await startGame(page, "rain");
  for (let n = 1; n <= 2; n++) {
    await expect.poll(() => falling(page)).not.toBe("");
    await page.keyboard.press(await falling(page));
    await expect(score(page)).toHaveText(`${n}`);
  }
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "Rain" })).toContainText("best 2");
});

test("a game stops while its window is not the active one, and the key that starts it again is no move", async ({
  page,
}) => {
  await toChoice(page);
  await startGame(page, "rain");
  await expect.poll(() => falling(page)).not.toBe("");
  await page.evaluate(() => dispatchEvent(new Event("blur")));
  await expect(page.getByText(en["games.paused"])).toBeVisible();
  await expect(page.getByText(en["games.how.rain"])).toBeHidden();
  const y = async () => (await page.locator(".drop").first().boundingBox())?.y;
  const stopped = await y();
  await page.waitForTimeout(500);
  expect(await y()).toBe(stopped);
  await page.keyboard.press(await falling(page));
  await expect(page.getByText(en["games.how.rain"])).toBeVisible();
  await expect(score(page)).toHaveText("0");
  await expect.poll(y).toBeGreaterThan(stopped ?? 0);
});

test("a pause moves no game, though it says less than what the game asks for", async ({ page }) => {
  await page.setViewportSize({ width: 800, height: 600 }); // what to do takes two lines
  await toChoice(page);
  for (const [, game] of GAMES) {
    await startGame(page, game);
    const picture = page.locator(".picture");
    await still(page);
    const place = await picture.boundingBox();
    await page.evaluate(() => dispatchEvent(new Event("blur")));
    await expect(page.getByText(en["games.paused"])).toBeVisible();
    expect(await picture.boundingBox(), game).toEqual(place);
    await page.keyboard.press("Escape");
  }
});

test("the reset of everything erases the records too", async ({ page }) => {
  await toChoice(page, { rain: 12 });
  await bring(page);
  await set(page, AT_GAMES);
  await page.reload();
  await expect(page.getByRole("button", { name: "Rain" })).toContainText("best 12");
  await (await openReset(page)).getByRole("button", { name: "Reset all" }).click();
  await expect(page.getByText("Everything has been reset.")).toBeVisible();
  await page.getByRole("button", { name: en["games.tab"], exact: true }).click();
  await expect(page.getByRole("button", { name: "Rain" })).toContainText(en["games.what.rain"]);
  expect(await records(page)).toBeNull();
});

test("right and wrong keys hammered in turn in Blindfold light the red mark and a finger twice a second at most", async ({
  page,
}) => {
  await toChoice(page);
  await startGame(page, "blind");
  const most = await page.evaluate(async () => {
    const lit = new Map<string, number[]>(); // when each place was lit
    let before = new Set<string>();
    const look = () => {
      const now = new Set(
        [...document.querySelectorAll(".hand .finger")].flatMap((el, i) => (el.matches(".lit") ? [`${i}`] : [])),
      );
      if (document.querySelector(".ask .wrong")) now.add("mark");
      for (const place of now) if (!before.has(place)) lit.set(place, [...(lit.get(place) ?? []), performance.now()]);
      before = now;
    };
    const press = (key: string) =>
      dispatchEvent(new KeyboardEvent("keydown", { key, code: `Key${key.toUpperCase()}`, cancelable: true }));
    const from = performance.now();
    for (let n = 0; performance.now() - from < 4000; n++) {
      const ask = document.querySelector(".ask")?.getAttribute("aria-label") ?? "";
      press(n % 2 ? ask : ask === "q" ? "w" : "q");
      await new Promise(requestAnimationFrame);
      look();
    }
    return [...lit].map(([place, at]) => [
      place,
      Math.max(...at.map((t) => at.filter((u) => u >= t && u < t + 950).length)),
    ]);
  });
  expect(most.map(([place]) => place)).toContain("mark");
  for (const [place, times] of most) expect(times, `${place} in a second`).toBeLessThanOrEqual(2);
});
