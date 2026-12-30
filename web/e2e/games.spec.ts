// The mini-games of Basics, played in a real browser: how each is chosen, how it goes and ends, and its record.

import { expect, type Page, test } from "@playwright/test";
import { en } from "../src/core/texts/en.ts";
import { pl } from "../src/core/texts/pl.ts";
import { AT_GAMES, asked, bring, choice, GAMES, howTo, open, openReset, set, startGame, still } from "./page.ts";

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

/** bar is the space bar: it begins a game, and counts what is left of it. */
const bar = (page: Page) => page.locator('[data-key=" "]');

/** asks is what a game says to do now. */
const asks = (page: Page) => page.locator(".how span:not(.off)");

/** repeats waits for the end of the chain and repeats it. */
async function repeats(page: Page) {
  await expect(asks(page)).toHaveText(en["games.do.repeat"]);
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
  await expect(page.getByText(en["games.step.rain.2"])).toBeVisible();
  await bar(page).click();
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

test("a game first says how to play it, and begins with Space, Enter or a click on the space bar", async ({ page }) => {
  await toChoice(page, { rain: 12 });
  for (const [, game] of GAMES) {
    await howTo(page, game);
    for (const n of [1, 2, 3] as const)
      await expect(page.locator(".steps li").nth(n - 1)).toContainText(en[`games.step.${game}.${n}`]);
    await expect(bar(page)).toHaveAccessibleName(en["games.go"]);
    // a letter does not begin it, so nobody misses the first moments of a game
    await page.keyboard.press("f");
    await page.waitForTimeout(600);
    await expect(page.locator(".steps li")).toHaveCount(3);
    if (game === "echo") await page.keyboard.press("Space");
    else if (game === "rain") await page.keyboard.press("Enter");
    else await bar(page).click();
    await expect(page.locator(".steps")).toHaveCount(0);
    await expect(page.locator(".chain, .field, .ask")).toBeVisible();
    await page.keyboard.press("Escape");
  }
  // Esc leads back from here too
  await howTo(page, "rain");
  await expect(page.locator(".score .best")).toHaveText("best 12");
  await page.keyboard.press("Escape");
  await expect(choice(page)).toBeVisible();
});

test("Memory: a repeated chain comes back with one key more, a slip takes a life and shows the chain again", async ({
  page,
}) => {
  test.slow(); // the chains are shown key by key
  await toChoice(page);
  await startGame(page, "echo");
  await expect(asks(page)).toHaveText(en["games.do.watch"]);
  await page.keyboard.press("q"); // while the chain is shown a key is no answer
  const first = await repeats(page);
  expect(first).toHaveLength(3);
  await expect(score(page)).toHaveText("3");
  await expect(asks(page)).toHaveText(en["games.do.watch"]);
  // only the key that the chain has more is shown, not the ones just repeated
  await expect(page.locator(".chain .key").nth(3)).toHaveClass(/\blit\b/, { timeout: 1500 });
  const second = await repeats(page);
  expect(second).toHaveLength(4);
  expect(second.startsWith(first)).toBe(true);
  await expect(score(page)).toHaveText("4");
  const slip = other(first[0] ?? "");
  for (let left = 2; left >= 0; left--) {
    await expect(asks(page)).toHaveText(en["games.do.watch"]);
    await expect(asks(page)).toHaveText(en["games.do.repeat"], { timeout: 10_000 }); // the slip, then the whole chain
    await page.keyboard.press(slip);
    await expect(asks(page)).toHaveText(en[left ? "games.do.slip" : "games.do.last"]);
    // the right key is lit in the chain and on the board, and the wrong one is red
    await expect(page.locator(".chain .lit")).toContainText(first[0]?.toUpperCase() ?? "");
    await expect(page.locator(".chain .wrong")).toHaveText(slip.toUpperCase());
    await expect(page.locator(`[data-key="${first[0]}"]`)).toHaveClass(/\bnow\b/);
    await expect(page.locator(`[data-key="${slip}"]`)).toHaveClass(/\bmiss\b/);
    await expect(page.locator(".lives .lost")).toHaveCount(3 - left);
  }
  await expect(result(page)).toHaveText("4 keys in a row");
  await expect(page.getByText(en["games.newBest"])).toBeVisible();
  // the keys to practise are named, and stay bright on the board
  await expect(page.getByText(`Weak spots: ${first[0]?.toUpperCase()}.`)).toBeVisible();
  expect(await records(page)).toMatchObject({ echo: 4 });
});

test("Memory: an answer may begin while the last key is still lit, and Space is none", async ({ page }) => {
  await toChoice(page);
  await startGame(page, "echo");
  const chain = ((await page.locator(".chain").getAttribute("aria-label")) ?? "").replaceAll(" ", "");
  await expect(page.locator(".chain .key").last()).toHaveClass(/\blit\b/);
  await page.keyboard.press("Space");
  await expect(asks(page)).toHaveText(en["games.do.watch"]);
  await page.keyboard.type(chain, { delay: 40 });
  await expect(score(page)).toHaveText("3");
});

test("Memory: tapping along with a chain that ends with its first key begins no answer", async ({ page }) => {
  await toChoice(page);
  await howTo(page, "echo");
  await page.evaluate(() => {
    Math.random = () => 0;
  });
  await page.keyboard.press("Space");
  const keys = page.locator(".chain .key");
  await expect(page.locator(".chain")).toHaveAttribute("aria-label", "a s a");
  for (const [i, ch] of [..."asa"].entries()) {
    await expect(keys.nth(i)).toHaveClass(/\blit\b/);
    await page.keyboard.press(ch);
  }
  await expect(asks(page)).toHaveText(en["games.do.watch"]);
  await expect(asks(page)).toHaveText(en["games.do.repeat"]);
  await page.keyboard.type("asa", { delay: 40 });
  await expect(score(page)).toHaveText("3");
  await expect(page.locator(".lives .lost")).toHaveCount(0);
});

test("Rain: a letter falls over its own key, a press before that catches it, and the third to land ends the game", async ({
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
  // its key is lit on the board, and of the letters only the lowest
  await expect(page.locator(`[data-key="${ch}"]`)).toHaveClass(/\bnow\b/);
  await expect(page.locator(".drop .lit")).toHaveCount(1);
  await expect(bar(page)).toHaveText(en["games.stage.1"]);
  const y = async () => (await page.locator(".drop").first().boundingBox())?.y ?? 0;
  const before = await y();
  await page.keyboard.press(wrong); // pushed down by a wrong key, which is written on it
  await expect(page.locator(".drop .wrong")).toHaveText(wrong.toUpperCase());
  await expect(page.locator(`[data-key="${wrong}"]`)).toHaveClass(/\bmiss\b/);
  expect((await y()) - before).toBeGreaterThan(5);
  // it lies at the bottom of the tray when it has landed, over its key
  while (!(await page.locator(".drop.lain").count())) await page.keyboard.press(wrong);
  const { drop, tray, key } = await page.evaluate(() => {
    const box = (el?: Element | null) => el?.getBoundingClientRect().toJSON() ?? {};
    const lain = document.querySelector(".drop.lain");
    const ch = lain?.querySelector(".key")?.textContent?.trim().toLowerCase();
    return {
      drop: box(lain),
      tray: box(document.querySelector(".field")),
      key: box(document.querySelector(`[data-key="${ch}"]`)),
    };
  });
  expect(Math.abs(drop.x + drop.width / 2 - key.x - key.width / 2), "px beside its key").toBeLessThan(1);
  expect(tray.bottom - drop.bottom, "px over the bottom of the tray").toBeGreaterThan(6);
  expect(tray.bottom - drop.bottom, "px over the bottom of the tray").toBeLessThan(18);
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
  await expect(page.getByText(/^A new record\. Weak spots: /)).toContainText(slip.toUpperCase());
  expect(await records(page)).toMatchObject({ blind: 1 });
});

test("Blindfold: the next two letters stand behind the one to find, and come up in that order", async ({ page }) => {
  await toChoice(page);
  await startGame(page, "blind");
  const line = async () =>
    (await page
      .locator(".letter")
      .evaluateAll((all) =>
        all
          .filter((el) => el.getAttribute("style")?.includes("--place: -1") === false)
          .map((el) => el.textContent?.trim()[0]?.toLowerCase() ?? ""),
      )) as string[];
  for (let n = 1; n <= 5; n++) {
    const [ask = "", ...after] = await line();
    expect(ask).toBe(await named(page));
    expect(after).toHaveLength(2);
    await page.keyboard.press(ask);
    await expect(score(page)).toHaveText(`${n}`);
    expect((await line()).slice(0, 2)).toEqual(after);
  }
});

test("Blindfold: a letter looked for too long is shown on the board, and does not count", async ({ page }) => {
  await toChoice(page);
  await startGame(page, "blind");
  const ch = await named(page);
  const key = page.locator(`[data-key="${ch}"]`);
  await expect(asks(page)).toHaveText(en["games.do.find"]);
  await expect(key).not.toHaveClass(/\bnow\b/);
  await expect(key).toHaveClass(/\bnow\b/, { timeout: 6000 });
  await expect(key.locator(".legend")).toHaveText(ch);
  await expect(asks(page)).toHaveText(en["games.do.shown"]);
  await page.keyboard.press(ch);
  await expect.poll(() => named(page)).not.toBe(ch);
  await expect(score(page)).toHaveText("0");
});

test("Rain: the letters fall over their keys, inside the tray, after the window has changed its size", async ({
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
  // nothing of the game leaves its tray, in a low window too
  await page.locator(".drop.lain").first().waitFor({ timeout: 12_000 });
  const inside = await page.evaluate(() => {
    const [tray, drop] = [".field", ".drop.lain"].map((of) => document.querySelector(of)?.getBoundingClientRect());
    return !!tray && !!drop && drop.top >= tray.top && drop.bottom <= tray.bottom && tray.bottom <= innerHeight;
  });
  expect(inside, "a landed letter in its tray").toBe(true);
});

test("Rain: a lost heart fills with every letter caught in a row, and is back after six", async ({ page }) => {
  test.slow();
  await toChoice(page);
  await startGame(page, "rain");
  await expect(page.locator(".lives .lost")).toHaveCount(1, { timeout: 15_000 });
  await expect(page.locator(".heal")).toHaveCSS("clip-path", "inset(100% 0px 0px)");
  const clips = new Set<string>();
  for (let n = 1; n <= 6; n++) {
    await expect(page.locator(".lives .lost"), `before letter ${n}`).toHaveCount(1);
    await expect.poll(() => falling(page)).not.toBe("");
    await page.keyboard.press(await falling(page));
    await expect(score(page)).toHaveText(`${n}`);
    clips.add(
      (await page
        .locator(".heal")
        .getAttribute("style", { timeout: 500 })
        .catch(() => "")) ?? "",
    );
  }
  expect(clips.size).toBe(6);
  await expect(page.locator(".lives .lost")).toHaveCount(0);
});

test("Rain: the third letter to land ends the game with no key pressed, and wrong keys alone do not", async ({
  page,
}) => {
  test.slow();
  await toChoice(page);
  await startGame(page, "rain");
  // two wrong keys, each shown for a second, take no life and end nothing
  for (let n = 0; n < 2; n++) {
    await expect.poll(() => falling(page)).not.toBe("");
    await page.keyboard.press(other(await falling(page)));
    await page.waitForTimeout(1100);
  }
  await expect(page.locator(".field")).toBeVisible();
  await expect(page.locator(".lives .lost")).toHaveCount(3, { timeout: 20_000 });
  await expect(result(page)).toHaveText("0 letters caught", { timeout: 4000 });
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

test("Rain: a key pressed too early is not red again when its own letter is caught", async ({ page }) => {
  await toChoice(page);
  await howTo(page, "rain");
  await page.evaluate(() => {
    Math.random = () => 0;
  });
  await page.keyboard.press("Space");
  await expect.poll(() => falling(page)).toBe("a");
  await page.evaluate(() => {
    Math.random = () => 0.15; // the next letter is an s
  });
  const key = page.locator('[data-key="s"]');
  await page.keyboard.press("s");
  await expect(key).toHaveClass(/\bmiss\b/);
  await page.waitForTimeout(250);
  await page.keyboard.press("a");
  await expect.poll(() => falling(page)).toBe("s");
  await expect(key).toHaveClass(/\bnow\b/);
  await page.keyboard.press("s");
  await expect(score(page)).toHaveText("2");
  await expect(key).not.toHaveClass(/\bmiss\b/, { timeout: 100 });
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
  await expect(page.getByText("Record: 2.")).toBeVisible();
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
  await expect(page.getByText(en["games.do.catch"])).toBeHidden();
  const y = async () => (await page.locator(".drop").first().boundingBox())?.y;
  const stopped = await y();
  await page.waitForTimeout(500);
  expect(await y()).toBe(stopped);
  await page.keyboard.press(await falling(page));
  await expect(page.getByText(en["games.do.catch"])).toBeVisible();
  await expect(score(page)).toHaveText("0");
  await expect.poll(y).toBeGreaterThan(stopped ?? 0);
});

test("a pause moves no game", async ({ page }) => {
  await page.setViewportSize({ width: 760, height: 600 });
  await open(page, "basics", { ...AT_GAMES, lang: "pl" }, "");
  for (const [, game] of GAMES) {
    await startGame(page, game, pl);
    const picture = page.locator(".picture");
    await still(page);
    const place = await picture.boundingBox();
    await page.evaluate(() => dispatchEvent(new Event("blur")));
    await expect(page.getByText(pl["games.paused"])).toBeVisible();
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

test("right and wrong keys hammered in turn in Blindfold light the red mark, a finger and a key twice a second at most", async ({
  page,
}) => {
  await toChoice(page);
  await startGame(page, "blind");
  const most = await page.evaluate(async () => {
    const lit = new Map<string, number[]>(); // when each place was lit
    let before = new Set<string>();
    const look = () => {
      const now = new Set(
        [...document.querySelectorAll(".board [data-finger]")].flatMap((el, i) => (el.matches(".lit") ? [`${i}`] : [])),
      );
      if (document.querySelector(".ask .wrong")) now.add("mark");
      for (const key of document.querySelectorAll<HTMLElement>(".board .cap:is(.now, .miss)"))
        now.add(`key ${key.dataset.key}`);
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

test("a right key pressed again as a wrong one in Blindfold turns red half a second after it was lit, not sooner", async ({
  page,
}) => {
  await toChoice(page);
  await startGame(page, "blind");
  await expect(bar(page)).not.toHaveText(en["games.go"]); // the board follows within half a second
  const lit = await page.evaluate(async () => {
    const ask = document.querySelector(".ask")?.getAttribute("aria-label") ?? "";
    const key = document.querySelector(`.board .cap[data-key="${ask}"]`);
    const at: [string, number][] = []; // each light of the key, and when it came
    let before = "";
    const from = performance.now();
    for (let n = 0; performance.now() - from < 1500; n++) {
      // right at first; then another letter is asked for, and the same key is wrong
      if (n < 2)
        dispatchEvent(new KeyboardEvent("keydown", { key: ask, code: `Key${ask.toUpperCase()}`, cancelable: true }));
      await new Promise(requestAnimationFrame);
      const now = ["now", "miss"].find((light) => key?.classList.contains(light)) ?? "";
      if (now && now !== before) at.push([now, performance.now()]);
      before = now;
    }
    return at;
  });
  expect(lit.map(([light]) => light)).toEqual(["now", "miss"]);
  const [[, found = 0] = [], [, red = 0] = []] = lit;
  expect(red - found).toBeGreaterThan(450); // less a few frames
});
