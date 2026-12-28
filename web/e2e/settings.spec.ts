// The settings of Practice's round on the back of the board: how they open and close, what the arrow keys and the mouse
// change, and what a hand that types on, a small window or another screen does to them.

import { expect, type Locator, type Page, test } from "@playwright/test";
import { en } from "../src/core/texts/en.ts";
import { pl } from "../src/core/texts/pl.ts";
import { ru } from "../src/core/texts/ru.ts";
import { layoutProblems } from "./layout.ts";
import { bar, demo, letters, pick, picked, says, sheet, open as show, untyped } from "./page.ts";

/** open opens Practice on the demo's rounds. */
const open = (page: Page, kept: Record<string, unknown> = {}) => show(page, "practice", kept);

const typed = (page: Page) => page.locator("[data-text] > span:not([data-m='0'])");
const text = async (page: Page) => (await letters(page).allTextContents()).join("");
const slider = (page: Page, name: "Words" | "Goal") => sheet(page).getByRole("slider", { name, exact: true });
const length = (page: Page, name: string) => sheet(page).getByRole("radio", { name, exact: true });
const press = async (page: Page, ...keys: string[]) => {
  for (const key of keys) await page.keyboard.press(key);
};

/** closed: the keys are back, and the space bar says the settings in short. */
async function closed(page: Page) {
  await expect(sheet(page)).toHaveCount(0);
  await expect(page.locator('[data-key="q"] .legend')).toHaveText("q");
  await expect(bar(page)).toHaveAccessibleName(/Round settings$/);
}

test("Space turns the board over to the settings, and the arrow keys choose one and change it", async ({ page }) => {
  await open(page);
  await expect(bar(page)).toContainText("Settings");
  await expect(says(page)).toHaveText("goal 30 wpm · top 200 words · 30 words");
  const before = await text(page);
  await press(page, "Space");
  await expect.poll(() => picked(page)).toEqual(["top 200 words", "30 wpm", "30 words"]);
  await press(page, "ArrowUp", "ArrowLeft"); // there is no row above the first, and nothing under its first value
  await expect.poll(() => picked(page)).toEqual(["top 200 words", "30 wpm", "30 words"]);
  await press(page, "ArrowRight", "ArrowRight", "ArrowDown", "ArrowRight", "ArrowDown", "ArrowRight");
  await expect.poll(() => picked(page)).toEqual(["top 1k words", "40 wpm", "60 words"]);
  await press(page, "ArrowRight", "ArrowDown", "ArrowUp", "ArrowRight");
  await expect.poll(() => picked(page)).toEqual(["top 1k words", "50 wpm", "15 seconds"]);
  await press(page, "Space");
  await closed(page);
  await expect(says(page)).toHaveText("goal 50 wpm · top 1k words · 15 s");
  await expect(typed(page)).toHaveCount(0);
  await expect.poll(() => text(page)).not.toBe(before); // the words of the level picked
  const kept = async () => (await page.request.get("/api/practice/stats").then((r) => r.json())).goal;
  await expect.poll(kept).toBe(50); // the server's own; the browser has the rest
  await page.reload();
  await expect(says(page)).toHaveText("goal 50 wpm · top 1k words · 15 s");
});

test("no other key does anything while the settings are open: not a letter, not a number", async ({ page }) => {
  await open(page);
  const before = await text(page);
  await press(page, "Space");
  await expect(sheet(page)).toBeVisible();
  for (const key of [..."qwertasdfgzxcvbnm,./;[]1234567890", "Backspace", "Shift", "CapsLock"]) await press(page, key);
  expect(await picked(page)).toEqual(["top 200 words", "30 wpm", "30 words"]);
  await expect(sheet(page)).toBeVisible();
  await press(page, "Escape");
  await closed(page);
  await expect(typed(page)).toHaveCount(0);
  expect(await text(page)).toBe(before);
});

test("a round that waits under the settings loses no letter to them, and the board is not hidden meanwhile", async ({
  page,
}) => {
  await open(page);
  await page.keyboard.type((await untyped(page)).slice(0, 8), { delay: 40 });
  await expect(typed(page)).toHaveCount(8);
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await expect(sheet(page)).toBeVisible();
  await press(page, "Backspace", "Backspace", "Control+Backspace", "Alt+Backspace", "Alt+k");
  await expect(typed(page)).toHaveCount(8);
  await press(page, "Escape");
  await expect(sheet(page)).toHaveCount(0);
  await expect(typed(page)).toHaveCount(8);
  await expect(page.locator('[data-key="q"]')).toBeVisible();
});

test("opened from the space bar with the focus on it, the settings get the very next key", async ({ page }) => {
  await open(page);
  await page.waitForTimeout(700);
  await press(page, "Shift+Tab");
  await bar(page).focus();
  await press(page, "Space");
  await expect(sheet(page)).toBeVisible();
  await press(page, "ArrowDown");
  await expect(sheet(page).locator(".row.on h2")).toHaveText("Goal");
  await press(page, "Enter");
  await closed(page);
});

test("a screen reader hears what has opened, which setting is chosen and what it was set to", async ({ page }) => {
  await open(page);
  await press(page, "Space");
  const heard = sheet(page).locator("[aria-live]");
  await expect(heard).toHaveText("Round settings. Words: top 200 words");
  await press(page, "ArrowDown");
  await expect(heard).toHaveText("Goal: 30 wpm");
  await press(page, "ArrowRight");
  await expect(heard).toHaveText("Goal: 40 wpm");
});

test("Space, Enter, Esc and a click on the wide button turn the board back, and Tab begins another round too", async ({
  page,
}) => {
  await open(page);
  const before = await text(page);
  for (const key of ["Space", "Enter", "Escape", "click", "Tab"]) {
    await page.waitForTimeout(750); // a space sooner after another key opens nothing
    await press(page, "Space");
    await expect(sheet(page)).toBeVisible();
    if (key === "click") await sheet(page).getByRole("button", { name: "done", exact: true }).click();
    else {
      expect(await text(page), key).toBe(before);
      await press(page, key);
    }
    await closed(page);
    await expect(typed(page), key).toHaveCount(0);
  }
  await expect.poll(() => text(page)).not.toBe(before);
});

test("a space that a hand types out of habit opens nothing, and in a round it is a letter", async ({ page }) => {
  await open(page);
  await press(page, "Tab", "Space");
  await page.waitForTimeout(600);
  await closed(page);
  const word = (await text(page)).split(" ")[0] ?? "";
  await page.keyboard.type(word, { delay: 40 });
  await page.waitForTimeout(900); // however long after the letter before it
  await press(page, "Space");
  await expect(typed(page)).toHaveCount(word.length + 1);
  await expect(says(page)).toHaveText("1 / 30 words");
  await expect(sheet(page)).toHaveCount(0);
});

test("each setting has a colour of its own, and only one of them is chosen", async ({ page }) => {
  await open(page);
  await press(page, "Space");
  const rows = sheet(page).locator(".row");
  await expect(rows).toHaveCount(3);
  const colors = await rows.locator(".value b").evaluateAll((all) => all.map((el) => getComputedStyle(el).color));
  expect(new Set(colors).size).toBe(3);
  for (const [i, key] of ["", "ArrowDown", "ArrowDown"].entries()) {
    if (key) await press(page, key);
    await expect(rows.nth(i)).toHaveClass(/\bon\b/);
    await expect(sheet(page).locator(".row.on")).toHaveCount(1);
  }
});

test("the mouse changes a setting by its bars, its arrows and its lengths, and leaves the space to the page", async ({
  page,
}) => {
  await open(page);
  await bar(page).click();
  await expect(sheet(page)).toBeVisible();
  await page.waitForTimeout(500); // the board has turned over
  const words = slider(page, "Words").locator(".place");
  await words.nth(3).click();
  await expect(slider(page, "Words")).toHaveAttribute("aria-valuetext", "top 2k words");
  // a drag over the bars of the goal, past their end
  const goals = slider(page, "Goal").locator(".place");
  const [from, to] = [await goals.nth(1).boundingBox(), await goals.last().boundingBox()];
  if (!from || !to) throw new Error("no bars");
  await page.mouse.move(from.x + 3, from.y + from.height / 2);
  await page.mouse.down();
  await expect(slider(page, "Goal")).toHaveAttribute("aria-valuetext", "40 wpm");
  await page.mouse.move(to.x + 60, to.y + 40, { steps: 5 });
  await page.mouse.up();
  await expect(slider(page, "Goal")).toHaveAttribute("aria-valuetext", "200 wpm");
  await expect(sheet(page).locator(".row.on h2")).toHaveText("Goal"); // the arrow keys go on from there
  await press(page, "ArrowLeft");
  await expect(slider(page, "Goal")).toHaveAttribute("aria-valuetext", "190 wpm");
  await length(page, "60 seconds").click();
  await expect(length(page, "60 seconds")).toBeChecked();
  await sheet(page).locator(".row").nth(2).locator(".arrow").first().click();
  await expect(length(page, "30 seconds")).toBeChecked();
  await press(page, "Space"); // not a second press of what was clicked
  await closed(page);
  await expect(says(page)).toHaveText("goal 190 wpm · top 2k words · 30 s");
});

test("with the focus on a setting the arrow keys take it along, and Enter and Space close the settings", async ({
  page,
}) => {
  await open(page);
  for (const key of ["Enter", "Space"]) {
    await page.waitForTimeout(750);
    await press(page, "Space");
    await expect(sheet(page)).toBeVisible();
    await press(page, "Shift+Tab");
    await slider(page, "Goal").focus();
    await expect(sheet(page).locator(".row.on h2")).toHaveText("Goal");
    await press(page, "ArrowDown");
    const now = sheet(page).locator("[role=radio][aria-checked=true]");
    await expect(now).toBeFocused();
    await press(page, key === "Enter" ? "ArrowRight" : "ArrowLeft");
    await expect(now).toBeFocused();
    await expect(now).toHaveAccessibleName(key === "Enter" ? "60 words" : "30 words");
    await press(page, key);
    await closed(page);
  }
});

test("the next goal is marked once every key keeps the pace, and the next level says how near it is", async ({
  page,
}) => {
  const data = JSON.parse(demo());
  for (const round of data.rounds) round.wpm = 52;
  await show(page, "practice", {}, JSON.stringify(data));
  await press(page, "Space");
  await page.waitForTimeout(500); // the board has turned over
  // the first goal over the speed of the last rounds, however many of the goals below it are passed over
  const next = slider(page, "Goal").locator(".place:has(.ahead)");
  await expect(next).toHaveCount(1);
  await next.hover();
  await expect(page.getByRole("tooltip")).toHaveText("60 wpm. Your letters reach the goal. Go for 60 wpm?");
  await slider(page, "Words").locator(".place:has(.ahead)").hover();
  await expect(page.getByRole("tooltip")).toHaveText(
    /^top 500 words\. \d+ more rounds? at goal speed and 96% accuracy opens? the top 500 words\.$/,
  );
});

test("with the keyboard hidden its key under the text opens the settings, and the board comes and goes", async ({
  page,
}) => {
  await open(page, { keyboard: { learn: true, practice: false } });
  const key = page.locator("[data-text-block]").getByRole("button", { name: /Round settings$/ });
  await expect(page.locator(".board")).toBeHidden();
  await expect(key).toContainText("goal 30 wpm · top 200 words · 30 words");
  await key.click();
  await length(page, "60 seconds").click();
  await press(page, "Escape");
  await expect(sheet(page)).toHaveCount(0);
  await expect(page.locator(".board")).toBeHidden();
  await expect(key).toContainText("goal 30 wpm · top 200 words · 60 s");
  await page.waitForTimeout(750);
  await press(page, "Space");
  await expect(length(page, "60 seconds")).toBeChecked();
  await press(page, "Space");
  await expect(sheet(page)).toHaveCount(0);
  await expect(page.locator(".board")).toBeHidden();
  // in a round the count takes its place
  await press(page, (await text(page))[0] ?? "a");
  await expect(key).toHaveCount(0);
  await expect(page.locator("[data-count]")).toHaveText(/^\d\d s$/);
  await expect(page.locator("[data-count]")).toBeVisible();
});

test("a hidden keyboard is not seen for a moment when the settings open or close", async ({ page }) => {
  await open(page, { keyboard: { learn: true, practice: false } });
  await page.waitForTimeout(700);
  await page.evaluate(() => {
    const w = window as unknown as { seen: string[] };
    w.seen = [];
    const frame = () => {
      const { visibility, opacity } = getComputedStyle(document.querySelector(".whole") ?? document.body);
      if (visibility !== "hidden" && opacity !== "0") w.seen.push(opacity);
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  });
  await press(page, "Space");
  await expect(sheet(page)).toBeVisible();
  await page.waitForTimeout(800);
  await press(page, "Escape");
  await expect(sheet(page)).toHaveCount(0);
  await page.waitForTimeout(700);
  expect(await page.evaluate(() => (window as unknown as { seen: string[] }).seen)).toEqual([]);
});

test("Enter held on a button counts once, and hammered it changes no key and no word more than twice a second", async ({
  page,
}) => {
  await open(page, { keyboard: { learn: true, practice: false } });
  await page.waitForTimeout(700);
  /** changes is when `look` got another look while Enter was held on a button, or tapped, in ms. */
  const changes = async (button: Locator, look: Locator, tapped: boolean) => {
    await page.waitForTimeout(600);
    await press(page, "Shift+Tab");
    await button.focus();
    await look.evaluate((el) => {
      const w = window as unknown as { at: number[]; watch?: MutationObserver };
      w.watch?.disconnect();
      w.at = [];
      const now = () => `${el.classList.contains("on")} ${el.getAttribute("aria-label")}`;
      let last = now();
      w.watch = new MutationObserver(() => {
        if (now() !== last) w.at.push(performance.now());
        last = now();
      });
      w.watch.observe(el, { attributeFilter: ["class", "aria-label"] });
    });
    for (let i = 0; i < 31; i++) {
      await page.keyboard.down("Enter");
      if (tapped) await page.keyboard.up("Enter");
      await page.waitForTimeout(30);
    }
    if (!tapped) await page.keyboard.up("Enter");
    return page.evaluate(() => (window as unknown as { at: number[] }).at);
  };
  const settings = page.getByRole("button", { name: "Settings", exact: true });
  const small = page.locator("[data-text-block] button[aria-keyshortcuts=Space]");
  expect(await changes(settings, small, false), "held").toHaveLength(1);
  for (const look of [small, settings]) {
    const at = await changes(settings, look, true);
    expect(at.length, "tapped").toBeGreaterThan(1);
    expect(Math.min(...at.slice(1).map((t, i) => t - (at[i] ?? 0))), "tapped").toBeGreaterThan(400);
  }
  await page.waitForTimeout(700);
  if (await sheet(page).count()) await press(page, "Escape");
  await expect(sheet(page)).toHaveCount(0);
  await press(page, "Alt+k");
  await expect(page.locator(".board")).toBeVisible();
  const light = page.getByRole("contentinfo").getByRole("button", { name: /light the key/i });
  expect(await changes(light, light, false), "the key light").toHaveLength(1);
});

test("the first letter after the settings brings the keys into a low window, also while the board still turns", async ({
  page,
}) => {
  await page.setViewportSize({ width: 900, height: 420 });
  await open(page);
  await page.waitForTimeout(700);
  await press(page, "Space");
  await expect(sheet(page)).toBeVisible();
  await page.waitForTimeout(700);
  const first = (await text(page))[0] ?? "a";
  await press(page, "Escape");
  await page.waitForTimeout(40);
  await press(page, first);
  await page.waitForTimeout(700);
  await expect(typed(page)).toHaveCount(1);
  const keys = await bar(page).boundingBox();
  expect((keys?.y ?? 999) + (keys?.height ?? 0)).toBeLessThanOrEqual(420);
});

test("the stats and another mode take the place of the settings, and do not bring them back", async ({ page }) => {
  await open(page);
  const stats = page.getByRole("region", { name: "Reinforce Stats" });
  await page.waitForTimeout(750);
  await press(page, "Space");
  await expect(sheet(page)).toBeVisible();
  await press(page, "Backquote");
  await expect(stats).toBeVisible();
  await expect(sheet(page)).toHaveCount(0);
  await press(page, "Escape");
  await expect(stats).toHaveCount(0);
  await closed(page);
  await page.waitForTimeout(750);
  await press(page, "Space");
  await expect(sheet(page)).toBeVisible();
  await press(page, "Alt+2");
  await expect(says(page)).toHaveText(/accuracy\. P opens at 95%/); // Learn's: what its round is for
  await expect(sheet(page)).toHaveCount(0);
  await press(page, "Alt+3");
  await closed(page);
});

test("a click on the space bar opens the settings, also with a second one before the board has turned", async ({
  page,
}) => {
  await open(page);
  await page.waitForTimeout(700);
  await bar(page).evaluate((key: HTMLElement) => {
    key.click();
    key.click();
  });
  await page.waitForTimeout(700);
  await expect(sheet(page)).toBeVisible();
});

test("a double click on the space bar counts as one", async ({ page }) => {
  await open(page);
  await page.waitForTimeout(700);
  await bar(page).dblclick();
  await page.waitForTimeout(700); // the board would have turned back by now
  await expect(sheet(page)).toBeVisible();
  await sheet(page).getByRole("button", { name: "done", exact: true }).dblclick();
  await page.waitForTimeout(700);
  await closed(page);
});

test("the board hammered between the keys and the settings turns twice a second at most", async ({ page }) => {
  await open(page);
  await page.waitForTimeout(700);
  await page.evaluate(() => {
    const w = window as unknown as { turns: number[] };
    w.turns = [];
    let last = false;
    const frame = (t: number) => {
      const now = !!document.querySelector(".whole.over");
      if (now !== last) w.turns.push(t);
      last = now;
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  });
  // the wide button in turn: "done" on the settings, else the space bar
  for (let i = 0; i < 60; i++) {
    await page.evaluate(() =>
      document
        .querySelector<HTMLElement>(document.querySelector(".sheet") ? ".sheet .done [role=button]" : '[data-key=" "]')
        ?.click(),
    );
    await page.waitForTimeout(40);
  }
  const turns = await page.evaluate(() => (window as unknown as { turns: number[] }).turns);
  const gaps = turns.slice(1).map((t, i) => Math.round(t - (turns[i] ?? 0)));
  expect(turns.length).toBeGreaterThan(2);
  expect(Math.min(...gaps), gaps.join(" ")).toBeGreaterThan(400);
});

test("the keys are as large after the settings as before them, also where the board makes room for the settings", async ({
  page,
}) => {
  await open(page);
  for (const [width, height] of [
    [1366, 768],
    [500, 900],
    [333, 600],
  ] as const) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(700);
    const key = () => page.locator('[data-key="q"]').boundingBox();
    const before = await key();
    await press(page, "Space");
    await expect(sheet(page)).toBeVisible();
    await page.waitForTimeout(800);
    await press(page, "Escape");
    await closed(page);
    await page.waitForTimeout(700);
    expect(await key(), `${width}×${height}`).toEqual(before);
  }
});

test("with reduced motion the settings are there at once", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page);
  await page.waitForTimeout(700);
  await press(page, "Space");
  await expect(sheet(page)).toBeVisible();
  const moving = await page.evaluate(
    () => document.getAnimations().filter((a) => Number(a.effect?.getComputedTiming().duration) > 0).length,
  );
  expect(moving).toBe(0);
});

/** cutWords is the words on the keys, on the small ones under the text and in the settings, that have no room there. */
const cutWords = (page: Page) =>
  page.evaluate(() => {
    const out: string[] = [];
    const inside = (el: Element, place: Element | null) => {
      const range = document.createRange();
      range.selectNodeContents(el);
      const words = range.getBoundingClientRect();
      const room = place?.getBoundingClientRect();
      if (!room || !words.width) return;
      if (
        words.left < room.left + 2 ||
        words.right > room.right - 2 ||
        words.top < room.top - 1 ||
        words.bottom > room.bottom + 1
      )
        out.push(`cut: ${el.textContent}`);
    };
    const seen = (el: Element) => el.checkVisibility({ opacityProperty: true, visibilityProperty: true });
    const settings = document.querySelector(".sheet");
    // under the settings the board is on its edge
    const keys = settings
      ? ".sheet button .face span"
      : ":is(.board, [data-text-block]) :is(.legend, button .face span)";
    for (const el of document.querySelectorAll(keys)) if (seen(el)) inside(el, el.closest(".face"));
    for (const row of settings?.querySelectorAll(".row") ?? [])
      for (const el of row.querySelectorAll("h2, p, .length, .bars")) if (seen(el)) inside(el, row);
    // the arrow button is right after the lengths
    for (const el of settings?.querySelectorAll(".unit") ?? [])
      if (
        seen(el) &&
        el.getBoundingClientRect().right > (el.closest(".lengths")?.getBoundingClientRect().right ?? 0) + 1
      )
        out.push(`under the arrow: ${el.textContent}`);
    for (const el of settings?.querySelectorAll(".hint") ?? []) inside(el, settings);
    return out;
  });

const SIZES = [
  { width: 1366, height: 768 },
  { width: 1920, height: 1080 },
  { width: 1366, height: 480 },
  { width: 1024, height: 768 },
  { width: 960, height: 540 },
  { width: 820, height: 600 },
  { width: 683, height: 384 },
];
for (const [lang, table] of Object.entries({ en, pl, ru }))
  test(`the settings and the words of the space bar have room in every window (${lang})`, async ({ page }) => {
    test.slow(); // many windows, one after another
    await open(page, { lang, level: 10, words: 60 }); // the longest words
    const said = async (state: string) => {
      await page.waitForTimeout(750); // the board has turned over, or has changed its size
      const cut = await cutWords(page);
      expect([...cut, ...(await page.evaluate(layoutProblems))], state).toEqual([]);
    };
    const keyboard = page.getByRole("region", { name: table["page.keyboard"] });
    for (const size of SIZES) {
      await page.setViewportSize(size);
      const at = `${size.width}×${size.height}`;
      await said(`${at}, before a round`);
      await press(page, "Space");
      await expect(sheet(page, table)).toBeVisible();
      await said(`${at}, the settings`);
      await press(page, "Escape");
      await expect(sheet(page, table)).toHaveCount(0);
      await press(page, "Alt+k");
      await expect(keyboard).toBeHidden();
      await said(`${at}, the keyboard hidden`);
      await press(page, "Alt+k");
      await expect(keyboard).toBeVisible();
    }
  });

test("the settings' small key has room for its words in the narrowest window", async ({ page }) => {
  for (const lang of ["en", "pl", "ru"]) {
    await open(page, { lang, level: 10, words: 60, keyboard: { learn: true, practice: false } });
    // a window of 1280, 1366, 1536 and 1920 px at 400 %
    for (const width of [320, 342, 384, 480]) {
      await page.setViewportSize({ width, height: 270 });
      await page.waitForTimeout(150);
      const over = await page
        .locator("[data-text-block] button[aria-keyshortcuts=Space] .face")
        .evaluate(
          (el) => (el.firstElementChild?.getBoundingClientRect().height ?? 0) - el.getBoundingClientRect().height,
        );
      expect.soft(over, `${lang}, ${width} px`).toBeLessThanOrEqual(0);
    }
  }
});

test("a picked setting holds for the round that follows it", async ({ page }) => {
  await open(page);
  // the round ends where its first words do
  await page.route("**/portion", (route) => (route.request().postDataJSON().start ? route.continue() : route.abort()));
  const sent: unknown[] = [];
  await page.route("**/api/practice/results", async (route) => {
    sent.push(route.request().postDataJSON());
    await route.continue();
  });
  await pick(page, "top 2k words", "60 words");
  await expect(page.locator("section[aria-busy=false]")).toBeVisible();
  await page.waitForTimeout(500);
  await page.keyboard.type((await untyped(page)).slice(0, 5), { delay: 40 });
  await expect(says(page)).toHaveText(/^[01] \/ 60 words$/);
  await page.keyboard.type(await untyped(page), { delay: 40 });
  await expect(page.locator("[data-last-round]")).toBeVisible();
  expect(sent).toHaveLength(1);
  expect(sent[0]).toMatchObject({ level: 4, length: "words-60", difficulty: "", struck: false });
});
