// The frame of the page (header, footer, messages) in every window, and what a hammered shortcut or button leaves on the
// screen.

import { expect, type Page, test } from "@playwright/test";
import { bar, demo, keep, letters, open as show, untyped } from "./page.ts";

/** open opens a mode on the demo's rounds and waits until the next change may come at once. */
async function open(page: Page, screen: "basics" | "learn" | "practice", kept: Record<string, unknown> = {}) {
  await show(page, screen, kept);
  await ready(page);
}

async function ready(page: Page) {
  await expect(page.locator(".board")).toBeVisible();
  await page.waitForTimeout(700); // the screen has come in, and the next change may come at once
}

/** watch notes the time of every change of a sign of the page, read once a frame; the returned function gives the
 * times between the changes. */
async function watch(page: Page, sign: string) {
  await page.evaluate((expression) => {
    const read = new Function(`return ${expression}`) as () => unknown;
    const w = window as unknown as { changes: number[] };
    w.changes = [];
    let last = read();
    const frame = (t: number) => {
      const now = read();
      if (now !== last) w.changes.push(t);
      last = now;
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }, sign);
  return () =>
    page.evaluate(() => {
      const { changes } = window as unknown as { changes: number[] };
      return { count: changes.length, gaps: changes.slice(1).map((t, i) => Math.round(t - (changes[i] ?? 0))) };
    });
}

/** boardSeen notes the board's lowest opacity and every height it stood at, read once a frame. */
async function boardSeen(page: Page) {
  await page.evaluate(() => {
    const seen = { opacity: 1, tops: new Set<number>() };
    const frame = () => {
      const board = document.querySelector("section[aria-label='Keyboard']");
      let opacity = board ? 1 : 0;
      for (let el = board; el; el = el.parentElement) opacity *= Number(getComputedStyle(el).opacity);
      seen.opacity = Math.min(seen.opacity, opacity);
      if (board) seen.tops.add(Math.round(board.getBoundingClientRect().top));
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
    Object.assign(window, { seen });
  });
  return () =>
    page.evaluate(() => {
      const { seen } = window as unknown as { seen: { opacity: number; tops: Set<number> } };
      return { opacity: seen.opacity, tops: seen.tops.size };
    });
}

/** twiceASecond: the page changed, and never sooner than half a second after the change before (less a few frames, as
 * the times are read once a frame). */
function twiceASecond({ count, gaps }: { count: number; gaps: number[] }) {
  expect(count).toBeGreaterThan(0);
  expect(Math.min(Number.POSITIVE_INFINITY, ...gaps), gaps.join(" ")).toBeGreaterThan(430);
}

/** clean: one screen above the board, whole, and nothing left of the ones before it. */
async function clean(page: Page) {
  const left = () =>
    page.evaluate(() => {
      const screens = [...document.querySelectorAll("main > .stack > *")];
      return {
        pictures: document.querySelectorAll(".picture").length,
        opacity: screens.map((el) => getComputedStyle(el).opacity).filter((o) => o !== "0"),
      };
    });
  await expect.poll(left).toEqual({ pictures: 0, opacity: ["1"] });
}

const SCREEN = "document.querySelector('main > .stack > :not(.picture):not(.under)')";

test("the modes' keys hammered: the screen changes twice a second at most, and the last key wins", async ({ page }) => {
  await open(page, "learn");
  const changes = await watch(page, SCREEN);
  for (let i = 0; i < 30; i++) {
    await page.keyboard.press(`Alt+${(i % 3) + 1}`);
    await page.waitForTimeout(40);
  }
  await expect(page.getByRole("button", { name: "Reinforce", exact: true })).toHaveAttribute("aria-current", "page");
  await expect(bar(page)).toHaveAccessibleName(/Round settings$/);
  await clean(page);
  twiceASecond(await changes());
});

test("the header follows hammered shortcuts with the page, twice a second at most", async ({ page }) => {
  await open(page, "learn");
  const hammer = async (keys: string[]) => {
    for (const key of keys) {
      await page.keyboard.press(key);
      await page.waitForTimeout(40);
    }
  };
  // which mode is marked open, and whether the stats are
  const modes = await watch(
    page,
    "[...document.querySelectorAll('header [aria-current], [aria-keyshortcuts=Backquote]')].map((e) => e.textContent + e.ariaPressed).join()",
  );
  await hammer(Array.from({ length: 24 }, (_, i) => ["Alt+1", "Alt+3", "Backquote", "Alt+2"][i % 4] ?? ""));
  await expect(page.getByRole("button", { name: "Learn", exact: true })).toHaveAttribute("aria-current", "page");
  await clean(page);
  twiceASecond(await modes());
  // the button that hides the board
  const board = await watch(page, "document.querySelector('[aria-keyshortcuts=\"Alt+K\"]').ariaLabel");
  await hammer(Array.from({ length: 21 }, () => "Alt+k"));
  await expect(page.getByRole("button", { name: "Show the keyboard" })).toBeVisible();
  twiceASecond(await board());
});

test("the panel of the data hammered comes and goes twice a second at most, and takes no click once closed", async ({
  page,
}) => {
  await open(page, "practice");
  await page.keyboard.press("Backquote");
  const panel = page.locator("#progress");
  const changes = await watch(page, "!!document.querySelector('#progress')");
  const button = page.getByRole("button", { name: "Your data", exact: true });
  await button.click(); // open at once
  await expect(panel).toBeVisible();
  await button.click(); // closed, and on the screen until its half second is over
  await expect(button).toHaveAttribute("aria-expanded", "false");
  expect(await panel.evaluateAll((all) => all.every((el) => (el as HTMLElement).inert))).toBe(true);
  for (let i = 0; i < 21; i++) {
    await button.click();
    await page.waitForTimeout(40);
  }
  await expect(button).toHaveAttribute("aria-expanded", "true");
  await expect(panel.getByRole("button", { name: "Load from a file" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(panel).toHaveCount(0);
  twiceASecond(await changes());
});

test("the stats' key, the guide and the modes hammered together leave one whole screen", async ({ page }) => {
  await open(page, "practice");
  const changes = await watch(page, SCREEN);
  const guide = page.getByRole("button", { name: "What's what" });
  for (let i = 0; i < 6; i++) {
    for (const key of ["Backquote", "Alt+2", "Backquote", "Tab", "Escape", "Alt+3"]) {
      await page.keyboard.press(key);
      await page.waitForTimeout(25);
    }
    await guide.click();
  }
  await page.keyboard.press("Escape");
  await expect(bar(page)).toHaveAccessibleName(/Round settings$/);
  await clean(page);
  twiceASecond(await changes());
  // an odd number of presses: the stats are open, and nothing else
  for (let i = 0; i < 9; i++) await page.keyboard.press("Backquote");
  await expect(page.getByRole("region", { name: "Reinforce Stats" })).toBeVisible();
  await clean(page);
});

for (const [from, checkedIn, key] of [
  ["Basics", true, "Alt+2"],
  ["the first visit's question", false, "3"],
] as const)
  test(`the board stays in sight and in place from ${from} to a mode whose first text is slow`, async ({ page }) => {
    await page.route("**/portion", async (route) => {
      await new Promise((done) => setTimeout(done, 400));
      await route.continue();
    });
    await keep(page, { checkedIn });
    await page.goto("/");
    await ready(page);
    const seen = await boardSeen(page);
    await page.keyboard.press(key);
    await expect(letters(page).first()).toBeVisible();
    await page.waitForTimeout(300);
    expect(await seen()).toEqual({ opacity: 1, tops: 1 });
  });

test("the stats' key takes the place of a guide just asked for, as the stats' button does", async ({ page }) => {
  await open(page, "learn");
  await page.keyboard.press("Alt+3");
  await page.getByRole("button", { name: "What's what" }).click();
  await page.keyboard.press("Backquote");
  const stats = page.getByRole("region", { name: "Reinforce Stats" });
  await expect(stats).toBeVisible();
  await page.waitForTimeout(700);
  await page.keyboard.press("Escape");
  await expect(stats).toHaveCount(0);
  await expect(bar(page)).toHaveAccessibleName(/Round settings$/);
  await clean(page);
});

test("the page has its keys back at once when the stats and the guide close, however soon", async ({ page }) => {
  await open(page, "practice");
  await page.keyboard.press("Backquote");
  await expect(page.getByRole("region", { name: "Reinforce Stats" })).toBeVisible();
  await page.keyboard.press("Escape");
  // the stats may still be on the screen: the key is the text's already
  const [first = "a"] = await untyped(page);
  await page.keyboard.press(first);
  await expect(page.locator("[data-text] > span[data-m='1']")).toHaveCount(1);
  await page.waitForTimeout(700);
  await page.getByRole("button", { name: "What's what" }).click();
  await page.keyboard.press("Escape");
  await page.keyboard.press("Alt+k");
  await expect(page.locator(".board")).toBeHidden();
  await clean(page);
});

test("the theme and the language hammered: every click counts, and the page changes twice a second at most", async ({
  page,
}) => {
  await open(page, "practice", { theme: "dark" });
  const hammer = async (times: number, ...names: RegExp[]) => {
    const boxes = await Promise.all(names.map((name) => page.getByRole("button", { name }).boundingBox()));
    for (let i = 0; i < times; i++) {
      const box = boxes[i % boxes.length];
      await page.mouse.click((box?.x ?? 0) + (box?.width ?? 0) / 2, (box?.y ?? 0) + (box?.height ?? 0) / 2);
      await page.waitForTimeout(40);
    }
    await page.waitForTimeout(1100); // the last change has come
  };
  const changes = await watch(page, "document.documentElement.dataset.theme + document.documentElement.lang");
  // the clicks that fall into the picture the browser animates count too: an odd number is the other theme
  await hammer(15, /theme/i);
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await hammer(8, /Polski/, /Русский/, /English/); // twice round the three, and two more
  await expect(page.locator("html")).toHaveAttribute("lang", "ru");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  twiceASecond(await changes());
  await clean(page);
});

test("Tab hammered gives a new text twice a second at most, and a letter typed keeps its round", async ({ page }) => {
  await open(page, "practice");
  const changes = await watch(page, "document.querySelector('[data-text]').textContent");
  for (let i = 0; i < 20; i++) {
    await page.keyboard.press("Tab");
    await page.waitForTimeout(40);
  }
  await page.waitForTimeout(700);
  twiceASecond(await changes());
  const text = () => page.locator("[data-text]").textContent();
  const old = await text();
  await page.keyboard.press("Tab");
  await expect.poll(text).not.toBe(old);
  // Tab again and the first letter at once, in one step, so the test's own delays do not come between them
  const now = await page.evaluate(() => {
    const words = document.querySelector("[data-text]")?.textContent ?? "";
    const code = `Key${words.charAt(0).toUpperCase()}`;
    for (const init of [
      { key: "Tab", code: "Tab" },
      { key: words.charAt(0), code },
    ])
      window.dispatchEvent(new KeyboardEvent("keydown", { ...init, bubbles: true, cancelable: true }));
    return words;
  });
  await page.waitForTimeout(700);
  expect(await text()).toBe(now);
  await expect(page.locator("[data-text] > span[data-m='1']")).toHaveCount(1);
});

for (const [width, lang] of [
  [1366, "en"],
  [1000, "en"],
  [700, "en"],
  [390, "en"],
  // the longest names of the three languages
  [1000, "ru"],
  [780, "ru"],
  [768, "ru"],
  [390, "ru"],
  [375, "ru"],
  [384, "pl"],
] as const) {
  test(`the buttons of the header and the footer keep their slots on every screen, ${width} px, ${lang}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 768 });
    await open(page, "practice", { lang });
    // in the page's own order, the ones that do not apply too, but for the data's, which is there with the stats only
    const slots = () =>
      page.evaluate(() =>
        [...document.querySelectorAll(":is(header, footer) :is(a, button)")]
          .filter((el) => !el.closest("[data-progress]"))
          .map((el) => el.getBoundingClientRect())
          .map((r) => `${Math.round(r.left)},${Math.round(r.top)}`)
          .join(" "),
      );
    const place = await slots();
    for (const [key, what] of [
      ["Backquote", "the stats"],
      ["Escape", "Reinforce"],
      ["Alt+1", "Basics"],
      ["Alt+2", "Learn"],
      ["Alt+k", "Learn with the keyboard hidden"],
    ] as const) {
      await page.keyboard.press(key);
      await page.waitForTimeout(600);
      expect(await slots(), what).toBe(place);
    }
    await page.keyboard.press("Alt+k");
    expect((await page.request.post("/api/reset")).ok()).toBe(true);
    await page.reload();
    await ready(page);
    expect(await slots(), "before any round").toBe(place);
  });
}

test("the site's controls are in the footer and in sight, in every window and with the keyboard hidden", async ({
  page,
}) => {
  await open(page, "practice");
  /** where: how many of the six (the theme, three languages, the source, the guide) are on the board, in the header and
   * in the footer */
  const where = () =>
    page.evaluate(() =>
      [".board", "header", "footer"].map(
        (place) =>
          [...document.querySelectorAll(`${place} :is(a, button)`)]
            .filter((el) =>
              /theme|English|Polski|Русский|GitHub|What's what/.test(el.ariaLabel ?? el.textContent ?? ""),
            )
            .filter((el) => el.checkVisibility({ visibilityProperty: true, opacityProperty: true })).length,
      ),
    );
  for (const [width, height] of [
    [1366, 768],
    [390, 844],
    [1366, 440], // low, with small keys
  ] as const) {
    await page.setViewportSize({ width, height });
    for (const hidden of [false, true]) {
      if (hidden) await page.keyboard.press("Alt+k");
      await expect(page.locator(".board")).toBeVisible({ visible: !hidden });
      await page.waitForTimeout(600);
      const at = `${width}×${height}${hidden ? ", the keyboard hidden" : ""}`;
      expect(await where(), at).toEqual([0, 0, 6]);
      await expect(page.getByRole("contentinfo"), at).toBeInViewport({ ratio: 1 });
    }
    await page.keyboard.press("Alt+k");
  }
});

test("the focus stays on the guide's button when it opens and closes, with the keyboard hidden", async ({ page }) => {
  await open(page, "practice");
  await page.keyboard.press("Alt+k");
  await expect(page.locator(".board")).toBeHidden();
  await page.waitForTimeout(600);
  // the guide brings the board back, and the button that opened it closes it
  const guide = page.getByRole("region", { name: "What's what" });
  const button = page.getByRole("contentinfo").getByRole("button", { name: "What's what" });
  await button.focus();
  await page.keyboard.press("Enter");
  await expect(guide).toBeVisible();
  await expect(page.locator(".board")).toBeVisible();
  await expect(button).toBeFocused();
  await page.waitForTimeout(600);
  await page.keyboard.press("Enter");
  await expect(guide).toHaveCount(0);
  await expect(page.locator(".board")).toBeHidden();
  await expect(button).toBeFocused();
});

test("the header and the footer have one place, with the keyboard shown or hidden", async ({ page }) => {
  await open(page, "learn", { lang: "ru" }); // the longest names
  for (const [width, height] of [
    [1366, 768],
    [1366, 570],
    [900, 700],
    [390, 844],
  ] as const) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(300);
    const places = async () => [
      await page.getByRole("navigation").boundingBox(),
      await page.getByRole("contentinfo").boundingBox(),
    ];
    const place = await places();
    await page.keyboard.press("Alt+k");
    await expect(page.locator(".board")).toBeHidden();
    await page.waitForTimeout(600);
    expect(await places(), `${width} px`).toEqual(place);
    await page.keyboard.press("Alt+k");
    await expect(page.locator(".board")).toBeVisible();
    await page.waitForTimeout(600);
  }
});

/** roundAt: the room over the round, up to the header, the room under it, with its Tab key, down to the footer or to the
 * window's edge over it, and the place of its text. */
const roundAt = (page: Page) =>
  page.evaluate(() => {
    const box = (query: string) => document.querySelector(query)?.getBoundingClientRect() ?? new DOMRect();
    const round = box("[data-text-block] > section");
    const over = round.top - box("main").top; // the room the round has when the board is out of it
    const edge = document.querySelector(".down > .handle"); // of the hidden board
    const under =
      Math.min((edge ?? document.querySelector("footer"))?.getBoundingClientRect().top ?? 0, innerHeight) -
      round.bottom;
    return { over, under, top: round.top, text: box("[data-text-window]").top };
  });

test("the keyboard's shortcut hammered: the round goes to its other place twice a second at most", async ({ page }) => {
  await open(page, "practice");
  const changes = await watch(page, "!!document.querySelector('main .scrolls.low')");
  for (let i = 0; i < 24; i++) {
    await page.keyboard.press("Alt+k");
    await page.waitForTimeout(90);
  }
  await page.waitForTimeout(700);
  twiceASecond(await changes());
  await expect(page.locator(".board")).toBeVisible(); // an even number of presses
  await expect(page.locator("main .scrolls.low")).toHaveCount(0);
});

test("hiding the keyboard gives the page no more to scroll, and its handle stays in sight", async ({ page }) => {
  for (const [width, height] of [
    [1536, 664],
    [1920, 1080],
    [768, 332], // 1536×664 at 200 %: the page scrolls anyway
  ] as const) {
    await page.setViewportSize({ width, height });
    await open(page, "practice", { keyboard: { learn: true, practice: true } });
    const high = () => page.evaluate(() => document.documentElement.scrollHeight);
    const before = await high();
    await page.keyboard.press("Alt+k");
    await page.waitForTimeout(80); // on its way down
    expect(await high(), `${width} px, hiding`).toBe(before);
    await page.waitForTimeout(700);
    expect(await high(), `${width} px, hidden`).toBe(before);
    const handle = await page.locator(".handle").boundingBox();
    expect((handle?.y ?? height) + (handle?.height ?? 0), `${width} px, the handle`).toBeLessThanOrEqual(height);
  }
});

test("with the keyboard hidden the round stands in the middle of the free room, with the row above it", async ({
  page,
}) => {
  await open(page, "practice");
  for (const [width, height] of [
    [1366, 768],
    [1920, 1080],
    [900, 700],
    [911, 433], // too low for the page: the middle of what is in sight
    [390, 844],
  ] as const) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(300);
    const shown = await roundAt(page);
    await page.evaluate(() => scrollTo(0, 1000)); // as a round leaves a window too low for the page
    await page.keyboard.press("Alt+k");
    await page.waitForTimeout(700);
    const hidden = await roundAt(page);
    expect(Math.abs(hidden.over - hidden.under), `${width} px`).toBeLessThanOrEqual(5);
    // typing and the next round leave it there
    await type(page, 3);
    await page.keyboard.press("Tab");
    await page.waitForTimeout(300);
    expect((await roundAt(page)).text, `${width} px, the next round`).toBe(hidden.text);
    await page.keyboard.press("Alt+k");
    await page.waitForTimeout(700);
    expect(await roundAt(page), `${width} px, shown again`).toEqual(shown);
  }
});

test("in a window zoomed in far the round with the keyboard hidden starts under the header, not over it", async ({
  page,
}) => {
  await open(page, "practice");
  for (const [width, height] of [
    [342, 192], // 1366×768 at 400 %
    [320, 256],
    [480, 237],
  ] as const) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(300);
    await page.keyboard.press("Alt+k");
    await page.waitForTimeout(700);
    expect(await page.evaluate(() => scrollY)).toBe(0);
    expect((await roundAt(page)).over, `${width} px`).toBeGreaterThanOrEqual(0);
    await page.keyboard.press("Alt+k");
    await page.waitForTimeout(700);
  }
});

test("a message in a narrow window stays off the text under it, with the keyboard shown or hidden", async ({
  page,
}) => {
  for (const [lang, keyboard] of [
    ["en", false],
    ["pl", false],
    ["ru", false],
    ["en", true],
  ] as const) {
    await show(page, "learn", { lang, keyboard: { learn: keyboard } });
    await page.keyboard.type((await untyped(page)).slice(0, 8), { delay: 40 });
    await page.evaluate(() => window.dispatchEvent(new Event("blur")));
    const message = page.locator("section [aria-live] .block");
    await expect(message).toBeVisible();
    for (const [width, height] of [
      [320, 256], // 1280×1024 at 400 %
      [360, 740],
      [480, 270],
    ] as const) {
      await page.setViewportSize({ width, height });
      const room = async () => {
        const [said, text] = [await message.boundingBox(), await letters(page).first().boundingBox()];
        return said && text ? text.y - said.y - said.height : Number.NaN;
      };
      await expect.poll(room, `${lang}, ${width} px, keyboard ${keyboard}`).toBeGreaterThanOrEqual(0);
    }
    await page.setViewportSize({ width: 1366, height: 820 });
  }
});

test("a message stands above what the board says, however many lines it takes", async ({ page }) => {
  await open(page, "practice", { lang: "ru" });
  await page.route("**/api/practice/portion", (route) => route.abort());
  for (const [width, height] of [
    [360, 640],
    [768, 332],
    [1536, 664],
  ] as const) {
    await page.setViewportSize({ width, height });
    await page.keyboard.press("Tab");
    const message = page.locator("[data-toasts] .floating").first();
    await expect(message).toBeVisible();
    await page.keyboard.press("Alt+1");
    const label = page.locator("section.label");
    await expect(label).toBeVisible();
    await page.waitForTimeout(700);
    await expect(message).toBeVisible();
    const [said, board] = [await message.boundingBox(), await label.boundingBox()];
    expect((said?.y ?? 0) + (said?.height ?? 0), `${width} px`).toBeLessThanOrEqual(board?.y ?? 0);
    await page.keyboard.press("Alt+3");
    await page.waitForTimeout(700);
  }
});

test("with the keyboard hidden the Tab key stands under the text, also while typing", async ({ page }) => {
  await open(page, "practice", { lang: "ru" }); // the longest settings
  await page.keyboard.press("Alt+k");
  await expect(page.locator(".board")).toBeHidden();
  const tab = page.getByRole("button", { name: "Новый раунд" });
  await expect(tab).toHaveCount(1);
  for (const [width, height] of [
    [1366, 768],
    [683, 384],
    [390, 844],
  ] as const) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(300);
    const [key, text] = [await tab.boundingBox(), await page.locator("[data-text-window]").boundingBox()];
    expect(key?.y, `${width} px`).toBeGreaterThanOrEqual((text?.y ?? 0) + (text?.height ?? 0));
  }
  await type(page, 3);
  const typed = page.locator("[data-text] > span[data-m='1']");
  await expect(typed).toHaveCount(3);
  await tab.click();
  await expect(typed).toHaveCount(0);
});

test("with the keyboard hidden the keys under the text take a click up to their edges", async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 620 });
  await open(page, "practice");
  await page.keyboard.press("Alt+k");
  await page.waitForTimeout(700);
  const settings = page.locator("[data-text-block]").getByRole("button", { name: /Round settings$/ });
  const words = page.getByRole("button", { name: "top words: 200" });
  for (const edge of ["top", "bottom"]) {
    const box = await settings.boundingBox();
    if (!box) throw new Error("no key under the text");
    await page.mouse.click(box.x + box.width / 2, edge === "top" ? box.y + 2 : box.y + box.height - 2);
    await expect(words, edge).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(words, edge).toBeHidden();
    await page.waitForTimeout(700);
  }
});

test("the keyboard shown again in the middle of a round leaves its line whole", async ({ page }) => {
  await open(page, "practice");
  await page.keyboard.press("Alt+k");
  await page.waitForTimeout(700);
  for (const [width, height] of [
    [911, 433],
    [780, 439],
  ] as const) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(300);
    await type(page, 3);
    await page.keyboard.press("Alt+k");
    await page.waitForTimeout(700);
    expect((await roundAt(page)).text, `${width} px`).toBeGreaterThanOrEqual(0);
    await page.keyboard.press("Tab");
    await page.keyboard.press("Alt+k");
    await page.waitForTimeout(700);
  }
});

test("a round left with the keyboard hidden fades where it stands", async ({ page }) => {
  await open(page, "practice");
  await page.keyboard.press("Alt+k");
  await page.waitForTimeout(700);
  for (const [width, height] of [
    [1366, 768],
    [700, 800],
    [390, 844],
  ] as const) {
    await page.setViewportSize({ width, height });
    await page.keyboard.press("Alt+3");
    await page.waitForTimeout(700);
    const { top } = await roundAt(page);
    await page.evaluate(() => {
      const tops: number[] = [];
      Object.assign(window, { tops });
      const frame = () => {
        const leaving = document.querySelector(".picture section");
        if (leaving) tops.push(leaving.getBoundingClientRect().top);
        requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
    });
    await page.keyboard.press("Alt+1"); // Basics, which needs the board
    await page.waitForTimeout(700);
    const tops = await page.evaluate(() => (window as unknown as { tops: number[] }).tops);
    expect(tops.length, `${width} px`).toBeGreaterThan(0);
    for (const at of tops) expect(at, `${width} px`).toBeCloseTo(top, 0);
  }
});

test("a mode with its keyboard on comes in its own place right after the other mode's was hidden", async ({ page }) => {
  await open(page, "practice");
  await page.keyboard.press("Alt+2");
  await page.waitForTimeout(700);
  const usual = (await roundAt(page)).text;
  await page.keyboard.press("Alt+3");
  await page.waitForTimeout(700);
  await page.keyboard.press("Alt+k");
  await page.waitForTimeout(150); // the keys come back half a second after they went at the soonest
  await page.keyboard.press("Alt+2");
  await page.waitForTimeout(100);
  expect((await roundAt(page)).text).toBe(usual);
  await page.waitForTimeout(700);
  expect((await roundAt(page)).text).toBe(usual);
});

test("the stats over a hidden keyboard bring it back and stand in their usual place", async ({ page }) => {
  await open(page, "practice");
  const place = () => page.locator("main > .stack > :last-child").boundingBox();
  await page.keyboard.press("Backquote");
  await page.waitForTimeout(700);
  const usual = await place();
  await page.keyboard.press("Escape");
  await page.waitForTimeout(700);
  await page.keyboard.press("Alt+k");
  await page.waitForTimeout(700);
  await page.keyboard.press("Backquote");
  await expect(page.locator(".board")).toBeVisible();
  await page.waitForTimeout(700);
  expect(await place()).toEqual(usual);
});

test("the header and the footer stay as they are while typing, with the keyboard shown or hidden", async ({ page }) => {
  await open(page, "learn");
  const parts = [page.getByRole("banner"), page.getByRole("contentinfo")];
  for (const keyboard of ["shown", "hidden"]) {
    if (keyboard === "hidden") await page.keyboard.press("Alt+k");
    await page.keyboard.press("Tab"); // before a round
    await page.waitForTimeout(700);
    const before = await Promise.all(parts.map((part) => part.screenshot()));
    await type(page, 3);
    await page.waitForTimeout(700); // the page has had its turn to change
    for (const [i, part] of parts.entries()) {
      await expect(part).toBeInViewport({ ratio: 1 });
      expect((await part.screenshot()).equals(before[i] ?? Buffer.of()), `${keyboard}, part ${i}`).toBe(true);
    }
  }
});

test("in a zoomed window the modes are in sight with nothing scrolled", async ({ page }) => {
  await open(page, "practice", { lang: "ru" });
  // a laptop's window of 1366 px at 150, 175 and 200 %, and one of 1280 px at 150 and 200 %
  for (const [width, height] of [
    [911, 512],
    [911, 433],
    [780, 439],
    [683, 384],
    [853, 390],
    [640, 360],
  ] as const) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(200);
    const modes = await page.getByRole("navigation").boundingBox();
    expect((modes?.y ?? 0) + (modes?.height ?? 0), `${width}×${height}`).toBeLessThanOrEqual(height);
    expect(await page.evaluate(() => scrollY)).toBe(0);
  }
});

test("in a zoomed window a mode opened from the keyboard has its text in sight", async ({ page }) => {
  await open(page, "practice");
  for (const [width, height] of [
    [911, 433],
    [780, 439],
    [640, 360],
  ] as const) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(200);
    for (const mode of ["Learn", "Reinforce"]) {
      await page.getByRole("banner").getByRole("button", { name: mode, exact: true }).focus();
      expect(await page.evaluate(() => scrollY), `focus on ${mode} at ${width}×${height}`).toBe(0);
      await page.keyboard.press("Enter");
      await expect(page.locator('[data-text] > span[data-m="0"]').first()).toBeInViewport({ ratio: 1 });
      await page.waitForTimeout(600);
    }
  }
});

test("in a zoomed window a message leaves the header and the footer free", async ({ page }) => {
  await open(page, "practice");
  await page.route("**/api/practice/portion", (route) => route.abort());
  const message = page.getByText("The server is daydreaming");
  for (const [width, height] of [
    [911, 433],
    [640, 360],
    [1366, 400],
  ] as const) {
    await page.setViewportSize({ width, height });
    await page.keyboard.press("Tab");
    await expect(message).toBeVisible();
    await expect(message).toHaveCSS("opacity", "1");
    for (const atEnd of [false, true]) {
      if (atEnd) await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
      await page.waitForTimeout(200);
      const said = await message.boundingBox();
      for (const role of ["banner", "contentinfo"] as const) {
        const bar = await page.getByRole(role).boundingBox();
        const clear = !!said && !!bar && (said.y + said.height <= bar.y || said.y >= bar.y + bar.height);
        expect(clear, `${role} at ${width}×${height}${atEnd ? ", at the page's end" : ""}`).toBe(true);
      }
      expect((said?.y ?? 0) + (said?.height ?? 0)).toBeLessThanOrEqual(height);
    }
    await page.evaluate(() => scrollTo(0, 0));
  }
});

test("the board keeps its place when the stats open", async ({ page }) => {
  for (const lang of ["pl", "ru"]) {
    await open(page, "practice", { lang });
    for (const [width, height] of [
      [800, 1024],
      [768, 1024],
      [680, 844],
      [640, 844],
      [400, 844],
      [360, 844],
    ] as const) {
      await page.setViewportSize({ width, height });
      await page.waitForTimeout(300);
      const top = () => page.locator(".board").evaluate((el) => el.getBoundingClientRect().top);
      const was = await top();
      await page.keyboard.press("Backquote");
      await expect(page.locator("header [data-progress]")).toBeVisible();
      await page.waitForTimeout(600);
      expect(await top(), `${lang}, ${width} px`).toBe(was);
      await page.keyboard.press("Backquote");
      await expect(page.locator("header [data-progress]")).toHaveCount(0);
      await page.waitForTimeout(600);
    }
  }
});

test("the site's name is in the header of every window, whole and beside nothing it touches, and its sign on no page", async ({
  page,
}) => {
  for (const lang of ["en", "pl", "ru"]) {
    await open(page, "learn", { lang });
    await page.keyboard.press("Backquote"); // the header with all its buttons
    await expect(page.locator("header [data-progress]")).toBeVisible();
    for (const width of [320, 342, 360, 390, 430, 560, 640, 660, 683, 720, 768, 800, 1024, 1536]) {
      await page.setViewportSize({ width, height: 700 });
      await page.waitForTimeout(150);
      const { name, near, wide } = await page.evaluate(() => {
        const box = (el: Element) => el.getBoundingClientRect();
        const name = box(document.querySelector("header a svg") ?? document.body);
        const near = [...document.querySelectorAll("header button")]
          .filter((el) => el.checkVisibility({ visibilityProperty: true }))
          .map(box)
          .filter((r) => r.left < name.right + 8 && r.right > name.left && r.top < name.bottom && r.bottom > name.top);
        return { name: { width: name.width, height: name.height }, near: near.length, wide: innerWidth };
      });
      const at = `${lang}, ${width} px`;
      expect.soft(wide, at).toBe(width);
      expect.soft(name.height, at).toBeGreaterThanOrEqual(23);
      expect.soft(name.width / name.height, `${at}: not squeezed`).toBeCloseTo(451.8 / 87.2, 1);
      expect.soft(near, `${at}: buttons on the name`).toBe(0);
    }
  }
  await expect(page.locator("img, image")).toHaveCount(0);
});

test("without the server the header and the footer are whole in every window: no keyboard has been measured yet", async ({
  page,
}) => {
  await page.route("**/api/**", (route) => route.abort());
  await keep(page, { checkedIn: true, screen: "practice" });
  await page.goto("/");
  await expect(page.getByRole("banner").getByRole("button", { name: "Learn", exact: true })).toBeVisible();
  for (const [width, height] of [
    [390, 844],
    [640, 360],
    [800, 700],
    [1366, 768],
  ] as const) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(150);
    const out = await page.evaluate(() =>
      [...document.querySelectorAll(":is(header, footer) :is(a, button)")]
        .filter((b) => b.checkVisibility({ visibilityProperty: true }))
        .map((b) => b.getBoundingClientRect())
        .some((r) => r.left < 0 || r.right > innerWidth),
    );
    expect(out, `${width} px`).toBe(false);
    expect(await page.evaluate(() => document.documentElement.scrollWidth), `${width} px`).toBe(width);
  }
});

test("the page opens as one: the board comes with the header, a hidden keyboard does not show itself, and nothing scrolls", async ({
  page,
}) => {
  // how much of the header and of the board is there, frame by frame, and how far the page is taller than the window: a
  // scrollbar that comes for a moment pushes the whole page aside
  await page.addInitScript(() => {
    const seen: number[][] = [];
    const there = (el: Element | null) => {
      if (!el || getComputedStyle(el).visibility === "hidden") return 0;
      let all = 1;
      for (let e: Element | null = el; e; e = e.parentElement) all *= Number(getComputedStyle(e).opacity);
      return all;
    };
    const frame = () => {
      const { scrollHeight, clientHeight } = document.documentElement;
      if (document.body)
        seen.push([...["header", ".place"].map((s) => there(document.querySelector(s))), scrollHeight - clientHeight]);
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
    Object.assign(window, { seen });
  });
  const shown = async (keyboard: boolean) => {
    await show(page, "learn", { keyboard: { learn: keyboard } });
    await expect(page.locator(".place")).toHaveCSS("visibility", keyboard ? "visible" : "hidden");
    await page.waitForTimeout(500);
    return page.evaluate(() => (window as unknown as { seen: number[][] }).seen);
  };
  const parts = await shown(true);
  expect(parts.filter(([header = 0, board = 0]) => Math.abs(header - board) > 0.05)).toEqual([]);
  expect(parts.filter(([, , over = 0]) => over > 0)).toEqual([]);
  expect((await shown(false)).filter(([, board = 0]) => board > 0.05)).toEqual([]);
});

test("a window too small for the whole page opens at its top: nothing scrolls it as the page comes", async ({
  page,
}) => {
  await page.setViewportSize({ width: 600, height: 400 });
  await open(page, "basics");
  expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBeGreaterThan(400);
  expect(await page.evaluate(() => scrollY)).toBe(0);
});

test("a message moves no more often than the screen changes, with the stats' key hammered", async ({ page }) => {
  // the keyboard is hidden and the stats bring it back: the message has a place of its own in each
  await open(page, "practice");
  await page.keyboard.press("Alt+k");
  await expect(page.locator(".board")).toBeHidden();
  await page.waitForTimeout(600);
  await page.keyboard.press("Backquote");
  await page
    .locator("[data-progress] input")
    .setInputFiles({ name: "notes.json", mimeType: "application/json", buffer: Buffer.from("{}") });
  await expect(page.locator("[data-toasts] > *")).toHaveCount(1);
  await page.waitForTimeout(600);
  const moves = await watch(
    page,
    "Math.round(document.querySelector('[data-toasts] > *')?.getBoundingClientRect().top ?? 0)",
  );
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press("Backquote");
    await page.waitForTimeout(70);
  }
  await page.waitForTimeout(700);
  const { count, gaps } = await moves();
  expect(count).toBeGreaterThan(0);
  for (const gap of gaps) expect(gap).toBeGreaterThanOrEqual(400);
});

test.describe("on a tablet", () => {
  test.use({ viewport: { width: 782, height: 1292 }, isMobile: true, hasTouch: true });

  test("the case is as wide as its keys after the window was narrow for a while", async ({ page }) => {
    await open(page, "practice");
    const past = () =>
      page.evaluate(() => {
        const [keys, shell] = [".board", ".shell"].map((q) => document.querySelector(q)?.getBoundingClientRect());
        return Math.round((keys?.width ?? 0) - (shell?.width ?? 0));
      });
    expect(await past()).toBe(0);
    await page.setViewportSize({ width: 375, height: 1292 }); // too narrow to type: another screen
    await page.waitForTimeout(400);
    await page.setViewportSize({ width: 1024, height: 1292 });
    await expect(page.locator(".board")).toBeVisible();
    await page.waitForTimeout(700);
    expect(await past()).toBe(0);
  });
});

test("no window scrolls sideways or cuts a control, from 320 to 2560 px", async ({ page }) => {
  test.slow(); // every width, screen and language
  for (const lang of ["en", "pl", "ru"]) {
    for (const screen of ["practice", "learn"] as const) {
      await open(page, screen, { lang });
      for (const [width, height] of [
        [320, 480],
        [342, 192], // a laptop at 400 % zoom
        [353, 640], // a phone narrower than most
        [360, 640],
        [640, 480],
        [683, 384],
        [768, 1024],
        [820, 600],
        [960, 540],
        [1024, 768],
        [1366, 480],
        [1320, 450],
        [2560, 1440],
      ] as const) {
        await page.setViewportSize({ width, height });
        await page.waitForTimeout(150);
        const off = await page.evaluate(() => {
          const out = [...document.querySelectorAll(":is(header, main, [data-board], footer) :is(a, button)")]
            .filter((el) => el.checkVisibility({ visibilityProperty: true, opacityProperty: true }))
            .filter((el) => {
              const r = el.getBoundingClientRect();
              // the header and the footer end where the board does: the room around a sign reaches out, the sign does not
              const edges = el.closest("header, footer")?.getBoundingClientRect() ?? r;
              const sign = document.createRange();
              sign.selectNodeContents(el);
              const { left, right } = sign.getBoundingClientRect();
              const past = left < edges.left - 1 || right > edges.right + 1;
              return r.left < 0 || r.right > innerWidth || past;
            })
            .map((el) => el.getAttribute("aria-label") ?? el.textContent);
          if (document.documentElement.scrollWidth > innerWidth) out.push("the page scrolls sideways");
          return out;
        });
        expect(off, `${screen} in ${lang} at ${width}×${height}`).toEqual([]);
      }
    }
  }
});

test("the first key of a round moves nothing, in a zoomed window too", async ({ page }) => {
  await open(page, "practice");
  for (const [width, height] of [
    [1320, 660],
    [960, 540],
    [683, 384],
  ] as const) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(700);
    await page.keyboard.press("Tab");
    await expect(page.locator("section[aria-busy=false]")).toBeVisible();
    const top = () =>
      page.locator("[data-text-window]").evaluate((el) => [Math.round(el.getBoundingClientRect().top), scrollY]);
    const before = await top();
    const first = await letters(page).first().textContent();
    await page.keyboard.press(first ?? "a");
    await expect(page.locator("[data-text] > span[data-m='1']")).toHaveCount(1);
    await page.waitForTimeout(400);
    expect(await top(), `${width}×${height}`).toEqual(before);
  }
});

test("a short window gives up air first, then lines of text, and the board last", async ({ page }) => {
  await open(page, "practice");
  const at = async (height: number) => {
    await page.setViewportSize({ width: 1366, height });
    await page.waitForTimeout(200);
    return page.evaluate(() => {
      const box = document.querySelector("[data-text-window]");
      const board = document.querySelector(".board")?.getBoundingClientRect();
      const text = box?.getBoundingClientRect();
      return {
        lines: box ? Math.round(box.clientHeight / parseFloat(getComputedStyle(box).lineHeight)) : 0,
        board: Math.round(board?.height ?? 0),
        air: (board?.top ?? 0) - (text?.bottom ?? 0),
        whole: document.documentElement.scrollHeight <= innerHeight,
      };
    });
  };
  const full = await at(768);
  expect(full).toMatchObject({ lines: 3, whole: true });
  const small = await at(660);
  expect(small).toMatchObject({ lines: 3, board: full.board, whole: true });
  expect(small.air).toBeLessThan(full.air);
  const short = await at(600);
  expect(short).toMatchObject({ lines: 2, whole: true });
  const least = await at(480);
  expect(least).toMatchObject({ lines: 2, whole: true });
  expect(least.board).toBeGreaterThan(200);
});

/** below names what the page shows under the board, but for the footer: a word, a link or a control. */
const below = (page: Page) =>
  page.evaluate(() => {
    const edge = document.querySelector("[data-board]")?.getBoundingClientRect().bottom ?? 0;
    const said = (el: Element) =>
      [...el.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && n.textContent?.trim());
    return [...document.querySelectorAll("body *")]
      .filter((el) => el.checkVisibility({ visibilityProperty: true, opacityProperty: true }))
      .filter((el) => (el.matches("a, button") || said(el)) && !el.closest("footer, .drawer.down")) // a hidden board is cut off there
      .filter((el) => el.getBoundingClientRect().bottom > edge + 1)
      .map((el) => el.getAttribute("aria-label") ?? el.textContent);
  });

test("nothing but the footer stands under the board: no hint, no button, no message", async ({ page }) => {
  await open(page, "practice");
  await page.route("**/api/*/portion*", (route) => route.fulfill({ status: 500, json: { error: "internal error" } }));
  for (const [width, height] of [
    [1366, 768],
    [1320, 660],
    [1920, 1080],
  ] as const) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(700);
    expect(await below(page), `a round at ${width}`).toEqual([]);
    await page.keyboard.press("Backquote");
    await expect(page.getByRole("region", { name: "Reinforce Stats" })).toBeVisible();
    await page.waitForTimeout(600);
    expect(await below(page), `the stats at ${width}`).toEqual([]);
    await page.keyboard.press("Escape");
    await page.waitForTimeout(600);
    await page.getByRole("button", { name: "What's what" }).click();
    await expect(page.getByRole("heading", { name: "What's what" })).toBeVisible();
    await page.waitForTimeout(600);
    expect(await below(page), `the guide at ${width}`).toEqual([]);
    await page.keyboard.press("Escape");
    await page.waitForTimeout(600);
    await page.keyboard.press("Alt+k");
    await expect(page.locator(".board")).toBeHidden();
    await page.keyboard.press("Tab"); // the next text does not come, and a message says so
    await expect(page.getByText("The server is daydreaming")).toBeVisible();
    await page.waitForTimeout(300);
    expect(await below(page), `the keyboard hidden, with a message, at ${width}`).toEqual([]);
    await page.keyboard.press("Alt+k");
    await expect(page.locator(".board")).toBeVisible();
  }
});

test("a message stands over the board and covers no letter, no key, no hand and none of the header and the footer", async ({
  page,
}) => {
  await open(page, "practice");
  await page.route("**/api/*/portion*", (route) => route.fulfill({ status: 500, json: { error: "internal error" } }));
  const message = page.getByText("The server is daydreaming");
  const covered = () =>
    message.evaluate((el) => {
      const at = el.getBoundingClientRect();
      if (at.top < 0 || at.bottom > innerHeight) return ["the message is out of sight"];
      const lines = document.querySelector("[data-text-window]")?.getBoundingClientRect().bottom ?? 0;
      return [
        ...document.querySelectorAll(
          "[data-text] > span[data-m], .label, .handle, .board :is(.cap, .plate), :is(header, footer) :is(a, button)",
        ),
      ]
        .filter((part) => part.checkVisibility({ visibilityProperty: true, opacityProperty: true }))
        .filter((part) => {
          const r = part.getBoundingClientRect();
          if (part.matches("[data-m]") && r.top >= lines) return false; // a line that is not shown yet
          return r.left < at.right && r.right > at.left && r.top < at.bottom && r.bottom > at.top;
        })
        .map((part) => part.getAttribute("aria-label") ?? part.textContent);
    });
  for (const [width, height] of [
    [1366, 768],
    [1320, 660],
    [1366, 480],
    [1366, 380],
    [1366, 340], // a board as narrow as the message
    [500, 700],
    [1920, 1080],
    [768, 1024],
  ] as const) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(300);
    await page.keyboard.press("Tab");
    await expect(message).toBeVisible();
    await page.waitForTimeout(300);
    expect(await covered(), `a round at ${width}×${height}`).toEqual([]);
    await page.keyboard.press("Alt+k");
    await expect(page.locator(".board")).toBeHidden();
    await page.waitForTimeout(600);
    expect(await covered(), `the keyboard hidden at ${width}×${height}`).toEqual([]);
    await page.keyboard.press("Alt+k");
    await expect(page.locator(".board")).toBeVisible();
    await page.waitForTimeout(600);
  }
  await page.keyboard.press("Backquote");
  await expect(page.getByRole("region", { name: "Reinforce Stats" })).toBeVisible();
  await page.waitForTimeout(600);
  expect(await covered(), "the stats").toEqual([]);
  await page.keyboard.press("Escape");
  await page.waitForTimeout(600);
  await page.keyboard.press("Tab");
  await expect(message).toBeVisible();
  await page.keyboard.press("Alt+1"); // in Basics it stands over the board's label, which says the step
  await expect(page.locator("#board-says")).toBeVisible();
  await page.waitForTimeout(600);
  expect(await covered(), "Basics").toEqual([]);
  await page.keyboard.press("Alt+3");
  await page.waitForTimeout(600);
  // the server is back, and the text asked for comes by itself. The message stays five seconds at least, and goes with
  // the next key
  await page.unroute("**/api/*/portion*");
  await expect(page.locator("section[aria-busy=false]")).toBeVisible();
  await page.waitForTimeout(5200);
  await page.keyboard.press("Shift");
  await expect(message).toHaveCount(0);
});

test("a message is in sight wherever a window too low for the page is scrolled to", async ({ page }) => {
  await page.setViewportSize({ width: 683, height: 384 });
  await open(page, "practice");
  await page.route("**/api/*/portion*", (route) => route.fulfill({ status: 500, json: { error: "internal error" } }));
  await page.keyboard.press("Tab");
  const message = page.getByText("The server is daydreaming");
  await expect(message).toBeVisible();
  for (const to of [0, 80, 1000]) {
    await page.evaluate((y) => scrollTo(0, y), to);
    await page.waitForTimeout(100);
    const box = await message.boundingBox();
    expect(box?.y, `scrolled to ${to}`).toBeGreaterThanOrEqual(0);
    expect((box?.y ?? 0) + (box?.height ?? 0), `scrolled to ${to}`).toBeLessThanOrEqual(384);
  }
});

test("a tip comes from the keyboard too, stays inside the window and goes with Escape", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page, "practice");
  const tip = page.getByRole("tooltip");
  for (const control of [
    page.getByRole("button", { name: /the keyboard$/ }),
    page.getByRole("button", { name: /^tab/ }),
    page.getByRole("button", { name: "Which finger types which key" }).last(),
  ]) {
    await control.focus();
    await expect(control).toHaveAccessibleDescription(/./); // its own tip, not the one before on its way out
    await expect(tip).toHaveCSS("opacity", "1");
    const box = await tip.boundingBox();
    expect(box?.x).toBeGreaterThanOrEqual(0);
    expect(box?.y).toBeGreaterThanOrEqual(0);
    expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(390);
    expect((box?.y ?? 0) + (box?.height ?? 0)).toBeLessThanOrEqual(844);
  }
  await page.keyboard.press("Escape");
  await expect(tip).toHaveCount(0);
});

test("the panel of the data is inside every window, whatever it shows", async ({ page }) => {
  await open(page, "practice", { lang: "ru" });
  await page.keyboard.press("Backquote");
  const panel = page.locator("#progress");
  const backup = { name: "backup.json", mimeType: "application/json", buffer: Buffer.from(demo()) };
  for (const [width, height] of [
    [320, 640],
    [683, 400],
    [1366, 768],
  ] as const) {
    await page.setViewportSize({ width, height });
    const inside = async (role: string) => {
      const shown = page.locator(`#progress[role=${role}]`);
      await expect(shown).toBeVisible();
      await page.waitForTimeout(600); // it has come in, and may change again
      const box = await shown.boundingBox();
      expect(box?.x, `${role} at ${width} px`).toBeGreaterThanOrEqual(0);
      expect(box?.y, `${role} at ${width} px`).toBeGreaterThanOrEqual(0);
      expect((box?.x ?? 0) + (box?.width ?? 0), `${role} at ${width} px`).toBeLessThanOrEqual(width);
      expect((box?.y ?? 0) + (box?.height ?? 0), `${role} at ${width} px`).toBeLessThanOrEqual(height);
    };
    await page.locator("[data-progress] button").first().click();
    await inside("group");
    await panel.getByRole("button").last().click(); // starting over
    await inside("dialog");
    await page.keyboard.press("Escape");
    await expect(panel).toHaveCount(0);
    await page.locator("[data-progress] input").setInputFiles(backup);
    await inside("alertdialog");
    await page.keyboard.press("Escape");
    await expect(panel).toHaveCount(0);
  }
});

test("in forced colours the open mode and the picked settings are still marked", async ({ page }) => {
  await page.emulateMedia({ forcedColors: "active" });
  await open(page, "practice");
  const fill = (name: string) =>
    page.getByRole("button", { name, exact: true }).evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(await fill("Reinforce")).not.toBe(await fill("Learn"));
  await page.keyboard.press("Space");
  const board = page.getByRole("region", { name: "Keyboard" });
  await expect(board.getByRole("button", { name: "Round: 30 words" })).toBeVisible();
  await page.waitForTimeout(700); // the keys have turned over
  const face = (name: string) =>
    board
      .getByRole("button", { name, exact: true })
      .locator(".face")
      .evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(await face("Round: 30 words")).not.toBe(await face("Round: 15 seconds"));
  expect(await face("Mistakes: No limit")).not.toBe(await face("Mistakes: ≤2"));
});

/** type types the next letters of the text, as many as asked or to the end of the round. */
async function type(page: Page, most = Number.POSITIVE_INFINITY) {
  for (let n = 0; n < most; ) {
    const left = await untyped(page);
    await page.keyboard.type(left.slice(0, most - n), { delay: 40 }); // the server turns down a faster round
    n += left.length;
    if (await page.locator("[data-last-round]").count()) return;
    await page.waitForTimeout(300); // the next words, or the round's numbers, come
  }
}

test("the browser's font size makes the whole page bigger", async ({ page }) => {
  await open(page, "practice");
  const height = () =>
    page.getByRole("button", { name: "Reinforce", exact: true }).evaluate((el) => el.getBoundingClientRect().height);
  const usual = await height();
  const client = await page.context().newCDPSession(page);
  await client.send("Page.setFontSizes", { fontSizes: { standard: 24 } });
  await page.reload();
  await ready(page);
  expect(await height()).toBeCloseTo(usual * 1.5, 0);
  // the keys grow too, so the page may scroll, but a round's text and its keys fit the window together
  const text = await page.locator("[data-text-window]").boundingBox();
  const board = await page.locator(".board").boundingBox();
  expect((board?.y ?? 0) + (board?.height ?? 0) - (text?.y ?? 0)).toBeLessThanOrEqual(page.viewportSize()?.height ?? 0);
});

test("a picked goal shows at once, however slow the server, and every press counts", async ({ page }) => {
  await open(page, "practice");
  const sent: unknown[] = [];
  await page.route("**/api/practice/step", async (route) => {
    sent.push(route.request().postDataJSON());
    await new Promise((done) => setTimeout(done, 400));
    await route.continue();
  });
  const goal = (wpm: number) => page.getByRole("button", { name: `Speed goal: ${wpm} wpm`, exact: true });
  await page.keyboard.press("Space");
  await expect(goal(30)).toHaveAttribute("aria-pressed", "true");
  for (const key of "sdfg") await page.keyboard.press(key);
  expect(await goal(70).getAttribute("aria-pressed")).toBe("true");
  await page.waitForTimeout(1600);
  expect(await goal(70).getAttribute("aria-pressed")).toBe("true");
  expect(sent.length).toBeLessThanOrEqual(2);
  // a goal the server does not take goes back
  await page.unroute("**/api/practice/step");
  let refuse = () => {};
  const seen = new Promise<void>((done) => {
    refuse = done;
  });
  await page.route("**/api/practice/step", async (route) => {
    await seen;
    await route.fulfill({ status: 500, json: { error: "internal error" } });
  });
  await page.keyboard.press("h");
  await expect(goal(80)).toHaveAttribute("aria-pressed", "true");
  refuse();
  await expect(goal(70)).toHaveAttribute("aria-pressed", "true");
});

test("a server that was away is asked again: the page and the next text come by themselves", async ({ page }) => {
  await open(page, "practice");
  let away = true;
  await page.route("**/api/**", (route) => (away ? route.abort() : route.continue()));
  await page.reload();
  await expect(page.getByText("The server is daydreaming")).toBeVisible();
  away = false;
  await expect(page.locator(".board")).toBeVisible({ timeout: 8000 });
  await expect(bar(page)).toHaveAccessibleName(/Round settings$/);
  await expect(page.locator("[data-text] > span").first()).toBeVisible();
  await expect(page.getByText("The server is daydreaming")).toHaveCount(0); // no longer true, so it does not wait for a key
  // the same for a new round that did not come
  const text = await page.locator("[data-text]").textContent();
  away = true;
  await page.keyboard.press("Tab");
  await page.waitForTimeout(700);
  away = false;
  await expect(page.locator("[data-text]")).not.toHaveText(text ?? "", { timeout: 8000 });
  await type(page, 3);
  await expect(page.locator("[data-text] > span[data-m='1']")).toHaveCount(3);
});

test("the key to press stays lit while the user types and brushes the mouse, and not while a control has the focus", async ({
  page,
}) => {
  await open(page, "practice");
  const lit = page.locator(".cap.now");
  await expect(lit).toHaveCount(1);
  for (let i = 0; i < 4; i++) {
    await type(page, 1);
    await page.mouse.move(300 + i, 300);
    await expect(lit).toHaveCount(1);
  }
  await page.waitForTimeout(600);
  // on a control the focus has the page's one ring, so no key is lit
  await page.keyboard.press("Shift+Tab");
  await expect(page.locator("button:focus-visible")).toHaveCount(1);
  await expect(lit).toHaveCount(0);
});
