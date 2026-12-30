// The board as it is seen: its colours in both themes, its size when the page is zoomed, and how often a key
// changes its brightness.

import { expect, type Page, test } from "@playwright/test";
import { AT_GAMES, choice, demo, exercise, howTo, letters, open, STEPS, still, untyped } from "./page.ts";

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

/** unreadable lists the keys whose letter is under `least`:1 on what is drawn under it, as they are now: the tray and over
 * it the key, dimmed or not. */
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
  test(`while typing every key is readable, and the lit key alone is whole in a colour, ${theme}`, async ({ page }) => {
    for (const screen of ["learn", "practice"] as const) {
      await open(page, screen, { theme }, screen === "learn" ? "" : demo()); // a few keys open, then all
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

  test(`the letters of the tinted keys, the marks over the text and the line under it stand out, ${theme}`, async ({
    page,
  }) => {
    await open(page, "learn", { theme }, ""); // no letter mastered: with all of them the next round is a check, with no bars
    // the key to press is whole in its finger's colour: with the focus on a button no key is lit
    await page.keyboard.press("Shift+Tab");
    await expect(page.locator(".board .cap.now")).toHaveCount(0);
    await still(page);
    // the letter of a key says its finger too: it reads on the tinted face. One key of each finger, as their colours differ
    const tints = await page.locator(".board .cap.open").evaluateAll((all) =>
      all.map((key): [string, [string, string]] => {
        const css = getComputedStyle(key);
        const face = getComputedStyle(key.querySelector(".face") ?? key).backgroundColor;
        return [`the letter of ${css.getPropertyValue("--c")} on its key`, [css.getPropertyValue("--tint"), face]];
      }),
    );
    expect(new Set(tints.map(([name]) => name)).size, "a colour for each finger").toBe(4);
    expect(new Set(tints.map(([, [, face]]) => face)).size, "a face for each finger").toBe(4);
    // the space bar's line, which counts in the games
    const bar = await page.locator(".board .cap.across").evaluate((el) => {
      const line = getComputedStyle(el.querySelector(".way i") ?? el).backgroundColor;
      return { line, face: getComputedStyle(el).getPropertyValue("--key") };
    });
    // a letter that counted for its key, in the text and as a bar: one of each finger
    const inks = await page
      .locator(".board .cap.open")
      .evaluateAll((all) => [
        ...new Set(all.map((key) => `oklch(from ${getComputedStyle(key).getPropertyValue("--c")} var(--lit-ink))`)),
      ]);
    const found = await contrast(page, {
      ...Object.fromEntries(tints),
      "the line on the space bar": [bar.line, bar.face],
      "the mark of a letter in work": ["var(--progress)", "var(--paper)"],
      ...Object.fromEntries(
        inks.map((ink): [string, [string, string]] => [`the letter of ${ink} typed in tempo`, [ink, "var(--paper)"]]),
      ),
      "a slow press, and the line of the tempo": ["var(--off)", "var(--paper)"],
      "the text to type": ["var(--muted)", "var(--paper)"],
      "the caret": ["var(--accent-line)", "var(--paper)"],
      "the bar of a word": ["var(--accent-line)", "var(--paper)"],
      "the bar of a word with a mistake": ["var(--bad)", "var(--paper)"],
    });
    for (const [name, ratio] of Object.entries(found))
      expect.soft(ratio, name).toBeGreaterThanOrEqual(name.startsWith("the letter of") ? 4.5 : 2.99);
    // in the narrowest windows, as a laptop at 400 % zoom, the letters are small: they need more to be read
    await page.setViewportSize({ width: 320, height: 256 });
    const size = await letters(page)
      .first()
      .evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
    expect(size).toBeLessThan(24);
    const small = await contrast(page, { text: ["var(--muted)", "var(--paper)"] });
    expect(small.text, "the text to type, small").toBeGreaterThanOrEqual(4.5);
  });

  test(`more contrast asked for in the system gives stronger quiet texts and edges, ${theme}`, async ({ page }) => {
    await open(page, "learn", { theme });
    const tint = () =>
      page
        .locator(".board .cap.open:not(.now)")
        .first()
        .evaluate((el): [string, string] => {
          const css = getComputedStyle(el);
          return [css.getPropertyValue("--tint"), css.getPropertyValue("--tint-face")];
        });
    const read = async () =>
      contrast(page, {
        open: await tint(),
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
      expect.soft(ratio, name).toBeGreaterThan(usual[name] ?? 0);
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
  const line = () => exercise(page).evaluateAll((all) => all[0]?.getAttribute("aria-label") ?? "");
  for (let keys = await line(); keys && Date.now() - start < 3200; keys = await line())
    for (const key of keys.split(" ")) await page.keyboard.press(key === "space" ? "Space" : key);
  const times = await page.evaluate(() => (window as unknown as { times: Record<string, number[]> }).times);
  for (const what of ["lit", "moved"]) {
    const gaps = Object.entries(times)
      .filter(([key]) => key.startsWith(what))
      .flatMap(([, at]) => at.slice(1).map((t, i) => t - (at[i] ?? 0)));
    expect(gaps.length, what).toBeGreaterThan(0);
    expect(Math.min(...gaps), what).toBeGreaterThan(what === "lit" ? 450 : 950);
  }
});

test("every letter typed in Practice has its time on its key, one that only begins words too", async ({ page }) => {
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
  for (const k of new Set(typed.replaceAll(" ", ""))) {
    await expect(key(k), k).toHaveAccessibleName(new RegExp(`^${k.toUpperCase()}\\. [1-9]\\d* ms\\.`));
    await expect(key(k), k).toHaveClass(/\bopen\b/);
  }
  // no word of the top 200 has a z: its key is not in play
  await expect(key("z")).toHaveAccessibleName("Z");
  await expect(key("z")).not.toHaveClass(/\bopen\b/);
});

test("a key of the board says its facts in its tip, and shows none of them itself", async ({ page }) => {
  for (const [screen, says] of [
    ["practice", /^\d+ ms\./],
    ["learn", /^Instead of [A-Z]: [A-Z] \d+×/],
  ] as const) {
    await open(page, screen);
    const known = page
      .locator(".board .cap.open")
      .and(page.getByRole("img", { name: screen === "learn" ? "×" : "ms" }));
    await expect(known.first()).toBeVisible();
    await known.first().hover();
    await expect(page.getByRole("tooltip")).toHaveText(says);
    // on the keys stand their letters and nothing else
    const written = await page.locator(".board [data-key]").allInnerTexts();
    expect(written.filter((text) => !/^[a-z]?$/i.test(text.trim()))).toEqual([]);
  }
});

test("Space opens nothing before a round, by the key or by a click", async ({ page }) => {
  const space = page.locator('[data-key=" "]');
  for (const screen of ["learn", "practice"] as const) {
    await open(page, screen);
    await expect(space).toHaveAccessibleName("space");
    const [place, text] = [await page.locator(".board").boundingBox(), await untyped(page)];
    await page.waitForTimeout(750); // no key was pressed for a while
    await page.keyboard.press("Space");
    await space.click();
    await page.waitForTimeout(600);
    expect(await page.locator(".board").boundingBox(), screen).toEqual(place);
    expect(await untyped(page), screen).toBe(text);
    await expect(page.getByRole("region")).toHaveCount(2); // the text and the keyboard
  }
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

test("a word with a mistake has a bar of its own form in forced colours", async ({ page }) => {
  await open(page, "practice");
  const [one = "", two = ""] = (await untyped(page)).split(" ");
  await page.keyboard.type(`${one} ${two.slice(0, -1)}${two.endsWith("x") ? "z" : "x"} `, { delay: 60 });
  await expect(page.locator("[data-word]")).toHaveCount(2);
  await page.emulateMedia({ forcedColors: "active" });
  const [right, wrong] = await page.locator("[data-word] i").evaluateAll((all) =>
    all.map((el) => {
      const { backgroundColor, borderTopStyle } = getComputedStyle(el);
      return { backgroundColor, borderTopStyle };
    }),
  );
  expect(right?.backgroundColor).not.toBe(wrong?.backgroundColor);
  expect(wrong?.borderTopStyle).toBe("solid");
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
  await page.keyboard.press("Alt+3");
  await expect(page.getByRole("region", { name: "Text to type" })).toHaveAttribute("aria-busy", "false");
  await page.keyboard.type((await untyped(page)).slice(0, 25), { delay: 60 });
  await expect
    .poll(() => whole("[data-text-window], [data-speed]"), "the text and the numbers of the round")
    .toBe(true);
});

for (const theme of ["dark", "light"])
  test(`what stands above the board has the greys of the board, ${theme}`, async ({ page }) => {
    const face = (of: string) =>
      page
        .locator(of)
        .first()
        .evaluate((el) => getComputedStyle(el).backgroundColor);
    const same = async (key: string, at: string) => {
      expect.soft(await face(".tray"), `the tray, ${at}`).toBe(await face(".board"));
      expect.soft(await face(key), `a key, ${at}`).toBe(await face(".board .cap:not(.open, .across) > .face"));
    };
    await open(page, "basics", { theme }, "");
    await same(".tray .key:not(.lit)", "an exercise");
    await open(page, "basics", { theme, ...AT_GAMES }, "");
    await same(".tray .tile", "the choice of games");
    await howTo(page, "rain");
    await same(".tray li", "how to play");
  });
