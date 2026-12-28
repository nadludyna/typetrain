// The board as it is seen: its colours and marks in both themes, its size when the page is zoomed, and how often a key
// changes its brightness.

import { expect, type Page, test } from "@playwright/test";
import { asked, choice, demo, exercise, open, STEPS, still, untyped } from "./page.ts";

/** contrast gives the contrast of colours written as CSS, each a colour and what is under it, from the top down. */
const contrast = (page: Page, pairs: Record<string, [string, string]>) =>
  page.evaluate((all) => {
    const ctx = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
    const probe = document.querySelector(".board .cap.open") ?? document.body;
    const lum = (css: string) => {
      const el = probe.appendChild(document.createElement("i"));
      el.style.color = css;
      if (!ctx) return Number.NaN;
      ctx.fillStyle = getComputedStyle(el).color;
      el.remove();
      ctx.fillRect(0, 0, 1, 1);
      const [r = 0, g = 0, b = 0] = [...ctx.getImageData(0, 0, 1, 1).data].map((v) =>
        v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4,
      );
      return 0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05;
    };
    return Object.fromEntries(
      Object.entries(all).map(([name, [a, b]]) => [name, Math.max(lum(a), lum(b)) / Math.min(lum(a), lum(b))]),
    );
  }, pairs);

/** unreadable lists the keys whose letter, or the space bar's count, is under `least`:1 on what is drawn under it, as
 * they are now: the tray and over it the key, dimmed or not. */
function unreadable(least: number): string[] {
  const ctx = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  if (!ctx) return ["no canvas"];
  const lum = (layers: [string, number][]) => {
    for (const [css, alpha] of layers) {
      ctx.globalAlpha = alpha;
      ctx.fillStyle = css;
      ctx.fillRect(0, 0, 1, 1);
    }
    const [r = 0, g = 0, b = 0] = [...ctx.getImageData(0, 0, 1, 1).data].map((v) =>
      v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4,
    );
    return 0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05;
  };
  /** the opacity an element is seen at, with that of its parents */
  const seen = (el: Element) => {
    let all = 1;
    for (let at: Element | null = el; at; at = at.parentElement) all *= Number(getComputedStyle(at).opacity);
    return all;
  };
  const out: string[] = [];
  for (const key of document.querySelectorAll<HTMLElement>(".board [data-key]")) {
    const [face, legend] = [".face", ".legend"].map((s) => key.querySelector(s));
    if (!face || !legend) continue;
    const tray = getComputedStyle(key.closest(".board") as Element).backgroundColor;
    const under: [string, number][] = [
      [tray, 1],
      [getComputedStyle(face).backgroundColor, seen(face)],
    ];
    const [ink, paper] = [lum([...under, [getComputedStyle(legend).color, seen(legend)]]), lum(under)];
    const ratio = Math.max(ink, paper) / Math.min(ink, paper);
    if (ratio < least) out.push(`${key.dataset.key}: ${ratio.toFixed(1)}`);
  }
  return out;
}

for (const theme of ["dark", "light"]) {
  test(`while typing every key is readable, the count too, and the lit key alone is whole in a colour, ${theme}`, async ({
    page,
  }) => {
    for (const screen of ["learn", "practice"] as const) {
      await open(page, screen, { theme }, screen === "learn" ? "" : demo()); // no key has left, then all have
      const lit = page.locator(".cap.now");
      await expect(lit).toHaveCount(1);
      // the key to press is as bright as no other: hue is not its only sign
      const light = (of: string) =>
        page.locator(of).evaluateAll((all) =>
          all.map((el) => {
            const ctx = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
            if (!ctx) return Number.NaN;
            ctx.fillStyle = getComputedStyle(el).backgroundColor;
            ctx.fillRect(0, 0, 1, 1);
            const [r = 0, g = 0, b = 0] = ctx.getImageData(0, 0, 1, 1).data;
            return 0.2126 * r + 0.7152 * g + 0.0722 * b;
          }),
        );
      await still(page);
      const [mark = 0] = await light(".board .cap.now > .face");
      const others = await light(".board [data-key]:not(.now) > .face");
      expect(Math.min(...others.map((one) => Math.abs(one - mark))), screen).toBeGreaterThan(30);
      await page.keyboard.type((await untyped(page)).slice(0, 8), { delay: 60 });
      await still(page);
      expect(await page.evaluate(unreadable, 4.5), screen).toEqual([]);
    }
  });

  test(`the marks of the board and the stats' chart stand out, ${theme}`, async ({ page }) => {
    await open(page, "learn", { theme });
    await page.keyboard.press("Backquote");
    const behind = page.locator("[data-plot] path").first();
    await expect(behind).toBeVisible();
    const drawn = await behind.evaluate((el) => getComputedStyle(el).stroke);
    const dashes = await page
      .locator(".cap.ahead > .edge rect")
      .evaluate((el) => [getComputedStyle(el).stroke, getComputedStyle(el).opacity]);
    expect(dashes[1]).toBe("1");
    // a key's line touches its rail, the key over it and the tray under it. One key of each finger, as their colours differ
    const lines = await page.locator(".board .cap.open").evaluateAll((all) =>
      all.flatMap((key): [string, [string, string]][] => {
        const finger = getComputedStyle(key).getPropertyValue("--c");
        const [line = "", rail = "", face = ""] = [".rail i", ".rail", ".face"].map(
          (s) => getComputedStyle(key.querySelector(s) ?? key).backgroundColor,
        );
        return [
          [`the line of ${finger} on its rail`, [line, rail]],
          [`the line of ${finger} under its key`, [line, face]],
          [`the line of ${finger} on the tray`, [line, "var(--tray)"]],
        ];
      }),
    );
    expect(new Set(lines.map(([name]) => name)).size).toBe(4 * 3);
    // the space bar's face, at rest and as the key to press
    const bars = await page.locator(".board .cap.across").evaluate((el) => {
      const line = getComputedStyle(el.querySelector(".way i") ?? el).backgroundColor;
      const [face = "", lit = ""] = ["--key", "--lit"].map((of) => getComputedStyle(el).getPropertyValue(of));
      return { line, face, lit };
    });
    const found = await contrast(page, {
      ...Object.fromEntries(lines),
      "the edge of the key that opens next": [dashes[0] ?? "", "var(--tray)"],
      "the line on the space bar": [bars.line, bars.face],
      "the line on the lit space bar": [bars.line, bars.lit],
      "the caret": ["var(--accent-line)", "var(--paper)"],
      "the text to type": ["var(--muted)", "var(--paper)"],
      "the rounds behind the mean": [drawn, "var(--paper)"],
    });
    for (const [name, ratio] of Object.entries(found)) expect.soft(ratio, name).toBeGreaterThanOrEqual(2.99);
  });

  test(`more contrast asked for in the system gives stronger quiet texts and edges, ${theme}`, async ({ page }) => {
    await open(page, "learn", { theme });
    const read = () =>
      contrast(page, {
        sub: ["var(--sub)", "var(--paper)"],
        faint: ["var(--faint)", "var(--paper)"],
        muted: ["var(--muted)", "var(--paper)"],
        closed: ["var(--key-off)", "var(--key)"],
        ghost: ["var(--ghost)", "var(--paper)"],
        line: ["var(--accent-line)", "var(--paper)"],
      });
    const usual = await read();
    await page.emulateMedia({ contrast: "more" });
    const more = await read();
    for (const [name, ratio] of Object.entries(more)) {
      if (theme === "light" || name !== "line") expect.soft(ratio, name).toBeGreaterThan(usual[name] ?? 0); // the yellow is as light as it can be
      expect.soft(ratio, name).toBeGreaterThanOrEqual(name === "ghost" ? 3 : 7);
    }
  });
}

test("one key lights at most twice a second and moves at most once, however fast it is pressed", async ({ page }) => {
  await open(page, "basics");
  await still(page);
  await page.evaluate(() => {
    const w = window as unknown as { times: Record<string, number[]> };
    w.times = {};
    const note = (what: string, el: Element | null) => {
      const key = `${what} ${el?.closest<HTMLElement>("[data-key]")?.dataset.key}`;
      w.times[key] = [...(w.times[key] ?? []), performance.now()];
    };
    const animate = Element.prototype.animate;
    Element.prototype.animate = function (...args) {
      if (this.classList.contains("face")) note("moved", this);
      return animate.apply(this, args);
    };
    let was: Element | null = null;
    const board = document.querySelector(".board");
    if (!board) return;
    new MutationObserver(() => {
      const now = board.querySelector(".cap.now");
      if (now && now !== was) note("lit", now);
      was = now;
    }).observe(board, { subtree: true, attributeFilter: ["class"] });
  });
  const start = Date.now();
  // at this speed all of Basics takes about as long, and the mini-games after it have no exercise to type
  while (Date.now() - start < 3200 && (await exercise(page).count())) {
    for (const ch of await asked(page)) await page.keyboard.press(ch === " " ? "Space" : ch);
  }
  const times = await page.evaluate(() => (window as unknown as { times: Record<string, number[]> }).times);
  for (const what of ["lit", "moved"]) {
    const gaps = Object.entries(times)
      .filter(([key]) => key.startsWith(what))
      .flatMap(([, at]) => at.slice(1).map((t, i) => t - (at[i] ?? 0)));
    expect(gaps.length, what).toBeGreaterThan(0);
    expect(Math.min(...gaps), what).toBeGreaterThan(what === "lit" ? 450 : 950);
  }
});

test("a key with no time yet says so, and the arrow keys stop at it", async ({ page }) => {
  await open(page, "practice", { level: 2 }, "");
  const key = page.locator('[data-key="q"]');
  await expect(key).toHaveAccessibleName("Q: not timed yet.");
  await page.locator('[data-key="w"]').focus();
  await page.keyboard.press("ArrowLeft");
  await expect(key).toBeFocused();
});

test("every letter typed in Practice sets off on its key, one that only begins words too", async ({ page }) => {
  await open(page, "practice", { level: 1 }, "");
  // just and quite are the common words with j and q: a letter there is timed with the reading of the word in it
  const words = "just quite just the other five just";
  const first = "very"; // the first press of a round has no time at all
  const typed = `${first} ${words}`;
  const keys = [...typed].map((char, i) => ({ char, errors: 0, ms: i ? (typed[i - 1] === " " ? 260 : 180) : 0 }));
  const data = { id: "r-j", keys, wpm: 60, accuracy: 100, perSecond: [5, 5, 5, 5], length: "words-30", level: 1 };
  expect((await page.request.post("/api/practice/results", { data })).ok()).toBe(true);
  await page.reload();
  const key = (k: string) => page.locator(`.board [data-key="${k}"]`);
  await expect.poll(async () => Number(await key("u").getAttribute("data-fill"))).toBeGreaterThan(0);
  for (const k of new Set(typed.replaceAll(" ", "")))
    expect(Number(await key(k).getAttribute("data-fill")), k).toBeGreaterThan(0.1);
  // no word of the top 200 has a z: its key is not in play, and says so
  await expect(key("z")).toHaveAccessibleName("Z: not in the 200 most common words.");
  await expect(key("z")).not.toHaveAttribute("data-fill");
});

test("one thing is marked at a time: with the focus on a control no key is lit until the next letter", async ({
  page,
}) => {
  await open(page, "learn");
  const lit = page.locator("[data-key].now");
  await expect(lit).toHaveCount(1);
  await page.keyboard.press("Shift+Tab");
  await expect(page.locator(":focus-visible")).toHaveCount(1);
  await expect(lit).toHaveCount(0);
  await page.keyboard.press((await untyped(page))[0] ?? "a");
  await expect(page.locator(":focus-visible")).toHaveCount(0);
  await expect(lit).toHaveCount(1);
});

test("a mistake on the last round's line has a form of its own, and the marks stay in forced colours", async ({
  page,
}) => {
  await open(page, "practice");
  const wrong = (await untyped(page))[1] === "x" ? "z" : "x";
  for (let n = 0; !(await page.locator("[data-last-round]").count()); n++) {
    const text = await untyped(page);
    // the server turns down a faster round
    await page.keyboard.type(n ? text : `${text[0]}${wrong}${text.slice(2)}`, { delay: 40 });
    await page.waitForTimeout(100); // the next words, or the round's numbers, come
  }
  await page.keyboard.press("Backquote");
  await expect(page.locator("[data-numbers] [data-miss]")).toHaveCount(1);
  await page.emulateMedia({ forcedColors: "active" });
  const [dot, paper] = await page
    .locator("[data-newest]")
    .evaluate((el) => [
      getComputedStyle(el).backgroundColor,
      getComputedStyle(document.documentElement).backgroundColor,
    ]);
  expect(dot).not.toBe(paper);
});

// --- the size of the window and the page's zoom ---

for (const [width, height, scale] of [
  [1366, 768, 1],
  [1000, 560, 1], // the board is smaller than its drawing
  [1536, 730, 1.25],
  [1920, 1080, 1], // and bigger
] as const)
  test.describe(`${width}×${height} at ${scale}`, () => {
    test.use({ viewport: { width, height }, deviceScaleFactor: scale });
    test("the keys of a row are alike to a pixel", async ({ page }) => {
      await open(page, "learn");
      await still(page);
      const rows = await page.evaluate(() =>
        // the last key of the bottom row is wider: it ends where the row over it does
        ["qwertyuiop", "asdfghjkl;", "zxcvbnm,."].map((row) => {
          const px = (v: number) => Math.round(v * devicePixelRatio);
          const at = [...row].map((k) => document.querySelector(`.board [data-key="${k}"]`)?.getBoundingClientRect());
          return {
            widths: new Set(at.map((r) => r && px(r.right) - px(r.left))).size,
            gaps: new Set(at.slice(1).map((r, i) => r && px(r.left) - px(at[i]?.right ?? 0))).size,
          };
        }),
      );
      expect(rows).toEqual(rows.map(() => ({ widths: 1, gaps: 1 })));
    });
  });

test("the browser's zoom makes the letters on the keys bigger", async ({ page }) => {
  await open(page, "learn");
  // a letter's size on the glass: its CSS size times the zoom. A zoomed window has fewer CSS pixels, and each of them has
  // more of the screen's
  const browser = await page.context().newCDPSession(page);
  const letter = async (zoom: number) => {
    const size = { width: Math.round(1366 / zoom), height: Math.round(768 / zoom) };
    await browser.send("Emulation.setDeviceMetricsOverride", { ...size, deviceScaleFactor: zoom, mobile: false });
    await still(page);
    return page.locator('[data-key="e"] .legend').evaluate((el, by) => {
      const board = el.closest<HTMLElement>(".board");
      return board
        ? ((parseFloat(getComputedStyle(el).fontSize) * board.getBoundingClientRect().width) / board.offsetWidth) * by
        : 0;
    }, zoom);
  };
  const full = await letter(1);
  for (const zoom of [1.25, 1.5, 1.75, 2, 3, 4])
    await expect.poll(async () => (await letter(zoom)) / full, { message: `at ${zoom * 100} %` }).toBeGreaterThan(1.2);
  // and the numbers are on them
  await browser.send("Emulation.setDeviceMetricsOverride", {
    width: 683,
    height: 384,
    deviceScaleFactor: 2,
    mobile: false,
  });
  await expect(page.locator(".cap.work .num")).toBeVisible();
});

test("at 200 % zoom what a screen says is in sight", async ({ page }) => {
  await page.setViewportSize({ width: 683, height: 384 });
  await open(page, "basics");
  /** whole: the element is inside its scrolled place above the board */
  const whole = (selector: string) =>
    page.evaluate((q) => {
      const place = document.querySelector("[data-frame] .scrolls:not(.under)")?.getBoundingClientRect();
      const all = [...document.querySelectorAll(q)].filter((el) => el.checkVisibility({ visibilityProperty: true }));
      return (
        !!place &&
        all.length > 0 &&
        all.every(
          (el) => el.getBoundingClientRect().top >= place.top && el.getBoundingClientRect().bottom <= place.bottom,
        )
      );
    }, selector);
  await expect.poll(() => whole(".lesson .how"), "what the step asks for").toBe(true);
  // the keys of the exercise are between it and the board
  const [how, key, board] = await Promise.all(
    [".lesson .how", ".path .key", ".board"].map((of) => page.locator(of).first().boundingBox()),
  );
  expect(key?.y ?? 0).toBeGreaterThanOrEqual((how?.y ?? 0) + (how?.height ?? 0));
  expect((key?.y ?? 0) + (key?.height ?? 0)).toBeLessThanOrEqual(board?.y ?? 0);
  for (const _ of STEPS) await page.keyboard.press("ArrowRight");
  await expect(choice(page)).toBeVisible();
  await expect.poll(() => whole(".lesson .how, .choice button"), "the games and the way on").toBe(true);
  await page.keyboard.press("Alt+2");
  await expect(page.getByRole("region", { name: "Text to type" })).toHaveAttribute("aria-busy", "false");
  await page.keyboard.press("Backquote");
  await expect(page.getByRole("region", { name: "Learn Stats" })).toBeVisible();
  await expect.poll(() => whole("[data-numbers], [data-plot]"), "the numbers and the chart").toBe(true);
});
