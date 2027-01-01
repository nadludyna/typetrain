// The frame of the page (header, footer, messages) in every window, and what a hammered shortcut or button leaves on the
// screen.

import { expect, type Page, test } from "@playwright/test";
import { en } from "../src/core/texts/en.ts";
import { full } from "./full.ts";
import {
  AT_END,
  bring,
  foot,
  keep,
  letters,
  options,
  result,
  set,
  open as show,
  typeRound,
  untyped,
  wordsEnd,
} from "./page.ts";

/** open opens a mode on the demo's rounds and waits until the next change may come at once. */
async function open(page: Page, screen: "basics" | "learn" | "practice", kept: Record<string, unknown> = {}) {
  await show(page, screen, kept);
  await ready(page);
}

/** noWords leaves the page without the words after a round's first ones; the page says so once it asks for them. */
const noWords = (page: Page) =>
  page.route("**/api/*/portion*", (route) =>
    route.request().postDataJSON().start
      ? route.continue()
      : route.fulfill({ status: 500, json: { error: "internal error" } }),
  );

/** askWords types a new round until the page has asked for its next words, and says that they do not come. */
async function askWords(page: Page) {
  await page.reload();
  await expect(letters(page).first()).toBeVisible();
  const message = page.getByText("No connection to the server");
  for (let n = 0; n < 60 && !(await message.count()); n++)
    await page.keyboard.type((await untyped(page)).slice(0, 4), { delay: 40 });
  await expect(message).toBeVisible();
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

test("a screen that fades out looks as it did: nothing in it moves, shrinks or changes its colour", async ({
  page,
}) => {
  await page.goto("/");
  await bring(page);
  for (const [what, kept, key] of [
    ["the end of Basics", { screen: "basics", ...AT_END }, "Alt+2"],
    ["a step of Basics", { screen: "basics", basics: { step: "ladder", round: 0, done: ["hands"] } }, "Alt+3"],
    ["Learn", { screen: "learn" }, "Alt+1"],
    ["Reinforce", { screen: "practice" }, "Alt+2"],
  ] as const) {
    await set(page, { checkedIn: true, ...kept });
    await page.reload();
    await ready(page);
    await page.waitForTimeout(700);
    await page.evaluate(() => {
      const main = document.querySelector("main > .stack");
      const look = (root: Element) =>
        [...root.querySelectorAll("*")].map((el) => {
          const { left, top, width, height } = el.getBoundingClientRect();
          const { color, backgroundColor, fill, opacity } = getComputedStyle(el);
          const place = [left, top, width, height].map(Math.round).join(",");
          return `${el.tagName} ${el.getAttribute("class")} ${place} ${color} ${backgroundColor} ${fill} ${opacity}`;
        });
      const screen = main?.querySelector(":scope > .scrolls");
      const w = window as unknown as { was: string[]; faded?: string[] };
      w.was = screen ? look(screen) : [];
      w.faded = undefined;
      new MutationObserver(() => {
        const copy = main?.querySelector(":scope > .picture > .scrolls");
        if (copy) w.faded ??= look(copy);
      }).observe(main ?? document, { childList: true });
    });
    await page.keyboard.press(key);
    await expect.poll(() => page.evaluate(() => "faded" in window && !!window.faded), what).toBe(true);
    const [was, faded] = await page.evaluate(() => {
      const w = window as unknown as { was: string[]; faded: string[] };
      return [w.was, w.faded];
    });
    expect(was.length, what).toBeGreaterThan(5);
    expect(faded, what).toEqual(was);
  }
});

const SCREEN = "document.querySelector('main > .stack > :not(.picture):not(.under)')";

test("the modes' keys hammered: the screen changes twice a second at most, and the last key wins", async ({ page }) => {
  await open(page, "learn");
  const changes = await watch(page, SCREEN);
  for (let i = 0; i < 30; i++) {
    await page.keyboard.press(`Alt+${(i % 3) + 1}`);
    await page.waitForTimeout(40);
  }
  await expect(page.getByRole("button", { name: "Reinforce", exact: true })).toHaveAttribute("aria-current", "page");
  await expect(options(page)).toBeVisible();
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
  const modes = await watch(page, "document.querySelector('header [aria-current]')?.textContent"); // the one marked open
  await hammer(Array.from({ length: 24 }, (_, i) => ["Alt+1", "Alt+3", "Alt+2"][i % 3] ?? ""));
  await expect(page.getByRole("button", { name: "Learn", exact: true })).toHaveAttribute("aria-current", "page");
  await clean(page);
  twiceASecond(await modes());
});

test("the panel of the reset hammered comes and goes twice a second at most, and takes no click once closed", async ({
  page,
}) => {
  await open(page, "practice");
  const panel = page.locator("#reset");
  const changes = await watch(page, "!!document.querySelector('#reset')");
  const button = foot(page);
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
  await expect(panel.getByRole("button", { name: "Reset all" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(panel).toHaveCount(0);
  twiceASecond(await changes());
});

test("the board stays in sight and in place from Basics to a mode whose first text is slow", async ({ page }) => {
  await page.route("**/portion", async (route) => {
    await new Promise((done) => setTimeout(done, 400));
    await route.continue();
  });
  await keep(page, { checkedIn: true });
  await page.goto("/");
  await ready(page);
  const seen = await boardSeen(page);
  await page.keyboard.press("Alt+2");
  await expect(letters(page).first()).toBeVisible();
  await page.waitForTimeout(300);
  expect(await seen()).toEqual({ opacity: 1, tops: 1 });
});

test("the theme hammered: every click counts, and it changes twice a second at most", async ({ page }) => {
  await open(page, "practice", { theme: "dark" });
  const hammer = async (times: number, name: RegExp) => {
    const box = await page.getByRole("button", { name }).boundingBox();
    for (let i = 0; i < times; i++) {
      await page.mouse.click((box?.x ?? 0) + (box?.width ?? 0) / 2, (box?.y ?? 0) + (box?.height ?? 0) / 2);
      await page.waitForTimeout(40);
    }
    await page.waitForTimeout(1100); // the last change has come
  };
  const changes = await watch(page, "document.documentElement.dataset.theme");
  // the clicks that fall into the picture the browser animates count too: an odd number is the other theme
  await hammer(15, /theme/i);
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  twiceASecond(await changes());
  await clean(page);
});

test("Enter hammered at a round's end begins one round", async ({ page }) => {
  await wordsEnd(page);
  await open(page, "learn", {});
  await typeRound(page);
  const changes = await watch(page, "document.querySelector('[data-text]').textContent");
  for (let i = 0; i < 40; i++) {
    await page.keyboard.press("Enter");
    await page.waitForTimeout(40);
  }
  await expect(result(page)).toHaveCount(0);
  expect((await changes()).count).toBeLessThanOrEqual(1);
});

for (const width of [
  1366,
  1000,
  968, // one row, the narrowest with all its words
  911, // 1366 px at 150 %
  780,
  768,
  700,
  640, // one row, at its narrowest
  512, // two rows, the narrowest with the words of the buttons
  500, // as narrow as Chrome's window gets
  480, // 1920 px at 400 %
  384, // 1536 px at 400 %
  342, // 1366 px at 400 %
])
  test(`the buttons of the header and the footer keep their slots on every screen, ${width} px${full(![1366, 968, 500].includes(width))}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 768 });
    await open(page, "practice");
    const slots = () =>
      page.evaluate(() =>
        [...document.querySelectorAll(":is(header, footer) :is(a, button)")]
          .map((el) => el.getBoundingClientRect())
          .map((r) => `${Math.round(r.left)},${Math.round(r.top)}`)
          .join(" "),
      );
    const place = await slots();
    for (const [key, what] of [
      ["Alt+1", "Basics"],
      ["Alt+2", "Learn"],
    ] as const) {
      await page.keyboard.press(key);
      await page.waitForTimeout(600);
      expect(await slots(), what).toBe(place);
    }
    expect((await page.request.post("/api/reset")).ok()).toBe(true);
    await page.reload();
    await ready(page);
    expect(await slots(), "before any round").toBe(place);
  });

test("the site's controls have one place and are in sight, in every window @full", async ({ page }) => {
  await open(page, "practice");
  /** seen: the names of what can be clicked in a part of the page, from left to right */
  const seen = (part: string) =>
    page.evaluate(
      (q) =>
        [...document.querySelectorAll(`${q} :is(a, button)`)]
          .filter((el) => el.checkVisibility({ visibilityProperty: true, opacityProperty: true }))
          .map((el) => ({ name: el.getAttribute("aria-label") ?? el.textContent, at: el.getBoundingClientRect() }))
          .filter(({ at }) => at.top >= 0 && at.left >= 0 && at.bottom <= innerHeight && at.right <= innerWidth)
          .map(({ name }) => name),
      part,
    );
  for (const [width, height] of [
    [1366, 768],
    [500, 900],
    [1366, 440], // low, with small keys
  ] as const) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(600);
    const at = `${width}×${height}`;
    expect((await seen("header")).at(-1), at).toBe("Light theme");
    const keys = page.getByRole("contentinfo").locator("kbd").first();
    await expect(keys, at).toBeVisible({ visible: width >= 640 }); // a narrow window has no room for them
    expect(await seen("footer"), at).toEqual([en["page.github"], en["data.resetButton"]]);
  }
});

test("a message in a narrow window stays off the text over it", async ({ page }) => {
  await page.route("**/results", () => {}); // the round's end is never saved, so the line says that it is being saved
  await show(page, "learn", {});
  const message = page.locator("[data-way] p");
  for (let n = 0; n < 20 && !(await message.count()); n++) {
    await page.keyboard.type(await untyped(page)); // the last words of a round come while it is typed
    await page.waitForTimeout(100);
  }
  await expect(message).toBeVisible();
  for (const [width, height] of [
    [320, 256], // 1280×1024 at 400 %
    [500, 900],
    [480, 270],
  ] as const) {
    await page.setViewportSize({ width, height });
    const room = async () => {
      const [said, text] = [await message.boundingBox(), await page.locator("[data-text-window]").boundingBox()];
      return said && text ? said.y - text.y - text.height : Number.NaN;
    };
    await expect.poll(room, `${width} px`).toBeGreaterThanOrEqual(-6);
  }
  await page.setViewportSize({ width: 1366, height: 820 });
});

test("the row over the text has one place and never touches the text, in every window @full", async ({ page }) => {
  test.slow(); // every width and screen
  for (const screen of ["learn", "practice"] as const) {
    await open(page, screen);
    for (const [width, height] of [
      [320, 256], // 1280×1024 at 400 %
      [342, 384],
      [500, 900],
      [640, 360],
      [683, 384],
      [768, 1024],
      [840, 600], // one line, at its narrowest
      [911, 433],
      [1366, 480],
      [1366, 768],
      [1920, 1080],
    ] as const) {
      await page.setViewportSize({ width, height });
      await page.waitForTimeout(150);
      // the room from the end of what is on the row to the text's first line
      const at = await page.evaluate(() => {
        const row = document.querySelector("[data-standing], [data-letters]");
        const text = document.querySelector("[data-text]")?.getBoundingClientRect();
        const parts = [...(row?.querySelectorAll("*") ?? [])].map((el) => el.getBoundingClientRect());
        const last = Math.max(...parts.map((r) => r.bottom));
        return { room: (text?.top ?? 0) - last, sideways: Math.max(...parts.map((r) => r.right)) - innerWidth };
      });
      const where = `${screen} at ${width}×${height}`;
      expect.soft(at.room, where).toBeGreaterThanOrEqual(0);
      expect.soft(at.sideways, where).toBeLessThanOrEqual(0);
    }
  }
});

test("the header and the footer stay as they are while typing", async ({ page }) => {
  await open(page, "learn");
  const parts = [page.getByRole("banner"), page.getByRole("contentinfo")];
  await page.waitForTimeout(700);
  const before = await Promise.all(parts.map((part) => part.screenshot()));
  await type(page, 3);
  await page.waitForTimeout(700); // the page has had its turn to change
  for (const [i, part] of parts.entries()) {
    await expect(part).toBeInViewport({ ratio: 1 });
    expect((await part.screenshot()).equals(before[i] ?? Buffer.of()), `part ${i}`).toBe(true);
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

test("the site's name is in the header of every window, whole and beside nothing it touches, and its sign on no page @full", async ({
  page,
}) => {
  await open(page, "learn");
  for (const width of [320, 342, 384, 480, 560, 640, 660, 683, 720, 768, 800, 1024, 1536]) {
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
    const at = `${width} px`;
    expect.soft(wide, at).toBe(width);
    expect.soft(name.height, at).toBeGreaterThanOrEqual(23);
    expect.soft(name.width / name.height, `${at}: not squeezed`).toBeCloseTo(142.82 / 34, 1);
    expect.soft(near, `${at}: buttons on the name`).toBe(0);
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
    [500, 900],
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

test("the page opens as one: the board comes with the header, and nothing scrolls", async ({ page }) => {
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
        seen.push([
          ...["header", "[data-board] .place"].map((s) => there(document.querySelector(s))),
          scrollHeight - clientHeight,
        ]);
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
    Object.assign(window, { seen });
  });
  await show(page, "learn", {});
  await expect(page.locator("[data-board] .place")).toHaveCSS("visibility", "visible");
  await page.waitForTimeout(500);
  const parts = await page.evaluate(() => (window as unknown as { seen: number[][] }).seen);
  expect(parts.filter(([header = 0, board = 0]) => Math.abs(header - board) > 0.05)).toEqual([]);
  expect(parts.filter(([, , over = 0]) => over > 0)).toEqual([]);
});

test("a window too small for the whole page opens at its top: nothing scrolls it as the page comes", async ({
  page,
}) => {
  await page.setViewportSize({ width: 333, height: 400 });
  await open(page, "basics");
  expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBeGreaterThan(400);
  expect(await page.evaluate(() => scrollY)).toBe(0);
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
    await page.setViewportSize({ width: 375, height: 1292 }); // beside another app: too narrow to type, another screen
    await page.waitForTimeout(400);
    await page.setViewportSize({ width: 1024, height: 1292 });
    await expect(page.locator(".board")).toBeVisible();
    await page.waitForTimeout(700);
    expect(await past()).toBe(0);
  });
});

test("no window scrolls sideways or cuts a control, from 320 to 2560 px", async ({ page }) => {
  test.slow(); // every width and screen
  for (const screen of ["practice", "learn"] as const) {
    await open(page, screen);
    for (const [width, height] of [
      [320, 256], // 1280×1024 at 400 %
      [342, 192], // a laptop at 400 % zoom
      [360, 225], // 1440×900 at 400 %
      [500, 900], // as narrow as Chrome's window gets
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
      expect(off, `${screen} at ${width}×${height}`).toEqual([]);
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
    await page.reload();
    await expect(letters(page).first()).toBeVisible();
    await page.waitForTimeout(700);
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

test("a short window gives up some air, and a shorter one shows the same page smaller, whole", async ({ page }) => {
  await open(page, "practice");
  const at = async (height: number) => {
    await page.setViewportSize({ width: 1366, height });
    await page.waitForTimeout(200);
    return page.evaluate(() => {
      const box = document.querySelector("[data-text-window]");
      const board = document.querySelector(".board")?.getBoundingClientRect();
      const line = document.querySelector("[data-pace]")?.getBoundingClientRect();
      return {
        lines: box ? Math.round(box.clientHeight / parseFloat(getComputedStyle(box).lineHeight)) : 0,
        board: Math.round(board?.height ?? 0),
        air: (board?.top ?? 0) - (line?.bottom ?? 0),
        edges: Math.round((board?.left ?? 0) - (box?.closest("[data-text-block]")?.getBoundingClientRect().left ?? 99)),
        whole: document.documentElement.scrollHeight <= innerHeight,
      };
    });
  };
  const full = await at(768);
  expect(full).toMatchObject({ lines: 3, whole: true });
  const small = await at(660);
  expect(small).toMatchObject({ lines: 3, board: full.board, whole: true });
  expect(small.air).toBeGreaterThanOrEqual(24);
  for (const height of [645, 600, 480, 330, 166]) {
    const low = await at(height);
    // the letters are larger in it, so two lines fill the place of three
    expect(low, `${height}`).toMatchObject({ lines: height > 565 ? 3 : 2, whole: true, edges: 0 });
    expect(low.board / full.board, `the board at ${height}`).toBeCloseTo(height / 656, 1);
    expect(low.air / low.board, `the air at ${height}`).toBeCloseTo(small.air / small.board, 1);
  }
});

test("every screen is in the window whole at every zoom: nothing scrolls, nothing is cut off", async ({ page }) => {
  test.slow(); // three screens at sixteen sizes
  await open(page, "learn");
  for (const mode of ["Alt+1", "Alt+2", "Alt+3"]) {
    await page.keyboard.press(mode);
    for (const [width, height] of [
      [1920, 950],
      [1536, 730],
      [1366, 650],
      [1280, 577],
      [1097, 520],
      [960, 520],
      [911, 433],
      [853, 480],
      [768, 432],
      [720, 390],
      [683, 384],
      [683, 325],
      [640, 360],
      [512, 221],
      [384, 166],
      [307, 133], // 500 %
    ] as const) {
      await page.setViewportSize({ width, height });
      const of = `${mode}, ${width}×${height}`;
      await expect
        .poll(
          () =>
            page.evaluate(() => {
              const { scrollHeight, scrollWidth } = document.documentElement;
              return [scrollHeight - innerHeight, scrollWidth - innerWidth];
            }),
          { message: of },
        )
        .toEqual([0, 0]);
      await expect(page.getByRole("contentinfo"), of).toBeInViewport({ ratio: 1 });
    }
  }
});

/** below names what the page shows under the board, but for the footer: a word, a link or a control. */
const below = (page: Page) =>
  page.evaluate(() => {
    const edge = document.querySelector("[data-board]")?.getBoundingClientRect().bottom ?? 0;
    const said = (el: Element) =>
      [...el.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && n.textContent?.trim());
    return [...document.querySelectorAll("body *")]
      .filter((el) => el.checkVisibility({ visibilityProperty: true, opacityProperty: true }))
      .filter((el) => (el.matches("a, button") || said(el)) && !el.closest("footer"))
      .filter((el) => el.getBoundingClientRect().bottom > edge + 1)
      .map((el) => el.getAttribute("aria-label") ?? el.textContent);
  });

test("nothing but the footer stands under the board: no hint, no button, no message", async ({ page }) => {
  test.slow(); // the first words of a round in three windows
  await open(page, "practice");
  await noWords(page);
  for (const [width, height] of [
    [1366, 768],
    [1320, 660],
    [1920, 1080],
  ] as const) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(700);
    expect(await below(page), `a round at ${width}`).toEqual([]);
    await askWords(page);
    await page.waitForTimeout(300);
    expect(await below(page), `with a message, at ${width}`).toEqual([]);
  }
});

test("a message stands over the board and covers no letter, no option, no key and none of the header and the footer @full", async ({
  page,
}) => {
  test.slow(); // the first words of a round in ten windows
  await open(page, "practice");
  await noWords(page);
  const message = page.getByText("No connection to the server");
  const covered = () =>
    message.evaluate((el) => {
      const at = el.getBoundingClientRect();
      if (at.top < 0 || at.bottom > innerHeight) return ["the message is out of sight"];
      const lines = document.querySelector("[data-text-window]")?.getBoundingClientRect().bottom ?? 0;
      return [
        ...document.querySelectorAll(
          "[data-text] > span[data-m], [data-standing] > *, [data-letters] li, .path .key, .board :is(.cap, .plate), :is(header, footer) :is(a, button)",
        ),
      ]
        .filter((part) => part.checkVisibility({ visibilityProperty: true, opacityProperty: true }))
        .filter((part) => {
          const r = part.getBoundingClientRect();
          if (part.matches("[data-m]") && r.top >= lines - 2) return false; // a line that is not shown yet, but for the rounding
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
    await askWords(page);
    await page.waitForTimeout(300);
    expect(await covered(), `a round at ${width}×${height}`).toEqual([]);
  }
  await page.setViewportSize({ width: 768, height: 1024 });
  await askWords(page);
  await page.keyboard.press("Alt+1"); // in Basics it stands over the keys of the exercise
  await expect(page.locator(".path")).toBeVisible();
  await page.waitForTimeout(600);
  expect(await covered(), "Basics").toEqual([]);
  await page.keyboard.press("Alt+3");
  await page.waitForTimeout(600);
  // the server is back, and the words asked for come: the message is no longer true
  await page.unroute("**/api/*/portion*");
  await type(page, 60);
  await expect(message).toHaveCount(0);
});

test("a message is in sight wherever a window too low for the page is scrolled to", async ({ page }) => {
  await page.setViewportSize({ width: 683, height: 384 });
  await open(page, "practice");
  await noWords(page);
  await askWords(page);
  const message = page.getByText("No connection to the server");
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
  await page.setViewportSize({ width: 500, height: 900 });
  await open(page, "practice");
  const tip = page.getByRole("tooltip");
  for (const control of [
    page.getByRole("button", { name: /theme$/ }),
    page.getByRole("link", { name: en["page.github"] }),
  ]) {
    await control.focus();
    await expect(control).toHaveAccessibleDescription(/./); // its own tip, not the one before on its way out
    await expect(tip).toHaveCSS("opacity", "1");
    const box = await tip.boundingBox();
    expect(box?.x).toBeGreaterThanOrEqual(0);
    expect(box?.y).toBeGreaterThanOrEqual(0);
    expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(500);
    expect((box?.y ?? 0) + (box?.height ?? 0)).toBeLessThanOrEqual(900);
  }
  await page.keyboard.press("Escape");
  await expect(tip).toHaveCount(0);
});

test("the panel of the reset is inside every window", async ({ page }) => {
  await open(page, "practice");
  for (const [width, height] of [
    [333, 640], // a narrow window at 150 % zoom
    [683, 400],
    [1366, 768],
  ] as const) {
    await page.setViewportSize({ width, height });
    await page.locator("[data-reset] button").first().click();
    const shown = page.getByRole("dialog");
    await expect(shown).toBeVisible();
    await page.waitForTimeout(600); // it has come in, and may change again
    const box = await shown.boundingBox();
    expect(box?.x, `at ${width} px`).toBeGreaterThanOrEqual(0);
    expect(box?.y, `at ${width} px`).toBeGreaterThanOrEqual(0);
    expect((box?.x ?? 0) + (box?.width ?? 0), `at ${width} px`).toBeLessThanOrEqual(width);
    expect((box?.y ?? 0) + (box?.height ?? 0), `at ${width} px`).toBeLessThanOrEqual(height);
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
  }
});

test("in forced colours the open mode is still marked", async ({ page }) => {
  await page.emulateMedia({ forcedColors: "active" });
  await open(page, "practice");
  const fill = (name: string) =>
    page.getByRole("button", { name, exact: true }).evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(await fill("Reinforce")).not.toBe(await fill("Learn"));
  // the word of the open mode can be read on its mark
  const mode = page.getByRole("button", { name: "Reinforce", exact: true });
  expect(await fill("Reinforce")).not.toBe(await mode.evaluate((el) => getComputedStyle(el).color));
});

/** type types the next letters of the text, as many as asked or to the end of the round. */
async function type(page: Page, most = Number.POSITIVE_INFINITY) {
  for (let n = 0; n < most; ) {
    const left = await untyped(page);
    await page.keyboard.type(left.slice(0, most - n), { delay: 40 }); // the server turns down a faster round
    n += left.length;
    if (await result(page).count()) return;
    await page.waitForTimeout(300); // the next words, or the round's numbers, come
  }
}

test("the browser's font size makes the whole page bigger", async ({ page }) => {
  await page.setViewportSize({ width: 1390, height: 1140 }); // room for it
  await open(page, "practice");
  // the site's name is a drawing: the width of a word depends on how the machine draws its letters at each size
  const height = () =>
    page
      .locator("header a svg")
      .first()
      .evaluate((el) => el.getBoundingClientRect().height);
  const usual = await height();
  const client = await page.context().newCDPSession(page);
  await client.send("Page.setFontSizes", { fontSizes: { standard: 24 } });
  await page.reload();
  await ready(page);
  expect(await height()).toBeCloseTo(usual * 1.5, 0);
  // and in a window without that room the page is whole all the same
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.waitForTimeout(200);
  expect(await page.evaluate(() => document.documentElement.scrollHeight - innerHeight)).toBe(0);
  const text = await page.locator("[data-text-window]").boundingBox();
  const board = await page.locator(".board").boundingBox();
  expect((board?.y ?? 0) + (board?.height ?? 0) - (text?.y ?? 0)).toBeLessThanOrEqual(page.viewportSize()?.height ?? 0);
});

test("a server that was away is asked again: the page and the next text come by themselves", async ({ page }) => {
  await open(page, "practice");
  let away = true;
  await page.route("**/api/**", (route) => (away ? route.abort() : route.continue()));
  await page.reload();
  await expect(page.getByText("No connection to the server")).toBeVisible();
  away = false;
  await expect(page.locator(".board")).toBeVisible({ timeout: 8000 });
  await expect(options(page).locator("[data-level]")).toBeVisible();
  await expect(page.locator("[data-text] > span").first()).toBeVisible();
  await expect(page.getByText("No connection to the server")).toHaveCount(0); // no longer true, so it does not wait for a key
  // the same for a next round that did not come
  await wordsEnd(page);
  await typeRound(page);
  await page.waitForTimeout(550);
  await page.unroute("**/portion");
  away = true;
  await page.keyboard.press("Enter");
  await page.waitForTimeout(700);
  away = false;
  await expect(result(page)).toHaveCount(0, { timeout: 8000 });
  await expect(letters(page).first()).toBeVisible();
  await type(page, 3);
  await expect(page.locator("[data-text] > span[data-m='1']")).toHaveCount(3);
});

test("the key to press stays lit while the user types and brushes the mouse, and not while a control has the focus", async ({
  page,
}) => {
  await open(page, "learn", {}, ""); // its letters are new, so the key is lit all the time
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
  await expect(page.locator(":is(a, button):focus-visible")).toHaveCount(1);
  await expect(lit).toHaveCount(0);
});

test("the frame around the text is as wide as the board, and the words of the level end at its right edge", async ({
  page,
}) => {
  for (const mode of ["practice", "learn"] as const) {
    await open(page, mode);
    const at = await page.evaluate(() => {
      const box = (query: string) => document.querySelector(query)?.getBoundingClientRect();
      const text = box("[data-text-window]");
      const [frame, board, words] = [box(".framed"), box(".board"), box("[data-standing] .words")];
      if (!text || !frame || !board) return null;
      return {
        left: Math.abs(frame.left - board.left) < 1,
        right: Math.abs(frame.right - board.right) < 1,
        air: text.left > frame.left && text.right < frame.right,
        words: !words || Math.abs(words.right - frame.right) < 1,
      };
    });
    expect(at, mode).toEqual({ left: true, right: true, air: true, words: true });
  }
});

test("the letter of Learn has its finger's colour when the colours come after the text", async ({ page }) => {
  await page.route("**/api/layout*", async (route) => {
    await page.waitForResponse("**/api/learn/portion*");
    await new Promise((resolve) => setTimeout(resolve, 200));
    await route.continue();
  });
  await open(page, "learn");
  const letter = page.locator("[data-text] > span.aim").first();
  await expect(letter).toBeVisible();
  const colours = await letter.evaluate((el) => [el, el.parentElement].map((x) => x && getComputedStyle(x).color));
  expect(new Set(colours).size, `${colours}`).toBe(2);
});
