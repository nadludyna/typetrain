// What a person does on the site, typed in a real browser. Every test is a
// new browser, so a new guest with no rounds.

import { execFileSync } from "node:child_process";
import { expect, type Page, test } from "@playwright/test";
import type { LearnResult, LearnStats, Portions } from "../src/core/api-types.ts";
import { en, type Key } from "../src/core/texts/en.ts";
import { pl } from "../src/core/texts/pl.ts";
import { ru } from "../src/core/texts/ru.ts";
import { returning } from "./seed.ts";

// Every test here starts after the intro and the guide (first-visit.spec.ts has those).
test.beforeEach(({ page }) => returning(page));

const DELAY = 70; // ms between presses: about 170 wpm, under the server's 400

/** named is the name a screen reader hears for a part of the page, in whatever language the page is in. */
const named = (key: Key) => new RegExp(`^(${[en, pl, ru].map((t) => t[key]).join("|")})$`);

/** untyped is the visible text from the caret on. */
async function untyped(page: Page) {
  return page.locator("[data-text] > span[data-m='0']:not(.invisible)").allTextContents();
}

/** typeRound types what is shown until the round is over (its counter starts again or a card shows). */
async function typeRound(page: Page, wrongAt = -1) {
  let n = 0;
  for (let tries = 0; tries < 40; tries++) {
    const chars = await untyped(page);
    if (!chars.length) break;
    for (const c of chars) {
      await page.keyboard.press(n === wrongAt ? "x" : c === " " ? "Space" : c, { delay: 0 });
      n++;
      await page.waitForTimeout(DELAY);
    }
    if (
      (await page.getByRole("status").count()) ||
      (await page.getByRole("region", { name: named("name.result") }).count())
    )
      break;
    if ((await counter(page)).startsWith("0 /")) break;
  }
  return n;
}

const counter = async (page: Page) =>
  ((await page.locator("section[aria-busy] [data-count]").textContent()) ?? "").replace(/\s+/g, " ").trim();

async function toLearn(page: Page) {
  await page.goto("/");
  await page.getByRole("button", { name: "Learn", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Can you touch type already?" })).toBeVisible();
  await page.keyboard.press("1"); // the first question: No
  await expect(page.getByRole("region", { name: "Text to type" })).toHaveAttribute("aria-busy", "false");
}

/** spinTo steps a picker with the arrow keys until it shows the wanted value. */
async function spinTo(page: Page, name: string, value: string) {
  const picker = page.getByRole("spinbutton", { name });
  await picker.focus();
  for (const key of ["ArrowDown", "ArrowUp"]) {
    for (let i = 0; i < 12 && (await picker.getAttribute("aria-valuetext")) !== value; i++) await picker.press(key);
  }
  await expect(picker).toHaveAttribute("aria-valuetext", value);
}

test("Basics: five lines a step, then the next opens by itself; arrows go back and on; it ends in Learn", async ({
  page,
}) => {
  await page.goto("/");
  const step = (name: string) => expect(page.getByRole("heading", { name })).toBeVisible();
  await step("Index fingers on F and J");
  await page.keyboard.press("j"); // wrong: F comes first
  await step("Index fingers on F and J");
  const shown = page.locator("main p[aria-label]");
  await expect(shown).toHaveAttribute("aria-label", "fj");
  // five lines of the same keys, each a fresh one, then the second step
  for (let n = 0; n < 5; n++) {
    const line = (await shown.getAttribute("aria-label")) ?? "";
    expect(line).toMatch(/^[fj ]+$/);
    for (const ch of line) await page.keyboard.press(ch === " " ? "Space" : ch);
    if (n < 4) await expect(shown).not.toHaveAttribute("aria-label", line);
  }
  await step("Rest your fingers on the home row");
  await expect(shown).toHaveAttribute("aria-label", "asdf jkl;");
  await page.keyboard.press("ArrowLeft");
  await step("Index fingers on F and J");
  await page.keyboard.press("ArrowRight");
  await step("Rest your fingers on the home row");
  await page.getByRole("button", { name: "Your first words without looking" }).click();
  await expect(shown).toHaveAttribute("aria-label", "sad lad fed led all fall sale deal");
  await page.keyboard.press("Enter");
  await step("Basics in the bag");
  await page.keyboard.press("Enter");
  await step("Can you touch type already?");
  await page.keyboard.press("3"); // Yes: you type blind already, so Reinforce takes you from here
  await expect(
    page.getByRole("navigation", { name: "Modes" }).getByRole("button", { name: "Reinforce" }),
  ).toHaveAttribute("aria-current", "page");
  await expect(page.locator("[data-text]")).toBeVisible();
  // and Learn, if you go back to it, starts past its first letters
  const stats = await page.request.get("/api/learn/stats").then((r) => r.json());
  expect(stats.unlocked).toBe(10);
});

for (const lang of ["en", "ru"]) {
  test(`Basics: every step's line fits the frame and stands at one height, ${lang}`, async ({ page }) => {
    await page.addInitScript((l) => localStorage.setItem("tt.lang", JSON.stringify(l)), lang);
    await page.goto("/");
    const section = page.getByRole("region", { name: named("name.line") });
    const line = section.locator("p[aria-label]");
    const tops = new Set<number>();
    for (let step = 0; step < 5; step++) {
      await expect(line).toBeVisible();
      // a step comes in moving up: measured once it has landed
      await page.evaluate(() =>
        Promise.all(
          document
            .getAnimations()
            .filter((a) => a.effect?.getComputedTiming().iterations !== Number.POSITIVE_INFINITY)
            // an animation cut short by the next one rejects; it has stopped moving all the same
            .map((a) => a.finished.catch(() => undefined)),
        ).then(() => undefined),
      );
      const [frame, box] = [await section.boundingBox(), await line.boundingBox()];
      expect(box?.x, `step ${step + 1} starts in the frame`).toBeGreaterThanOrEqual(frame?.x ?? 0);
      expect((box?.x ?? 0) + (box?.width ?? 0), `step ${step + 1} ends in the frame`).toBeLessThanOrEqual(
        (frame?.x ?? 0) + (frame?.width ?? 0),
      );
      tops.add(Math.round((box?.y ?? 0) + (box?.height ?? 0) / 2));
      await page.keyboard.press("ArrowRight");
    }
    // a smaller line is centred to a fraction of a pixel: one pixel is not a jump
    expect(Math.max(...tops) - Math.min(...tops), `the line's height in each step: ${[...tops]}`).toBeLessThanOrEqual(
      1,
    );
  });
}

test("Basics: a step lights only the keys typed in it, not those of the step before", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Index fingers on F and J" })).toBeVisible();
  const lit = page.locator("[data-lit]");
  for (const ch of "fj") await page.keyboard.press(ch);
  await expect(lit).toHaveCount(2);
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("heading", { name: "Rest your fingers on the home row" })).toBeVisible();
  await expect(lit).toHaveCount(0);
  await page.keyboard.press("a");
  await expect(lit).toHaveCount(1);
  await page.keyboard.press("ArrowLeft");
  await expect(lit).toHaveCount(0);
});

test("Basics: a key during the tick after a line goes on at once, and is not lost", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Index fingers on F and J" })).toBeVisible();
  const shown = page.locator("main p[aria-label]");
  const tick = page.locator("[data-tick]");
  for (const ch of "fj") await page.keyboard.press(ch);
  await expect(tick).toHaveClass(/opacity-100/); // the line is done
  await page.keyboard.press("f"); // typed on at once, as a fast typist does
  // no wait for the tick's timer: the next line is there, and the f counts on it if it starts with f
  expect(await tick.getAttribute("class")).toMatch(/opacity-0/);
  const line = (await shown.getAttribute("aria-label")) ?? "";
  const typed = await page.locator("main p[aria-label] > span.text-ink").count();
  expect(typed).toBe(line.startsWith("f") ? 1 : 0);
});

test("Basics: the space to type is marked in its own cell, with no sign drawn over the letters", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Reaching up to the top row" }).click();
  const shown = page.locator("main p[aria-label]");
  const line = (await shown.getAttribute("aria-label")) ?? "";
  for (const ch of line.slice(0, line.indexOf(" "))) await page.keyboard.press(ch);
  // the space is the next key: its cell is marked, and it still holds a space, as wide as every other cell
  const next = shown.locator("> span[style*='box-shadow']");
  await expect(next).toHaveCount(1);
  expect(await next.evaluate((el) => el.textContent)).toBe(" ");
});

test("Basics: a step's tab is ticked only when its five lines are typed through", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Index fingers on F and J" })).toBeVisible();
  const shown = page.locator("main p[aria-label]");
  const tab = page.getByRole("button", { name: "Index fingers on F and J" });
  const typeLine = async () => {
    const line = (await shown.getAttribute("aria-label")) ?? "";
    for (const ch of line) await page.keyboard.press(ch === " " ? "Space" : ch);
    await expect(shown).not.toHaveAttribute("aria-label", line); // past the tick: the next line is up
  };
  await typeLine(); // one line of five, then on to the next step by hand
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("heading", { name: "Rest your fingers on the home row" })).toBeVisible();
  await expect(tab).not.toHaveAccessibleName(/5 of 5 lines$/);
  await page.keyboard.press("ArrowLeft");
  for (let n = 0; n < 5; n++) await typeLine();
  await expect(page.getByRole("heading", { name: "Rest your fingers on the home row" })).toBeVisible();
  await expect(tab).toHaveAccessibleName(/5 of 5 lines$/);
});

test("Basics: the finger in use has a rim of its own, the others share the hand's edge", async ({ page }) => {
  await page.goto("/");
  const hand = page.locator("main svg[viewBox='0 -12 100 96']");
  await expect(hand).toBeVisible();
  const strokes = await hand.locator("path").evaluateAll((paths) => paths.map((p) => p.getAttribute("stroke")));
  // six shapes: four fingers, the thumb, the palm; one of them, the finger on F, is set off from the rest
  expect(strokes).toHaveLength(6);
  expect(new Set(strokes).size).toBe(2);
});

test("Basics: the hand stays on the board during the tick after a line", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Index fingers on F and J" })).toBeVisible();
  const hand = page.locator("main svg[viewBox='0 -12 100 96']");
  await expect(hand).toBeVisible();
  for (const ch of "fj") await page.keyboard.press(ch);
  // the tick lasts 300 ms: the hand is looked at in the very frame the tick is seen in, so a slow machine cannot look late
  const seen = await page.waitForFunction(() => {
    if (!document.querySelector("[data-tick]")?.classList.contains("opacity-100")) return null;
    const box = document.querySelector("main svg[viewBox='0 -12 100 96']")?.getBoundingClientRect();
    return { hand: Boolean(box?.width && box.height) };
  });
  expect((await seen.jsonValue())?.hand).toBe(true);
});

test("Basics: the hand is gone before the keyboard's lower edge", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("main svg[viewBox='0 -12 100 96']")).toBeVisible();
  // the layer the hand is drawn in is a little taller than the keyboard's case: where the hand has
  // fully faded has to lie above the case's edge, or a cut palm shows under the keyboard
  const { under, faded } = await page.locator("[data-hand-layer]").evaluate((layer) => {
    const box = layer.getBoundingClientRect();
    const board = document.querySelector("section[aria-label='Keyboard']")?.getBoundingClientRect();
    const end = /calc\(100% - (\d+)px\)\)$/.exec(getComputedStyle(layer).maskImage)?.[1];
    const zoom = layer instanceof HTMLElement && layer.offsetHeight ? box.height / layer.offsetHeight : 1;
    return { under: box.bottom - (board?.bottom ?? box.bottom), faded: Number(end ?? 0) * zoom };
  });
  expect(faded).toBeGreaterThan(under);
});

test("Basics: the mark under the next letter stands clear of the letter, its tail too", async ({ page }) => {
  await page.goto("/");
  const shown = page.locator("main p[aria-label]");
  await expect(shown).toHaveAttribute("aria-label", "fj");
  await page.keyboard.press("f"); // the next letter is j: its tail goes under the line
  const next = shown.locator("> span[style*='box-shadow']");
  await expect(next).toHaveText("j");
  const { ink, mark } = await next.evaluate((span) => {
    const style = getComputedStyle(span);
    const pen = document.createElement("canvas").getContext("2d");
    if (!pen) return { ink: 0, mark: -1 };
    pen.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    const m = pen.measureText("j");
    const size = Number.parseFloat(style.fontSize);
    // the line is as tall as its letters: the font's own box is centred in it
    const baseline = (size - (m.fontBoundingBoxAscent + m.fontBoundingBoxDescent)) / 2 + m.fontBoundingBoxAscent;
    // the mark is a shadow moved down by its y offset, as thick as that offset or as its last shadow's step
    const offsets = [...style.boxShadow.matchAll(/(-?[\d.]+)px (-?[\d.]+)px (-?[\d.]+)px (-?[\d.]+)px/g)].map((s) =>
      Number(s[2]),
    );
    const inset = style.boxShadow.includes("inset");
    return {
      ink: baseline + m.actualBoundingBoxDescent,
      mark: inset ? size - Math.max(...offsets.map(Math.abs)) : size + Math.min(...offsets),
    };
  });
  expect(mark, "where the mark starts, under where the tail of j ends").toBeGreaterThanOrEqual(ink);
});

test("Basics: the hand covers no more than the keys beside its finger, and its palm is whole on the space bar", async ({
  page,
}) => {
  await page.goto("/");
  const hand = page.locator("main svg[viewBox='0 -12 100 96']");
  await expect(hand).toBeVisible();
  const measure = () =>
    page.locator("[data-hand-layer]").evaluate((layer) => {
      const at = (key: string) => document.querySelector(`[data-key="${key}"]`)?.getBoundingClientRect();
      const palm = [...layer.querySelectorAll("path")].at(-1)?.getBoundingClientRect();
      const box = layer.getBoundingClientRect();
      const start = /#000 calc\(100% - (\d+)px\)/.exec(getComputedStyle(layer).maskImage)?.[1];
      const zoom = layer instanceof HTMLElement && layer.offsetHeight ? box.height / layer.offsetHeight : 1;
      return {
        keys:
          (layer.querySelector("svg")?.getBoundingClientRect().width ?? 0) /
          ((at("s")?.left ?? 0) - (at("a")?.left ?? 1)),
        // how far the palm's lower edge is above the line where the hand starts to fade
        clear: box.bottom - Number(start ?? 0) * zoom - (palm?.bottom ?? 0),
      };
    });
  expect((await measure()).keys, "the hand's width, in keys").toBeLessThan(3.5);
  for (let i = 0; i < 4; i++) await page.keyboard.press("ArrowRight"); // the step with words
  await expect(page.getByRole("heading", { name: "Your first words" })).toBeVisible();
  const line = (await page.locator("main p[aria-label]").getAttribute("aria-label")) ?? "";
  for (const ch of line.slice(0, line.indexOf(" "))) await page.keyboard.press(ch);
  await expect(hand.locator("path[fill='#e9e9ee']"), "the thumb is the finger in use").toHaveCount(1);
  expect((await measure()).clear, "the palm's room above the fade, on the space bar").toBeGreaterThanOrEqual(0);
});

test("Basics: a step's segment of the road fills a fifth with each line", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Index fingers on F and J" })).toBeVisible();
  const shown = page.locator("main p[aria-label]");
  const segment = page.getByRole("button", { name: "Index fingers on F and J" });
  await expect(segment).toHaveAccessibleName("Index fingers on F and J: 0 of 5 lines");
  for (const ch of "fj") await page.keyboard.press(ch);
  await expect(shown).not.toHaveAttribute("aria-label", "fj"); // the next line is up
  await expect(segment).toHaveAccessibleName("Index fingers on F and J: 1 of 5 lines");
});

test("a round's result fits a phone's width, in Russian", async ({ page }) => {
  test.slow(); // a whole round at a human pace, beside the other tests
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    for (const [k, v] of Object.entries({ lang: "ru", screen: "reinforce", checkedIn: true }))
      localStorage.setItem(`tt.${k}`, JSON.stringify(v));
  });
  await page.goto("/");
  await expect(page.getByRole("region", { name: named("name.text") })).toHaveAttribute("aria-busy", "false");
  await typeRound(page);
  await expect(page.locator("[data-last-round]")).toBeVisible();
  await page.keyboard.press("Enter");
  const result = page.getByRole("region", { name: named("name.result") });
  await expect(result).toBeVisible();
  const out = await result.evaluate((section) => {
    const frame = section.getBoundingClientRect();
    return [...section.querySelectorAll("b, span")]
      .filter((e) => {
        const r = e.getBoundingClientRect();
        return (
          r.width > 0 &&
          (r.left < frame.left - 1 || r.right > frame.right + 1 || r.top < frame.top - 1 || r.bottom > frame.bottom + 1)
        );
      })
      .map((e) => e.textContent?.trim().slice(0, 20) || String(e.getAttribute("class")).slice(0, 60));
  });
  expect(out, "nothing of the result sticks out of it").toEqual([]);
});

test("a Learn round is typed and saved, and its result is a line under the next round, with the letters mistyped", async ({
  page,
}) => {
  test.slow(); // a whole round at a human pace, beside the other tests
  await toLearn(page);
  await expect(page.getByLabel("Keyboard")).toBeVisible();
  await typeRound(page, 3);
  // the next round stands at once, with the keyboard; the round typed is one line under it
  const last = page.locator("[data-last-round]");
  await expect(last).toBeVisible();
  await expect(last.getByText(/^\d+%$/)).toBeVisible();
  await expect(last.locator("[data-missed] b")).toHaveText(/^\S( \S)*$/);
  await expect(page.getByLabel("Keyboard")).toBeVisible();
  await expect.poll(() => counter(page)).toBe("0 / 30");
  const stats = await page.request.get("/api/learn/stats").then((r) => r.json());
  expect(stats.history.count).toBe(1);
  // Learn has no more to say of a round: Enter opens nothing
  await page.keyboard.press("Enter");
  await expect(page.getByRole("region", { name: "Result" })).toHaveCount(0);
  // the next round's first letter puts the line away
  await page.keyboard.press((await untyped(page))[0] ?? "a");
  await expect(last).toHaveCount(0);
  await expect(page.locator("[data-text] > span[data-m='1']")).toHaveCount(1);
});

test("a round whose save the connection drops is saved when the browser is online again", async ({ page, context }) => {
  test.slow(); // a whole round at a human pace, beside the other tests
  await toLearn(page);
  // online up to the last two words, then the connection drops for the end of the round
  for (let pass = 0; pass < 40 && !(await counter(page)).startsWith("28 /"); pass++) {
    for (const c of await untyped(page)) {
      await page.keyboard.press(c === " " ? "Space" : c, { delay: 0 });
      await page.waitForTimeout(DELAY);
      if ((await counter(page)).startsWith("28 /")) break;
    }
  }
  await context.setOffline(true);
  await typeRound(page);
  await expect(page.getByText("The network wandered off — this round isn't saved.")).toBeVisible();
  await context.setOffline(false);
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();
  const stats = await page.request.get("/api/learn/stats").then((r) => r.json());
  expect(stats.history.count).toBe(1);
});

test("Reinforce: Enter opens the round's result in the round's place, and the next round's first letter goes on", async ({
  page,
}) => {
  test.slow(); // a whole round at a human pace, beside the other tests
  await page.goto("/");
  await page.getByRole("button", { name: "Reinforce" }).click();
  await expect(page.getByRole("region", { name: "Text to type" })).toHaveAttribute("aria-busy", "false");
  const text = page.locator("[data-text-block]");
  await typeRound(page);
  // first a line under the next round, which says how to see the rest
  const result = page.getByRole("region", { name: "Result" });
  await expect(page.locator("[data-last-round] kbd")).toHaveText("enter");
  await expect(result).toHaveCount(0);
  await expect.poll(() => counter(page)).toBe("0 / 30");
  const place = await text.boundingBox();
  await page.keyboard.press("Enter");
  // a screen of its own: the round is not seen under it, and keeps its place for the next round
  await expect(result.getByRole("img", { name: "goal reached" })).toBeVisible(); // marked at the goal's ring
  await expect(result.locator("svg path")).toHaveCount(2); // the round as a line, and the field under it
  await expect(text).toBeHidden();
  expect(await text.boundingBox()).toEqual(place);
  await page.keyboard.press((await untyped(page))[0] ?? "a");
  await expect(result).toBeHidden();
  await expect(page.locator("[data-text] > span[data-m='1']")).toHaveCount(1);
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

test("Settings dims the page and closes with a tap outside it, as a phone needs", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Settings" });
  await expect(dialog).toBeVisible();
  const dim = await dialog.evaluate((d) => getComputedStyle(d, "::backdrop").backgroundColor);
  expect(dim).toBe("rgba(0, 0, 0, 0.6)");
  await page.mouse.click(10, 10);
  await expect(dialog).toBeHidden();
});

test("Learn: a click on an open letter makes the rounds lean on it, and a click on it again gives the choice back", async ({
  page,
}) => {
  await toLearn(page);
  const letters = page.locator("[data-mode-line]");
  const ring = page.getByRole("region", { name: "Text to type" }).getByRole("spinbutton");
  const round = (focus: string) =>
    page.waitForResponse((r) => {
      const body = r.url().endsWith("/api/learn/portion") ? r.request().postDataJSON() : null;
      return body?.start === true && body.focus === focus;
    });
  const picked = round("a");
  await letters.getByRole("button", { name: "a", exact: true }).click();
  expect((await (await picked).json()).portions[0].focus).toBe("a");
  await expect(letters.getByRole("button", { name: "a", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(ring).toContainText("a");
  // the pick is kept: the next visit leans on the same letter
  const again = round("a");
  await page.reload();
  await again;
  await expect(letters.getByRole("button", { name: "a", exact: true })).toHaveAttribute("aria-pressed", "true");
  const back = round("");
  await letters.getByRole("button", { name: "a", exact: true }).click();
  await back;
  await expect(letters.getByRole("button", { name: "a", exact: true })).toHaveAttribute("aria-pressed", "false");
  // a letter that is not open yet is no switch
  await expect(letters.getByRole("button", { name: "q", exact: true })).toHaveCount(0);
});

test("Learn's line reads as a sentence, and its own line picks where a letter opens", async ({ page }) => {
  await toLearn(page);
  const text = page.getByRole("region", { name: "Text to type" });
  // the letter in focus stays there until it is at the mark picked on Learn's line (90 by default): one number, the same in both places
  await expect(text.getByText("of 90% minimum")).toBeVisible();
  await spinTo(page, "New letter unlocks at", "95%");
  await expect(text.getByText("of 95% minimum")).toBeVisible();
});

/** otherLayout sends keys as a Russian layout does: the letters on the keys asked for are Cyrillic. */
test("Basics ends with the letters Learn starts with, however many are open by now", async ({ page }) => {
  await page.goto("/");
  const demo = execFileSync("go", ["-C", "..", "run", "./tools/demo"], { encoding: "utf8" });
  expect((await page.request.post("/api/import", { data: demo })).ok()).toBe(true);
  await page.reload();
  for (let i = 0; i < 5; i++) await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("heading", { name: "Basics in the bag" })).toBeVisible();
  await expect(page.getByText("Learn begins with these 6 letters", { exact: false })).toBeVisible();
  // the row and the way on stand inside the screen's frame
  const frame = await page.locator("[data-frame]").boundingBox();
  const again = await page.getByRole("button", { name: "Repeat Basics" }).boundingBox();
  expect(frame && again && again.x + again.width <= frame.x + frame.width + 1).toBe(true);
});

test("the tint under the modes stands under the one just opened, by click and by key", async ({ page }) => {
  await page.goto("/");
  const nav = page.locator("header nav");
  // the tint's box against the open mode's, once its slide is over
  const apart = () =>
    nav.evaluate((el) => {
      const tint = el.querySelector("span")?.getBoundingClientRect();
      const open = el.querySelector("[aria-current]")?.getBoundingClientRect();
      return tint && open ? Math.abs(tint.x - open.x) + Math.abs(tint.width - open.width) : Number.NaN;
    });
  await expect.poll(apart).toBeLessThan(2);
  for (const name of ["Learn", "Reinforce", "Basics"]) {
    await nav.getByRole("button", { name }).click();
    await expect(nav.getByRole("button", { name })).toHaveAttribute("aria-current", "page");
    await expect.poll(apart).toBeLessThan(2);
  }
  await page.keyboard.press("Alt+3");
  await expect(nav.getByRole("button", { name: "Reinforce" })).toHaveAttribute("aria-current", "page");
  await expect.poll(apart).toBeLessThan(2);
});

async function otherLayout(page: Page, n: number) {
  for (let i = 0; i < n; i++) {
    await page.evaluate(() => {
      const key = { key: "ы", code: "KeyS", bubbles: true, cancelable: true };
      document.body.dispatchEvent(new KeyboardEvent("keydown", key));
      document.body.dispatchEvent(new KeyboardEvent("keyup", key));
    });
  }
}

test("another keyboard layout is named once, in Basics and in a mode, however many keys come", async ({ page }) => {
  const warning = page.getByText("Wrong keyboard layout. Switch to English (US).");
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Index fingers on F and J" })).toBeVisible();
  await otherLayout(page, 3);
  await expect(warning).toHaveCount(1);
  await toLearn(page);
  await otherLayout(page, 3);
  await expect(warning).toHaveCount(1);
});

test("the text stands in one place with the keyboard, and in the middle of its room without it", async ({ page }) => {
  await toLearn(page);
  const top = () => page.locator("[data-text]").evaluate((el) => Math.round(el.getBoundingClientRect().top));
  // where it rests: a screen comes in sliding up its last pixels, and the text slides when the keyboard goes
  const still = () =>
    page.evaluate(
      () =>
        document
          .getAnimations()
          .filter((a) => a.playState === "running" && a.effect?.getComputedTiming().iterations !== Infinity).length,
    );
  await expect.poll(still).toBe(0);
  const learn = await top();
  // Reinforce hides the keyboard by default: the mode's line and the text, one block, stand in the middle of the room
  await page.keyboard.press("Alt+3");
  await expect(page.getByRole("button", { name: "Sprint" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Text to type" })).toHaveAttribute("aria-busy", "false");
  await expect.poll(still).toBe(0);
  const block = () =>
    page.locator("[data-text-block]").evaluate((el) => {
      // its room is the box it is laid out in: a wrapper with no box of its own (display: contents) is not it
      let holder = el.parentElement;
      while (holder && holder.getBoundingClientRect().height === 0) holder = holder.parentElement;
      const [box, room] = [el.getBoundingClientRect(), holder?.getBoundingClientRect()];
      const line = el.querySelector("[data-mode-line]")?.getBoundingClientRect();
      const text = el.querySelector("[data-text]")?.getBoundingClientRect();
      return {
        off: Math.round((box.top + box.bottom) / 2 - ((room?.top ?? 0) + (room?.bottom ?? 0)) / 2),
        gap: Math.round((text?.top ?? 0) - (line?.bottom ?? 0)),
      };
    });
  const centred = await block();
  expect(Math.abs(centred.off), "how far the block's middle is from the room's middle").toBeLessThanOrEqual(2);
  expect(centred.gap, "the mode's line stands on the text").toBeLessThanOrEqual(32);
  // with its keyboard shown, Reinforce's text stands where Learn's does
  await page.keyboard.press("Alt+k");
  await expect(page.getByRole("region", { name: "Keyboard" })).toBeVisible();
  await expect.poll(still).toBe(0);
  await expect.poll(top).toBe(learn);
  expect((await block()).gap, "and the line still stands on the text").toBe(centred.gap);
});

test("each typed word brings one more word of its length into view", async ({ page }) => {
  // the words ahead are counted by their width: with words of one length, one typed is one more shown
  await page.route("**/api/learn/portion", async (route) => {
    const response = await route.fetch();
    const body: Portions = await response.json();
    for (const p of body.portions) p.words = p.words.map(() => "fjfj");
    await route.fulfill({ response, json: body });
  });
  await toLearn(page);
  const words = async () =>
    (await page.locator("[data-text] > span[data-m]:not(.invisible)").allTextContents()).join("").trim().split(/\s+/)
      .length;
  const before = await words();
  const first = (await untyped(page)).join("").split(" ")[0] ?? "";
  for (const ch of `${first} `) await page.keyboard.press(ch === " " ? "Space" : ch);
  await expect.poll(words).toBe(before + 1);
});

test("a new letter's card holds its words on a phone, in Polish: none spill out of their place", async ({ page }) => {
  test.slow(); // a whole round at a human pace, beside the other tests
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    for (const [k, v] of Object.entries({ lang: "pl", screen: "learn", checkedIn: true }))
      localStorage.setItem(`tt.${k}`, JSON.stringify(v));
  });
  await page.route("**/api/learn/results", async (route) => {
    const response = await route.fetch();
    const body: LearnResult = await response.json();
    body.newLetter = "k";
    await route.fulfill({ response, json: body });
  });
  await page.goto("/");
  await expect(page.getByRole("region", { name: named("name.text") })).toHaveAttribute("aria-busy", "false");
  await typeRound(page);
  const card = page.getByRole("status");
  await expect(card).toBeVisible();
  // no block of the card is too small for its words: they would spill over what stands under it
  const over = await card.evaluate((el) =>
    [...el.querySelectorAll("div")]
      .filter(
        (e) => e.scrollHeight > e.clientHeight + 1 && e.clientHeight > 0 && getComputedStyle(e).display !== "inline",
      )
      .map((e) => `${e.className.slice(0, 30)}: ${e.scrollHeight} in ${e.clientHeight}`),
  );
  expect(over).toEqual([]);
});

test("the keyboard stands at the same height on a new letter's card and at Learn's end", async ({ page }) => {
  test.slow(); // a whole round at a human pace, beside the other tests
  // the round opens the last letter: its card comes, then Learn's end
  await page.route("**/api/learn/results", async (route) => {
    const response = await route.fetch();
    const body: LearnResult = await response.json();
    body.newLetter = "k";
    await route.fulfill({ response, json: body });
  });
  await toLearn(page);
  const top = () =>
    page.getByRole("region", { name: "Keyboard" }).evaluate((el) => Math.round(el.getBoundingClientRect().top));
  // the screen comes in moving up: measured once it has landed
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .map((a) => (a.effect?.getComputedTiming().iterations === Infinity ? null : a.finished.catch(() => null))),
    ),
  );
  const typing = await top();
  await page.route("**/api/learn/stats", async (route) => {
    const response = await route.fetch();
    const body: LearnStats = await response.json();
    for (const l of body.letters) l.open = true;
    body.unlocked = body.letters.length;
    await route.fulfill({ response, json: body });
  });
  await typeRound(page);
  await expect(page.getByRole("status")).toBeVisible();
  await expect.poll(top, { message: "a new letter's card" }).toBe(typing);
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: "Every letter is yours!" })).toBeVisible();
  await expect.poll(top, { message: "Learn's end" }).toBe(typing);
});

test("Tab starts the round again", async ({ page }) => {
  await toLearn(page);
  const before = (await untyped(page)).join("");
  await page.keyboard.press(before[0] ?? "a");
  await page.keyboard.press("Tab");
  await expect(page.locator("[data-text] > span[data-m='1']")).toHaveCount(0);
});

test("the footer names the keys of the page, as hints, not buttons", async ({ page }) => {
  await toLearn(page);
  const footer = page.getByRole("contentinfo");
  for (const name of ["New round", "Settings", "Stats", "Keyboard", "Modes"])
    await expect(footer.getByText(name)).toBeVisible();
  // the hints are not buttons; the page's own buttons (language, theme) stand apart, in the corner
  await expect(footer.locator("[data-guide='keys']").getByRole("button")).toHaveCount(0);
});

test("the keyboard and the hand are drawn sharp in a big window, where the screen is scaled up", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.addInitScript(() => {
    for (const [k, v] of Object.entries({ screen: "learn", checkedIn: true }))
      localStorage.setItem(`tt.${k}`, JSON.stringify(v));
  });
  await page.goto("/");
  await expect(page.getByRole("region", { name: "Text to type" })).toHaveAttribute("aria-busy", "false");
  const still = () =>
    page.evaluate(
      () =>
        document
          .getAnimations()
          .filter((a) => a.playState === "running" && a.effect?.getComputedTiming().iterations !== Infinity).length,
    );
  await expect.poll(still).toBe(0);
  const parts = {
    key: page.locator("section[aria-label='Keyboard'] [data-key='p']"),
    hand: page.locator("main svg[viewBox='0 -12 100 96']"),
  };
  const drawn = { key: await parts.key.screenshot(), hand: await parts.hand.screenshot() };
  // A part the browser keeps as a picture of its own (will-change) is scaled as a picture when the screen grows
  // to the window, and blurs. Drawn anew, without that, it must look the same.
  await page.evaluate(async () => {
    for (const el of document.querySelectorAll<HTMLElement>("main *")) el.style.willChange = "auto";
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
  });
  expect((await parts.key.screenshot()).equals(drawn.key), "a key").toBe(true);
  expect((await parts.hand.screenshot()).equals(drawn.hand), "the hand").toBe(true);
});

test("in Russian a screen reader hears the page's parts named in Russian", async ({ page }) => {
  await page.addInitScript(() => {
    for (const [k, v] of Object.entries({ lang: "ru", screen: "learn", checkedIn: true }))
      localStorage.setItem(`tt.${k}`, JSON.stringify(v));
  });
  await page.goto("/");
  await expect(page.locator("[data-text] > span[data-m]").first()).toBeVisible();
  // names that are still English words; the site's own name and GitHub's are the same in every language
  const english = () =>
    page.evaluate(() =>
      [...document.querySelectorAll("[aria-label]")]
        .map((el) => el.getAttribute("aria-label") ?? "")
        .filter((name) => /[a-z]{3,}/i.test(name.replace(/typeTrain|GitHub/g, ""))),
    );
  expect(await english(), "the typing screen").toEqual([]);
  await page.keyboard.press("Backquote");
  await expect(page.locator("[data-guide='keys']")).toContainText("esc");
  expect(await english(), "the stats").toEqual([]);
  await page.keyboard.press("Escape");
  await page.keyboard.press("Alt+1");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  expect(await english(), "Basics").toEqual([]);
});

test("the footer names only the keys that work: fewer at Learn's first question, none on a card", async ({ page }) => {
  test.slow(); // a whole round at a human pace, beside the other tests
  await page.route("**/api/learn/results", async (route) => {
    const response = await route.fetch();
    const body: LearnResult = await response.json();
    body.newLetter = "k";
    await route.fulfill({ response, json: body });
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Learn", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Can you touch type already?" })).toBeVisible();
  const hints = page.getByRole("contentinfo").locator("[data-guide='keys'] kbd");
  // no round to start anew and no keyboard to hide yet
  await expect(hints).toHaveText(["~", "esc", "alt+1–3"]);
  await page.keyboard.press("1");
  await expect(page.getByRole("region", { name: "Text to type" })).toHaveAttribute("aria-busy", "false");
  await expect(hints).toHaveText(["tab", "alt+k", "~", "esc", "alt+1–3"]);
  await typeRound(page);
  // a card takes every key and names its own
  await expect(page.getByRole("status")).toBeVisible();
  await expect(hints).toHaveCount(0);
});

test("while you type the page steps back, but today's clock stays in sight", async ({ page }) => {
  await toLearn(page);
  // what the eye gets of an element: its own opacity times all its parents'
  const seen = (text: string) =>
    page
      .getByRole("contentinfo")
      .getByText(text)
      .first()
      .evaluate((el) => {
        let o = 1;
        for (let at: Element | null = el; at; at = at.parentElement) o *= Number(getComputedStyle(at).opacity);
        return o;
      });
  await page.mouse.move(1, 1); // out of the way: the mouse brings the page back
  for (const c of (await untyped(page)).slice(0, 5)) {
    await page.keyboard.press(c === " " ? "Space" : c);
    await page.waitForTimeout(DELAY);
  }
  // read together, so the clock is checked while the rest of the footer is gone
  const footer = async () => ({ hints: await seen("New round"), clockReadable: (await seen("/ 15:00")) >= 0.5 });
  await expect.poll(footer).toEqual({ hints: 0, clockReadable: true });
});

test("the text shows two lines and the caret one line tall", async ({ page }) => {
  await toLearn(page);
  const { lines, caret, line } = await page.evaluate(() => {
    const text = document.querySelector("[data-text]")?.parentElement as HTMLElement;
    const letter = document.querySelector("[data-text] > span[data-m]") as HTMLElement;
    const lineH = parseFloat(getComputedStyle(letter).lineHeight);
    const caretEl = document.querySelector("[data-text] > span[aria-hidden]") as HTMLElement;
    return { lines: text.clientHeight / lineH, caret: caretEl.offsetHeight, line: lineH };
  });
  expect(Math.round(lines)).toBe(2);
  expect(caret).toBeLessThanOrEqual(line);
});

test("the caret holds still while you type and blinks once you stop", async ({ page }) => {
  await toLearn(page);
  // The page itself notes how lit the caret is: in the frame after each key, and at its dimmest since the last
  // one. Asked from here, the answer comes as late as the machine is busy: a caret that has rightly begun to blink
  // by then reads as one that dimmed, and the short moment it is dim is missed.
  await page.evaluate(() => {
    const note = document.documentElement.dataset;
    const opacity = () => {
      const el = document.querySelector("[data-text] .caret");
      return el ? Number(getComputedStyle(el).opacity) : 1;
    };
    const lit: number[] = [];
    let low = 1;
    addEventListener("keydown", () =>
      requestAnimationFrame(() => {
        lit.push(opacity());
        note.caretLit = lit.join(" ");
        low = 1;
      }),
    );
    const watch = () => {
      low = Math.min(low, opacity());
      note.caretLow = String(low);
      requestAnimationFrame(watch);
    };
    watch();
  });
  const afterKeys = async () =>
    ((await page.evaluate(() => document.documentElement.dataset.caretLit)) ?? "").split(" ").map(Number);
  const keys = await untyped(page);
  const press = (c = "") => page.keyboard.press(c === " " ? "Space" : c);

  // every key lights it again, however fast they come
  for (const c of keys.slice(0, 9)) await press(c);
  await expect.poll(async () => (await afterKeys()).length).toBe(9);
  expect(Math.min(...(await afterKeys()))).toBeGreaterThan(0.95);
  // left alone, it blinks: it fades almost out
  await expect.poll(() => page.evaluate(() => Number(document.documentElement.dataset.caretLow))).toBeLessThan(0.3);
  // and a key pressed while it is dim lights it at once
  await press(keys[9]);
  await expect.poll(async () => (await afterKeys()).length).toBe(10);
  expect((await afterKeys()).at(-1)).toBeGreaterThan(0.95);
});

test("Reinforce: a word level is picked, and a difficulty ends the round at its mistake limit", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Reinforce" }).click();
  // each choice starts a new round (a picker may step through others on its way): go on only once the last one
  // started is on the page
  let latest = "";
  page.on("response", (r) => {
    if (!r.url().endsWith("/api/reinforce/portion") || r.request().postDataJSON()?.start !== true) return;
    r.json().then(
      (body: Portions) => {
        latest = body.portions[0]?.words.join(" ") ?? "";
      },
      () => {},
    );
  });
  const onPage = async () => {
    await expect(page.getByRole("region", { name: "Text to type" })).toHaveAttribute("aria-busy", "false");
    await expect.poll(async () => latest !== "" && (await untyped(page)).join("").startsWith(latest)).toBe(true);
  };
  const miss = async () => {
    const c = (await untyped(page))[0] ?? "";
    await page.keyboard.press(c === "x" ? "q" : "x");
    await page.waitForTimeout(DELAY);
  };
  const difficulty = page.getByRole("spinbutton", { name: "Difficulty" });
  const result = page.getByRole("region", { name: "Result" });

  // the difficulty is a choice of its own, beside the kind of round: each names its rule on itself
  await expect(difficulty).toHaveAttribute("aria-valuetext", "Normal");
  await expect(page.getByRole("button", { name: "No mistakes" })).toHaveCount(0);
  await spinTo(page, "Words", "500");
  await spinTo(page, "Difficulty", "Expert");
  await onPage();
  // what the difficulty means is said by the page's own tooltip, when the pointer rests on it
  await difficulty.hover();
  await expect(page.getByRole("tooltip")).toHaveText(/Mistake limit: 3/);
  await page.mouse.move(0, 0);
  // under the limit the round goes on
  await miss();
  await miss();
  await expect(result).toHaveCount(0);
  // Master: the first mistake ends the round, says so, and saves it as a round its difficulty ended
  await spinTo(page, "Difficulty", "Master");
  await onPage();
  await miss();
  await expect(page.locator("[data-last-round]").getByText("Oops, mistake limit. One more go?")).toBeVisible();
  await expect
    .poll(async () => (await page.request.get("/api/reinforce/stats").then((r) => r.json())).history.rounds[0])
    .toMatchObject({ difficulty: "master", struck: true, level: 2 });
});

test("Reinforce: today's clock counts a finished round once, while its result shows", async ({ page }) => {
  test.slow(); // a whole round at a human pace, beside the other tests
  await page.goto("/");
  await page.getByRole("button", { name: "Reinforce" }).click();
  await expect(page.getByRole("region", { name: "Text to type" })).toHaveAttribute("aria-busy", "false");
  await typeRound(page);
  await expect(page.locator("[data-last-round]")).toBeVisible();
  const clock = page.locator("footer").getByText(/^\d+:\d\d$/);
  await page.waitForTimeout(1500); // a clock still running would move on
  const shown = await clock.textContent();
  await page.reload(); // the clock from the saved rounds alone
  await expect(clock).toHaveText(shown ?? "");
});

test("today's clock keeps the time of a round started anew: it was typed all the same", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Reinforce" }).click();
  await expect(page.getByRole("region", { name: "Text to type" })).toHaveAttribute("aria-busy", "false");
  const clock = page.locator("footer").getByText(/^\d+:\d\d$/);
  for (const c of (await untyped(page)).slice(0, 12)) {
    await page.keyboard.press(c === " " ? "Space" : c);
    await page.waitForTimeout(250);
  }
  const seconds = async () => {
    const [m, s] = ((await clock.textContent()) ?? "").split(":").map(Number);
    return (m ?? 0) * 60 + (s ?? 0);
  };
  const typed = await seconds();
  expect(typed).toBeGreaterThanOrEqual(2);
  await page.keyboard.press("Tab");
  await expect(page.getByRole("region", { name: "Text to type" })).toHaveAttribute("aria-busy", "false");
  const kept = await seconds(); // the new round has not begun: the clock stands
  expect(kept).toBeGreaterThanOrEqual(typed);
  // and it is there the next time the page opens today
  await page.reload();
  await expect.poll(seconds).toBe(kept);
});

test("Reinforce: a sprint ends when its time is up", async ({ page }) => {
  test.slow(); // a whole round at a human pace, beside the other tests
  await page.goto("/");
  await page.getByRole("button", { name: "Reinforce" }).click();
  await page.getByRole("button", { name: "Sprint" }).click();
  await expect.poll(() => counter(page)).toMatch(/^15\b/);
  // typing stops short of the end: a key pressed as the result shows would put it away and start the next round
  while (Number.parseInt(await counter(page), 10) > 2) {
    await page.keyboard.press((await untyped(page))[0] ?? "a");
    await page.waitForTimeout(250);
  }
  await expect(page.locator("[data-last-round]")).toBeVisible();
});

test("Reinforce: a sprint's length is a choice, kept, and the round runs that long", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Reinforce" }).click();
  await page.getByRole("button", { name: "Sprint" }).click();
  await expect.poll(() => counter(page)).toMatch(/^15 s/);
  await spinTo(page, "Sprint length", "30 s");
  await expect(page.getByRole("region", { name: "Text to type" })).toHaveAttribute("aria-busy", "false");
  // the first letter starts the clock at the length picked, and the choice gives way to the countdown
  await page.keyboard.press((await untyped(page))[0] ?? "a");
  await expect(page.getByRole("spinbutton", { name: "Sprint length" })).toHaveCount(0);
  await expect.poll(() => counter(page)).toMatch(/^(30|29) s$/);
  await page.reload();
  await expect(page.getByRole("spinbutton", { name: "Sprint length" })).toHaveAttribute("aria-valuetext", "30 s");
});

test("Reinforce: a sprint's seconds are written in the page's language", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("tt.lang", JSON.stringify("ru")));
  await page.goto("/");
  await page.getByRole("button", { name: "Отработка" }).click();
  await page.getByRole("button", { name: "Спринт" }).click();
  await expect.poll(() => counter(page)).toBe("15 с");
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
  await page.addInitScript(() => {
    for (const [k, v] of Object.entries({ screen: "learn", checkedIn: true }))
      localStorage.setItem(`tt.${k}`, JSON.stringify(v));
  });
  await page.goto("/");
  await expect(page.getByRole("contentinfo")).toBeVisible();
  await page.waitForTimeout(400);
  // no empty frame of a round with its counter and no text
  await expect(page.locator("section[aria-busy]")).toBeHidden();
  answer();
  await expect(page.locator("[data-text] > span[data-m]").first()).toBeVisible();
  await expect(page.getByRole("region", { name: "Keyboard" })).toBeVisible();
});

test("a quiet pause: the clock stops soon after the last key, and any key goes on", async ({ page }) => {
  test.slow(); // it waits for the pause and for its second line
  await page.goto("/");
  await page.getByRole("button", { name: "Reinforce" }).click();
  await expect(page.getByRole("region", { name: "Text to type" })).toHaveAttribute("aria-busy", "false");
  for (let i = 0; i < 3; i++) await page.keyboard.press((await untyped(page))[0] ?? "a");
  const quiet = page.getByText("Paused. The timer waits for your next key.", { exact: true });
  await expect(quiet).toBeVisible({ timeout: 3000 });
  // today's clock in the footer counts the round's running time: it stands still with it
  const clock = page.locator("footer").getByText(/^\d+:\d\d$/);
  const shown = await clock.textContent();
  await page.waitForTimeout(3000);
  expect(await clock.textContent()).toBe(shown);
  await expect(page.getByText("Still there? Your round is safe — press any key.", { exact: true })).toBeVisible({
    timeout: 8000,
  });
  expect(await clock.textContent()).toBe(shown);
  await page.keyboard.press((await untyped(page))[0] ?? "a");
  await expect(page.getByText(/^Paused\./)).toHaveCount(0);
});

test("a sprint's clock runs through a still moment: it is a race against the time", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Reinforce" }).click();
  await page.getByRole("button", { name: "Sprint" }).click();
  await expect.poll(() => counter(page)).toMatch(/^15\b/);
  for (let i = 0; i < 3; i++) await page.keyboard.press((await untyped(page))[0] ?? "a");
  await page.waitForTimeout(3500);
  await expect(page.getByText(/^Paused\./)).toHaveCount(0);
  expect(Number.parseInt(await counter(page), 10)).toBeLessThanOrEqual(12);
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
  await expect(page.getByLabel("Keyboard", { exact: true })).toBeHidden();
  await page.keyboard.press("Alt+k");
  expect(await moving(), "nothing moves as the keyboard shows").toBe(0);
  await page.keyboard.press("Tab");
  expect(await moving(), "nothing moves as a new round comes").toBe(0);
});

test("a hover's transition uses the page's one easing", async ({ page }) => {
  await page.goto("/");
  const easing = await page
    .getByRole("button", { name: "Learn", exact: true })
    .evaluate((b) => getComputedStyle(b).transitionTimingFunction);
  expect(easing.split("),")[0]).toContain("cubic-bezier(0.22, 1, 0.36, 1");
});

test("the footer shows and hides the keyboard, and the wheel steps a picker", async ({ page }) => {
  await toLearn(page);
  await page.keyboard.press("Alt+k");
  await expect(page.getByLabel("Keyboard", { exact: true })).toBeHidden();
  await page.keyboard.press("Alt+k");
  await expect(page.getByLabel("Keyboard", { exact: true })).toBeVisible();
  const goal = page.getByRole("spinbutton", { name: "Daily goal" });
  await expect(goal).toHaveAttribute("aria-valuetext", "15 min");
  await goal.hover();
  await page.mouse.wheel(0, -100);
  await expect(goal).toHaveAttribute("aria-valuetext", "20 min");
});

test("the wheel steps every switch: the kind of round and Reinforce's goal", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Reinforce" }).click();
  const kinds = page.getByRole("group", { name: "Round" });
  await expect(kinds.getByRole("button", { pressed: true })).toHaveText("Standard");
  await kinds.hover();
  await page.mouse.wheel(0, -100);
  await expect(kinds.getByRole("button", { pressed: true })).not.toHaveText("Standard");
  // the goal is a picker, as every other number on the page
  const goal = page.getByRole("spinbutton", { name: "Speed goal" });
  await expect(goal).toHaveAttribute("aria-valuetext", "30 wpm");
  await goal.hover();
  await page.mouse.wheel(0, -100);
  await expect(goal).toHaveAttribute("aria-valuetext", "40 wpm");
});

test("the caret glides along its line or jumps, as picked in the settings, and the choice is kept", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Reinforce" }).click();
  const caret = page.locator("[data-text] .caret");
  const glide = () => caret.evaluate((el) => getComputedStyle(el).transitionDuration);
  await expect(caret).toBeVisible();
  expect(await glide()).not.toBe("0s");
  // only along the line: a new line comes with the text's own step, so the caret never flies in from the line above
  expect(await caret.evaluate((el) => getComputedStyle(el).transitionProperty)).toBe("translate");

  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Jumps" }).click();
  await expect(page.getByRole("button", { name: "Jumps" })).toHaveAttribute("aria-pressed", "true");
  expect(await glide()).toBe("0s");
  await page.reload();
  await expect(caret).toBeVisible();
  expect(await glide()).toBe("0s");
});

test("stats open on the key left of 1, whatever the layout, and Escape closes them", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Learn", exact: true }).click();
  await page.evaluate(() => window.dispatchEvent(new KeyboardEvent("keydown", { key: "ё", code: "Backquote" })));
  await expect(page.getByRole("region", { name: "Learn Stats" })).toBeVisible();
  await expect(page.getByText("Wrong layout")).toHaveCount(0); // the stats key, not a letter of another layout
  // the footer names what the keys do here: esc goes back, it does not open the settings
  const keys = page.getByRole("contentinfo").locator("[data-guide='keys']");
  await expect(keys).toContainText("Back");
  await expect(keys).not.toContainText("Settings");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("region", { name: "Learn Stats" })).toBeHidden();
});

test("settings: export, and restarting Learn, which Learn's stats count", async ({ page }) => {
  await toLearn(page);
  await typeRound(page);
  await page.keyboard.press("Escape");
  const dialog = page.getByRole("dialog", { name: "Settings" });
  await expect(dialog).toBeVisible();
  await expect(dialog).toBeFocused(); // not its first button, whose ring reads as chosen
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    dialog.getByRole("button", { name: "Export" }).click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/^typetrain-.*\.json$/);
  await dialog.getByRole("button", { name: "Restart Learn" }).click();
  await dialog.getByRole("button", { name: "Restart Learn" }).click();
  await expect(dialog).toBeHidden();
  const stats = await page.request.get("/api/learn/stats").then((r) => r.json());
  expect(stats.history.count).toBe(0);
  // the restart is counted, and Learn's stats say so
  await page.keyboard.press("Backquote");
  await expect(page.getByText("restarted 1 time", { exact: true })).toBeVisible();
});

test("settings: replacing the data (Restart Learn) starts a new round from it", async ({ page }) => {
  await page.goto("/");
  const demo = execFileSync("go", ["-C", "..", "run", "./tools/demo"], { encoding: "utf8" });
  expect((await page.request.post("/api/import", { data: demo })).ok()).toBe(true);
  await page.evaluate(() => localStorage.setItem("tt.checkedIn", "true"));
  await page.reload();
  await page.getByRole("button", { name: "Learn", exact: true }).click();
  const text = page.getByRole("region", { name: "Text to type" });
  await expect(text).toHaveAttribute("aria-busy", "false");
  await page.keyboard.press("Escape");
  const dialog = page.getByRole("dialog", { name: "Settings" });
  await dialog.getByRole("button", { name: "Restart Learn" }).click();
  await dialog.getByRole("button", { name: "Restart Learn" }).click();
  await expect(dialog).toBeHidden();
  const stats = await page.request.get("/api/learn/stats").then((r) => r.json());
  const open = new Set<string>(
    stats.letters.filter((l: { open: boolean }) => l.open).map((l: { char: string }) => l.char),
  );
  // the round in front of you uses only the letters open now, not the ones of before the restart
  await expect(text).toHaveAttribute("aria-busy", "false");
  await expect
    .poll(async () => [...(await untyped(page)).join("")].filter((c) => c.trim() && !open.has(c)).join(""))
    .toBe("");
});

test("settings: an import over rounds you have asks before it replaces them", async ({ page, browser }) => {
  // a backup with no rounds: what a new device exports
  const fresh = await browser.newContext();
  const empty = await (await fresh.request.get(`${test.info().project.use.baseURL}/api/export`)).text();
  await fresh.close();
  await page.goto("/");
  const demo = execFileSync("go", ["-C", "..", "run", "./tools/demo"], { encoding: "utf8" });
  expect((await page.request.post("/api/import", { data: demo })).ok()).toBe(true);
  const rounds = async () => (await page.request.get("/api/export").then((r) => r.json())).rounds.length;
  const mine = await rounds();
  await page.reload();
  await page.keyboard.press("Escape");
  const dialog = page.getByRole("dialog", { name: "Settings" });
  const file = { name: "backup.json", mimeType: "application/json", buffer: Buffer.from(empty) };
  await dialog.locator("input[type=file]").setInputFiles(file);
  await expect(dialog.getByText(`${mine} rounds`, { exact: false })).toBeVisible();
  await dialog.getByRole("button", { name: "Cancel" }).click();
  expect(await rounds()).toBe(mine);
  await dialog.locator("input[type=file]").setInputFiles(file);
  await dialog.getByRole("button", { name: "Import" }).last().click();
  await expect.poll(rounds).toBe(0);
  // Freetype rounds are kept rounds too, even with nothing else
  const keys = [..."the"].map((char) => ({ char, errors: 0, ms: 200 }));
  const freetype = { mode: "freetype-200", length: "time-30", wpm: 60, accuracy: 99, chars: 3, consistency: 85 };
  const old = { ...JSON.parse(empty), rounds: [{ ...freetype, finishedAt: "2026-01-02T03:04:05Z", keys }] };
  expect((await page.request.post("/api/import", { data: old })).ok()).toBe(true);
  await page.reload();
  await page.keyboard.press("Escape");
  await dialog.locator("input[type=file]").setInputFiles(file);
  await expect(dialog.getByText("1 round", { exact: false })).toBeVisible();
  await dialog.getByRole("button", { name: "Cancel" }).click();
  expect(await rounds()).toBe(1);
});

test("a session that ends mid-round: the round is kept for a new guest, and the page says so", async ({
  page,
  context,
}) => {
  test.slow(); // a whole round at a human pace, beside the other tests
  await page.goto("/");
  const demo = execFileSync("go", ["-C", "..", "run", "./tools/demo"], { encoding: "utf8" });
  expect((await page.request.post("/api/import", { data: demo })).ok()).toBe(true);
  await page.evaluate(() => localStorage.setItem("tt.checkedIn", "true"));
  await page.reload();
  await page.getByRole("button", { name: "Reinforce" }).click();
  await expect(page.getByRole("region", { name: "Text to type" })).toHaveAttribute("aria-busy", "false");
  await page.keyboard.press((await untyped(page))[0] ?? "a");
  await context.clearCookies(); // the guest cookie expires, or is cleared, mid-round
  // the next call to the server finds no cookie: the page says so at once, and the round goes on
  const said = page.getByText("New session started", { exact: false });
  for (let i = 0; i < 300 && !(await said.count()); i++) await page.keyboard.press((await untyped(page))[0] ?? "a");
  await expect(said).toBeVisible();
  await typeRound(page);
  await expect(page.locator("[data-last-round]")).toBeVisible();
  // the whole page is the new guest's: Learn has no rounds, not the old guest's
  await page.keyboard.press("Alt+2");
  await page.keyboard.press("Backquote");
  await expect(page.getByText("Nothing here yet. Finish a round and the numbers show up.")).toBeVisible();
});

test("a slow connection: a round's end says it is saving until its result comes", async ({ page }) => {
  test.slow(); // a whole round at a human pace, beside the other tests
  await page.route("**/api/reinforce/results", async (route) => {
    await new Promise((r) => setTimeout(r, 2000)); // the answer two seconds away
    await route.continue();
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Reinforce" }).click();
  await expect(page.getByRole("region", { name: "Text to type" })).toHaveAttribute("aria-busy", "false");
  const saving = page.getByText("Saving round…");
  let n = 0;
  while (!(await saving.count()) && n++ < 400) {
    const next = (await untyped(page))[0];
    if (next) await page.keyboard.press(next === " " ? "Space" : next, { delay: 0 });
    await page.waitForTimeout(DELAY);
  }
  await expect(saving).toBeVisible();
  await expect(page.locator("[data-last-round]")).toBeVisible();
  await expect(saving).toBeHidden();
});

test("the stats and Settings open from the header, on a phone too", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "Settings" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "Stats", exact: true })).toBeHidden(); // Basics has no stats
  await page.getByRole("button", { name: "Reinforce" }).click();
  await page.getByRole("button", { name: "Stats", exact: true }).click();
  await expect(page.getByRole("region", { name: "Reinforce Stats" })).toBeVisible();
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
  ]) {
    await page.keyboard.press(key);
    await open(name);
  }
  await expect(page.getByRole("navigation", { name: "Modes" }).getByRole("button")).toHaveCount(3);
  await expect(page.getByRole("button", { name: "Learn", exact: true })).toHaveAttribute("aria-keyshortcuts", "Alt+2");
});

test("a browser left on Freetype opens Reinforce, and its unsaved round is still saved", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  const keys = [..."the "].map((char) => ({ char, errors: 0, ms: 200 }));
  const round = { id: "ft-left", samples: [], keys, chars: 4, wpm: 60, accuracy: 100, perSecond: [4] };
  const unsaved = [
    { path: "/api/freetype/results", body: { ...round, length: "time-30", kind: "", level: 0, list: 200 } },
  ];
  await page.addInitScript((u) => {
    localStorage.setItem("tt.screen", JSON.stringify("freetype"));
    localStorage.setItem("tt.keyboard", JSON.stringify({ learn: true, reinforce: false, freetype: true }));
    localStorage.setItem("tt.kind", JSON.stringify({ learn: "", reinforce: "", freetype: "sprint" }));
    localStorage.setItem("tt.unsaved", JSON.stringify(u));
  }, unsaved);
  await page.goto("/");
  await expect(
    page.getByRole("navigation", { name: "Modes" }).getByRole("button", { name: "Reinforce" }),
  ).toHaveAttribute("aria-current", "page");
  await expect(page.getByRole("region", { name: "Text to type" })).toHaveAttribute("aria-busy", "false");
  // Freetype's choices do not carry over: Reinforce's own stand
  await expect(page.getByRole("group", { name: "Round" }).getByRole("button", { pressed: true })).toHaveText(
    "Standard",
  );
  await expect(page.getByLabel("Keyboard", { exact: true })).toBeHidden();
  // its round, kept in the browser when the server was not reached, is saved through Freetype's old route
  await expect
    .poll(async () => (await page.request.get("/api/export").then((r) => r.json())).rounds)
    .toEqual([expect.objectContaining({ id: "ft-left", mode: "freetype-200" })]);
  expect(errors).toEqual([]);
});

test("the language button goes round the languages and the choice stays", async ({ page }) => {
  await page.goto("/");
  const lang = page.getByRole("button", { name: "Switch language" });
  await expect(lang).toHaveText("en");
  await lang.click();
  await expect(page.locator("html")).toHaveAttribute("lang", "pl");
  // the page speaks Polish now, without being drawn again, and still after a reload
  await expect(page.getByRole("button", { name: "Podstawy" })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("button", { name: "Zmień język" })).toHaveText("pl");
  await expect(page.getByRole("heading", { name: "Palce wskazujące na F i J" })).toBeVisible();
});

test("keys go to the layer on top: the guide over the stats takes Escape", async ({ page }) => {
  await toLearn(page);
  await page.keyboard.press("Backquote");
  const stats = page.getByRole("region", { name: "Learn Stats" });
  await expect(stats).toBeVisible();
  // over the stats Escape closes them, so the settings come from their button, which only a narrow window has
  await page.setViewportSize({ width: 760, height: 900 });
  await page.getByRole("banner").getByRole("button", { name: "Settings", exact: true }).click();
  await page.getByRole("button", { name: "Replay guide" }).click();
  await expect(page.getByRole("dialog", { name: "Three modes" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(stats).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(stats).toBeHidden();
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

  test("the page says typing needs a keyboard and shows no key chips", async ({ page }) => {
    await page.goto("/");
    await expect(
      page.getByText("typeTrain doesn't leave the station without real keys.", { exact: false }),
    ).toBeVisible();
    await expect(page.locator(".kbd:visible")).toHaveCount(0);
  });

  test("with no keyboard there is no round to type, and the stats still open", async ({ page }) => {
    await page.addInitScript(() => {
      for (const [k, v] of Object.entries({ introSeen: true, guideSeen: true, screen: "learn", checkedIn: true }))
        localStorage.setItem(`tt.${k}`, JSON.stringify(v));
    });
    await page.goto("/");
    await expect(
      page.getByText("typeTrain doesn't leave the station without real keys.", { exact: false }),
    ).toBeVisible();
    await expect(page.getByRole("region", { name: "Text to type" })).toHaveCount(0);
    await page.getByRole("button", { name: "Stats" }).click();
    await expect(page.getByRole("region", { name: "Learn Stats" })).toBeVisible();
  });

  test("the stats name the letter the server holds in focus before any round has started", async ({ page }) => {
    await page.addInitScript(() => {
      for (const [k, v] of Object.entries({ introSeen: true, guideSeen: true, screen: "learn", checkedIn: true }))
        localStorage.setItem(`tt.${k}`, JSON.stringify(v));
    });
    let portions = 0;
    page.on("request", (r) => {
      if (r.url().endsWith("/api/learn/portion")) portions++;
    });
    await page.goto("/");
    const demo = execFileSync("go", ["-C", "..", "run", "./tools/demo"], { encoding: "utf8" });
    expect((await page.request.post("/api/import", { data: demo })).ok()).toBe(true);
    await page.reload();
    await page.getByRole("button", { name: "Stats" }).click();
    const stats = page.getByRole("region", { name: "Learn Stats" });
    await expect(stats).toBeVisible();
    // the server's own answer for a round, asked apart from the page: the page itself has started none
    const round = await page.request.post("/api/learn/portion", { data: { round: "focus-check", start: true } });
    const body: Portions = await round.json();
    const focus = body.portions[0]?.focus ?? "";
    expect(focus, "the demo holds an older letter in focus, not the newest one").toBe("j");
    // the ring and the sentence beside it name that letter
    await expect(stats.getByRole("img", { name: new RegExp(`^${focus}: \\d+% of \\d+%$`, "i") })).toBeVisible();
    await expect(stats.getByText(new RegExp(`^Raise\\s*${focus}\\s*accuracy to`, "i"))).toBeVisible();
    expect(portions, "the page asked for no portion").toBe(0);
  });

  test("a key pressed on a connected keyboard brings the round, and is not typed into it", async ({ page }) => {
    await page.addInitScript(() => {
      for (const [k, v] of Object.entries({ introSeen: true, guideSeen: true, screen: "learn", checkedIn: true }))
        localStorage.setItem(`tt.${k}`, JSON.stringify(v));
    });
    await page.goto("/");
    await expect(
      page.getByText("typeTrain doesn't leave the station without real keys.", { exact: false }),
    ).toBeVisible();
    await page.keyboard.press("x");
    const text = page.getByRole("region", { name: "Text to type" });
    await expect(text).toHaveAttribute("aria-busy", "false");
    await expect(
      page.getByText("typeTrain doesn't leave the station without real keys.", { exact: false }),
    ).toHaveCount(0);
    await expect(page.locator("[data-text] > span.text-ink, [data-text] > span.text-bad")).toHaveCount(0);
  });
});

test("on a computer the page says nothing about a keyboard and names the keys", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("typeTrain doesn't leave the station without real keys.", { exact: false })).toBeHidden();
  await expect(page.locator(".kbd:visible").first()).toBeVisible();
});

test("a round in progress waits in its mode while another mode is open", async ({ page }) => {
  await toLearn(page);
  const text = () => page.$$eval("[data-text] > span[data-m]", (s) => s.map((e) => e.textContent).join(""));
  const typedHere = () => page.locator("[data-text] > span.text-ink").count();
  const before = await text();
  for (const ch of before.slice(0, 8)) await page.keyboard.press(ch === " " ? "Space" : ch);
  await expect.poll(typedHere).toBe(8);
  await page.keyboard.press("Alt+3");
  await expect(page.getByRole("button", { name: "Sprint" })).toBeVisible();
  await page.keyboard.press("Alt+2");
  await expect(page.getByText("Still there? Your round is safe — press any key.", { exact: true })).toBeVisible();
  expect((await text()).slice(0, 20)).toBe(before.slice(0, 20));
  await expect.poll(typedHere).toBe(8);
  await page.keyboard.press(before[8] === " " ? "Space" : (before[8] ?? "a"));
  await expect.poll(typedHere).toBe(9);
});

test("Reinforce's stats name the slowest pairs' time in the page's language", async ({ page }) => {
  await page.addInitScript(() => {
    for (const [k, v] of Object.entries({ lang: "ru", screen: "reinforce", checkedIn: true }))
      localStorage.setItem(`tt.${k}`, JSON.stringify(v));
  });
  await page.goto("/");
  const demo = execFileSync("go", ["-C", "..", "run", "./tools/demo"], { encoding: "utf8" });
  expect((await page.request.post("/api/import", { data: demo })).ok()).toBe(true);
  await page.reload();
  await page.keyboard.press("Backquote");
  await expect(page.getByText(/^\d+ мс$/).first()).toBeVisible();
  await expect(page.getByText(/^\d+ ms$/)).toHaveCount(0);
});

test("Learn's stats list the letter waiting now and the last ones opened, with the rounds each took", async ({
  page,
}) => {
  await page.addInitScript(() => {
    for (const [k, v] of Object.entries({ lang: "en", screen: "learn", checkedIn: true }))
      localStorage.setItem(`tt.${k}`, JSON.stringify(v));
  });
  await page.goto("/");
  const demo = execFileSync("go", ["-C", "..", "run", "./tools/demo"], { encoding: "utf8" });
  expect((await page.request.post("/api/import", { data: demo })).ok()).toBe(true);
  await page.reload();
  await page.keyboard.press("Backquote");
  const opened = page.getByText("Letters opened").locator("..");
  await expect(opened.getByText("now", { exact: true })).toBeVisible();
  await expect(opened.getByText(/^[0-9]+ rounds?$/)).toHaveCount(4);
});

test("browser zoom keeps the header, the footer and the screen in one proportion", async ({ page }) => {
  // a laptop's window at 100 %, then the same window zoomed to 125 % and to 150 %: fewer CSS pixels, the same glass
  const share = async (width: number, height: number) => {
    await page.setViewportSize({ width, height });
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollHeight <= innerHeight)).toBe(true);
    // the frame is scaled to its room a frame or more after the window changes: measured once it fits
    await expect
      .poll(() =>
        page.evaluate(() => {
          const room = document.querySelector("main > div");
          const frame = room?.firstElementChild;
          return !!room && !!frame && frame.getBoundingClientRect().height <= room.clientHeight + 1;
        }),
      )
      .toBe(true);
    return page.evaluate(() => {
      const h = (q: string) => document.querySelector(q)?.getBoundingClientRect().height ?? 0;
      return {
        header: h("header") / innerHeight,
        footer: h("footer") / innerHeight,
        line: h("[data-mode-line]") / innerHeight,
      };
    });
  };
  await page.addInitScript(() => {
    for (const [k, v] of Object.entries({ screen: "reinforce", checkedIn: true }))
      localStorage.setItem(`tt.${k}`, JSON.stringify(v));
  });
  await page.goto("/");
  await expect(page.getByRole("region", { name: "Text to type" })).toHaveAttribute("aria-busy", "false");
  const full = await share(1366, 658);
  for (const [w, h] of [
    [1093, 526],
    [911, 439],
  ] as const) {
    const zoomed = await share(w, h);
    expect(zoomed.header / full.header, `the header's share of a ${w} px window`).toBeLessThan(1.1);
    expect(zoomed.footer / full.footer, `the footer's share of a ${w} px window`).toBeLessThan(1.1);
    expect(zoomed.line / full.line, `the mode line's share of a ${w} px window`).toBeGreaterThan(0.9);
  }
});

test("a Weak spots round colours the weak pairs its words were picked for", async ({ page }) => {
  await page.addInitScript(() => {
    for (const [k, v] of Object.entries({ screen: "reinforce", checkedIn: true }))
      localStorage.setItem(`tt.${k}`, JSON.stringify(v));
  });
  await page.goto("/");
  const demo = execFileSync("go", ["-C", "..", "run", "./tools/demo"], { encoding: "utf8" });
  expect((await page.request.post("/api/import", { data: demo })).ok()).toBe(true);
  await page.reload();
  const text = page.getByRole("region", { name: "Text to type" });
  await expect(text).toHaveAttribute("aria-busy", "false");
  // a usual round colours none
  await expect(text.locator(".spot")).toHaveCount(0);
  await page.getByRole("button", { name: "Weak spots" }).click();
  await expect(text).toHaveAttribute("aria-busy", "false");
  await expect(text.locator(".spot").first()).toBeVisible();
  // the coloured letters are whole weak pairs, the ones the stats name
  const stats = await page.request.get("/api/reinforce/stats").then((r) => r.json());
  const pairs: string[] = stats.pairs.map((p: { pair: string }) => p.pair);
  const first = await text
    .locator(".spot")
    .first()
    .evaluate((el) => (el.textContent ?? "") + (el.nextElementSibling?.textContent ?? ""));
  expect(pairs).toContain(first);
  // typed, a letter is as any typed letter
  // (that very letter is followed: the count of coloured ones also grows, as new words come into the text)
  const letter = await text.locator(".spot").first().elementHandle();
  for (let n = 0; n < 60 && (await letter?.getAttribute("data-m")) === "0"; n++)
    await page.keyboard.press((await untyped(page))[0] ?? "a");
  expect(await letter?.getAttribute("data-m")).not.toBe("0");
  expect(await letter?.getAttribute("class")).not.toContain("spot");
});
