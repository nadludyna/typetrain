// The board as it is seen: its colours and marks in both themes, its size when the page is zoomed, and how often a key
// changes its brightness.

import { expect, type Page, test } from "@playwright/test";
import { en } from "../src/core/texts/en.ts";
import { bar, demo, open, still, untyped } from "./page.ts";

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
  test(`while typing every key is readable, the count too, and the lit key alone has an outline, ${theme}`, async ({
    page,
  }) => {
    for (const screen of ["learn", "practice"] as const) {
      await open(page, screen, { theme }, screen === "learn" ? "" : demo()); // no key has left, then all have
      const lit = page.locator(".cap.now");
      await expect(lit).toHaveCount(1);
      // hue is not the only sign of the lit key: it has a ring. No other key has one, and no key has a second outline,
      // not even the letter in progress when it is the key to press
      const accent = await page.evaluate(() => {
        const el = document.body.appendChild(document.createElement("i"));
        el.style.color = "var(--accent-text)";
        const { color } = getComputedStyle(el);
        el.remove();
        return color;
      });
      const outlines = await page.locator(".board .cap").evaluateAll((all) =>
        all.flatMap((el) => {
          const ring = getComputedStyle(el, "::before");
          const edge = getComputedStyle(el.querySelector(".face") ?? el, "::after").boxShadow;
          return [
            ...(ring.opacity === "0" ? [] : [`${(el as HTMLElement).dataset.key}: ring ${ring.outlineColor}`]),
            ...(/ 0px 0px 0px [1-9][\d.]*px/.test(edge) ? [`${(el as HTMLElement).dataset.key}: edge`] : []),
          ];
        }),
      );
      expect(outlines, screen).toEqual([`${await lit.getAttribute("data-key")}: ring ${accent}`]);
      await page.keyboard.type((await untyped(page)).slice(0, 8), { delay: 60 });
      await still(page);
      expect(await page.evaluate(unreadable, 4.5), screen).toEqual([]);
    }
  });

  test(`the marks of the board and the stats' chart stand out, ${theme}`, async ({ page }) => {
    await open(page, "learn", { theme });
    // the finger of the key to press; the other trains step back, so it is measured at its full strength
    await expect(page.locator(".board .hand .lit")).toHaveCSS("opacity", "1");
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
    const trains = await page
      .locator(".board .hand .cars")
      .evaluateAll((all) => all.map((el) => getComputedStyle(el).fill));
    expect(new Set(trains).size).toBe(4);
    // the line under the train is as plain on the key to press as at rest
    const drawnAs = (lit: boolean) =>
      page.locator(".board .cap.across").evaluate((el, lit) => {
        el.classList.toggle("now", lit);
        const [line = "", key = ""] = ["--sleeper", lit ? "--lit" : "--key"].map((of) =>
          getComputedStyle(el).getPropertyValue(of),
        );
        el.classList.remove("now");
        return [line, key] as [string, string];
      }, lit);
    const line = await contrast(page, { rest: await drawnAs(false), lit: await drawnAs(true) });
    expect(line.lit).toBeGreaterThan(0.9 * (line.rest ?? Number.NaN));
    // the space bar's face, at rest and as the key to press
    const bars = await page.locator(".board .cap.across").evaluate((el) => {
      const train = getComputedStyle(el.querySelector(".way i") ?? el, "::before").backgroundColor;
      const [face = "", lit = ""] = ["--key", "--lit"].map((of) => getComputedStyle(el).getPropertyValue(of));
      return { train, face, lit };
    });
    const found = await contrast(page, {
      ...Object.fromEntries(lines),
      ...Object.fromEntries(trains.map((train) => [`the train of ${train} on its plate`, [train, "var(--well)"]])),
      "the edge of the key that opens next": [dashes[0] ?? "", "var(--tray)"],
      "the train on the space bar": [bars.train, bars.face],
      "the train on the lit space bar": [bars.train, bars.lit],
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

test("a letter is readable at every moment of the finger map's coming and going", async ({ page }) => {
  for (const theme of ["dark", "light"]) {
    await open(page, "learn", { theme });
    await still(page);
    for (const on of [true, false]) {
      // the change is stopped as it begins and looked at step by step: how many frames it is drawn in does not matter
      const change = await page.evaluateHandle(
        (on) =>
          new Promise<Animation[]>((stopped) => {
            const board = document.querySelector(".board") ?? document.body;
            new MutationObserver((_, watch) => {
              if (!!board.querySelector(".cap.whole") !== on) return;
              watch.disconnect();
              const all = board.getAnimations({ subtree: true });
              for (const a of all) a.pause();
              stopped(all);
            }).observe(board, { subtree: true, attributeFilter: ["class"] });
            document.querySelector<HTMLElement>(".board button:has(.hand):not([aria-hidden])")?.click();
          }),
        on,
      );
      const bad: string[] = [];
      for (let ms = 0; ms <= 200; ms += 10) {
        await change.evaluate((all, ms) => {
          for (const a of all) a.currentTime = ms;
        }, ms);
        // halfway to the finger's colour neither a white letter nor a dark one can have much over 4:1
        const least = ms === 0 || ms === 200 ? 4.5 : 3;
        for (const key of await page.evaluate(unreadable, least)) bad.push(`${ms} ms, ${key}`);
      }
      expect.soft(bad, `${theme}, the map ${on ? "comes" : "goes"}`).toEqual([]);
      await change.evaluate((all) => {
        for (const a of all) a.play();
      });
      await still(page);
    }
  }
});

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
  while (Date.now() - start < 3200) {
    // a fast machine may type all of Basics before the time is up: then there is no line left
    const line = await page.evaluate(() => document.querySelector("main p[aria-label]")?.getAttribute("aria-label"));
    if (!line) break;
    for (const ch of line) await page.keyboard.press(ch === " " ? "Space" : ch);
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

test("with the finger map on every key says its finger, and a click still picks the letter", async ({ page }) => {
  await open(page, "learn");
  const key = (ch: string) => page.locator(`[data-key="${ch}"]`);
  await expect(key("e")).not.toHaveClass(/work/);
  const hand = page.getByRole("button", { name: "Which finger types which key" });
  await hand.click();
  await expect(key("e")).toHaveAccessibleName("E, left middle");
  await expect(key("z")).toHaveAccessibleName("Z, left pinky");
  await expect(key("e")).toHaveAttribute("aria-pressed", "false");
  await key("e").click();
  await expect(key("e")).toHaveAttribute("aria-pressed", "true");
  await hand.click(); // the letter in work is marked once the map is gone
  await expect(key("e")).toHaveClass(/work/);
});

test("the finger map leaves the space bar its count, stays on while typing and lies aside in the stats", async ({
  page,
}) => {
  await open(page, "learn");
  const hand = page.getByRole("button", { name: "Which finger types which key" });
  await hand.click();
  const space = page.locator('[data-key=" "]');
  await expect(space).toHaveText("thumb");
  const coloured = page.locator(".board .cap.whole");
  await expect(coloured).toHaveCount(26); // every key that types a letter
  // the key to press is the brightest of its finger's
  await still(page);
  const [lit, other] = await page.evaluate(() => {
    const now = document.querySelector<HTMLElement>(".board .cap.now");
    const face = (el?: Element | null) => (el ? getComputedStyle(el.querySelector(".face") ?? el).backgroundColor : "");
    const same = [...document.querySelectorAll<HTMLElement>(".board .cap.whole:not(.now)")].find(
      (el) => el.style.getPropertyValue("--c") === now?.style.getPropertyValue("--c"),
    );
    return [face(now), face(same)];
  });
  const { ratio } = await contrast(page, { ratio: [lit ?? "", other ?? ""] });
  expect(ratio).toBeGreaterThan(1.1);
  expect((await contrast(page, { lit: [lit ?? "", "#000"] })).lit).toBeGreaterThan(
    (await contrast(page, { other: [other ?? "", "#000"] })).other ?? 0,
  );
  const word = (await untyped(page)).split(" ")[0] ?? "";
  await page.keyboard.type(`${word} `, { delay: 60 });
  await expect(space).toHaveText("1 / 30 words");
  await expect(coloured).toHaveCount(26);
  await expect(hand).toHaveAttribute("aria-pressed", "true");
  // the stats mark the keys themselves
  await page.keyboard.press("Backquote");
  await expect(page.getByRole("region", { name: "Learn Stats" })).toBeVisible();
  await expect(hand).toHaveCount(0);
  await expect(coloured).toHaveCount(0);
  await expect(page.locator('[data-key="e"] .num')).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(coloured).toHaveCount(26);
});

test("the finger map does not hide why a round ended", async ({ page }) => {
  await open(page, "practice", { difficulty: "master" });
  await page.getByRole("button", { name: "Which finger types which key" }).click();
  const space = page.locator('[data-key=" "]');
  await expect(space).toHaveText("thumb");
  await page.keyboard.press((await untyped(page)).startsWith("x") ? "z" : "x");
  await expect(space).toHaveText("Oops, mistake limit. One more go?");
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

test("the page has one ring: with the focus on a control no key is lit until the next letter", async ({ page }) => {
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

test("the hands are whole on the board, and what is above it stays off it, in every window", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator(".board .hand")).toHaveCount(2);
  /** the free space over the board, and the least round a train of the hands, inside its plate and the board, in px */
  const gaps = (above: string) =>
    page.evaluate((selector) => {
      const over = Math.max(...[...document.querySelectorAll(selector)].map((el) => el.getBoundingClientRect().bottom));
      const board = document.querySelector(".board")?.getBoundingClientRect() ?? new DOMRect();
      const round = [...document.querySelectorAll(".board .hand path")].flatMap((el) => {
        const [train, plate] = [el.getBoundingClientRect(), el.closest(".plate")?.getBoundingClientRect() ?? board];
        return [
          train.left - Math.max(plate.left, board.left),
          Math.min(plate.right, board.right) - train.right,
          train.top - Math.max(plate.top, board.top),
          Math.min(plate.bottom, board.bottom) - train.bottom,
        ];
      });
      return [board.top - over, Math.min(...round)] as const;
    }, above);
  const fits = async (above: string, state: string) => {
    await expect.poll(async () => (await gaps(above))[0], { message: state }).toBeGreaterThanOrEqual(2);
    await expect.poll(async () => (await gaps(above))[1], { message: `${state}, the hands` }).toBeGreaterThan(0);
  };
  const sizes = [
    [1366, 768],
    [1280, 720],
    [1366, 660],
    [1280, 593],
    [1366, 480],
    [683, 384],
  ] as const;
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height });
    await still(page);
    await fits("[role=group] .answer", `the first visit, ${width}×${height}`);
  }
  await page.keyboard.press("2");
  await expect(page.locator("[data-text-window]")).toBeVisible();
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height });
    await page.locator('[data-key="e"]').hover(); // the middle finger's train is the longest, and has pulled ahead
    await expect(page.locator(".board .hand .lit")).toHaveCount(1);
    await still(page);
    await fits("[data-text-window]", `a round, ${width}×${height}`);
  }
});

for (const [width, height, scale] of [
  [1366, 768, 1],
  [1000, 560, 1], // the board is smaller than its drawing
  [1536, 730, 1.25],
  [1920, 1080, 1], // and bigger
] as const)
  test.describe(`${width}×${height} at ${scale}`, () => {
    test.use({ viewport: { width, height }, deviceScaleFactor: scale });
    test("the keys of a row are alike to a pixel, and the ring is as far from its key on every side", async ({
      page,
    }) => {
      await open(page, "learn");
      await still(page);
      const rows = await page.evaluate(() =>
        ["qwertyuiop", "asdfghjkl;", "zxcvbnm,./"].map((row) => {
          const px = (v: number) => Math.round(v * devicePixelRatio);
          const at = [...row].map((k) => document.querySelector(`.board [data-key="${k}"]`)?.getBoundingClientRect());
          return {
            widths: new Set(at.map((r) => r && px(r.right) - px(r.left))).size,
            gaps: new Set(at.slice(1).map((r, i) => r && px(r.left) - px(at[i]?.right ?? 0))).size,
          };
        }),
      );
      expect(rows).toEqual(rows.map(() => ({ widths: 1, gaps: 1 })));
      // the tray between the ring and the key, counted on the screen
      const shot = (await page.screenshot({ animations: "disabled" })).toString("base64");
      const gaps = await page.locator(".cap.now").evaluate(async (el, png) => {
        const bytes = Uint8Array.from(atob(png), (c) => c.charCodeAt(0));
        const picture = await createImageBitmap(new Blob([bytes], { type: "image/png" }));
        const ctx = new OffscreenCanvas(picture.width, picture.height).getContext("2d");
        ctx?.drawImage(picture, 0, 0);
        const color = (x: number, y: number) => [...(ctx?.getImageData(x, y, 1, 1).data ?? [])].slice(0, 3);
        const tray =
          getComputedStyle(el.closest(".board") as Element)
            .backgroundColor.match(/\d+/g)
            ?.map(Number) ?? [];
        /** how much of a pixel is the tray: an edge may end inside one */
        const bare = (x: number, y: number) => {
          const off = Math.max(...color(x, y).map((v, i) => Math.abs(v - (tray[i] ?? 0))));
          return Math.max(0, 1 - off / 60);
        };
        const r = el.getBoundingClientRect();
        const [left, right, top, bottom] = [r.left, r.right, r.top, r.bottom].map((v) =>
          Math.round(v * devicePixelRatio),
        ) as [number, number, number, number];
        const [x, y] = [Math.round((left + right) / 2), Math.round((2 * top + bottom) / 3)]; // clear of the number on it
        const reach = Math.round((right - left) / 10);
        /** from inside the key out to the ring */
        const count = (at: (i: number) => [number, number]) => {
          let n = 0;
          for (let i = reach; i > -reach; i--) {
            const more = bare(...at(i));
            if (n && !more) break;
            n += more;
          }
          return n;
        };
        return {
          left: count((i) => [left + i, y]),
          right: count((i) => [right - 1 - i, y]),
          top: count((i) => [x, top + i]),
          bottom: count((i) => [x, bottom - 1 - i]),
        };
      }, shot);
      const all = Object.values(gaps);
      expect(Math.min(...all), JSON.stringify(gaps)).toBeGreaterThan(1);
      expect(Math.max(...all) - Math.min(...all), JSON.stringify(gaps)).toBeLessThanOrEqual(1);
    });
  });

for (const [width, height, scale] of [
  [1000, 560, 1], // the board is smaller than its drawing
  [1536, 640, 1.25],
  [2048, 1152, 1.25], // and bigger
  [1706, 960, 1.5],
] as const)
  test.describe(`${width}×${height} at ${scale}`, () => {
    test.use({ viewport: { width, height }, deviceScaleFactor: scale });
    test("the sleepers of the railways are whole pixels of the screen, so all of them are alike", async ({ page }) => {
      await open(page, "basics");
      await still(page);
      for (const line of [page.locator("li .way").first(), bar(page).locator(".way")]) {
        const [tie = 0, step = 0] = await line.evaluate((el) => {
          const sleepers = getComputedStyle(el).backgroundImage.split("repeating-linear-gradient")[1] ?? "";
          const ends = [...sleepers.matchAll(/([\d.]+)px/g)].map(([, px]) => Number(px));
          return [...new Set(ends)].filter(Boolean).map((px) => px * el.currentCSSZoom * devicePixelRatio);
        });
        expect(step).toBeGreaterThan(tie);
        for (const px of [tie, step])
          expect(Math.abs(px - Math.max(1, Math.round(px))), `${tie}, ${step}`).toBeLessThan(0.02);
      }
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

for (const lang of ["en", "pl", "ru"])
  test(`what a step of Basics asks for stands under the line to type, in low and narrow windows too (${lang})`, async ({
    page,
  }) => {
    await open(page, "basics", { lang });
    /** room between the line, without what it has free under its letters, and what the board says, both at one moment */
    const room = () =>
      page.evaluate(() => {
        const [says, typed] = ["section.label", "main p[aria-label]"].map((s) =>
          document.querySelector(s)?.getBoundingClientRect(),
        );
        return says && typed ? Math.round(says.top - typed.bottom + 12) : Number.NaN;
      });
    for (const [width, height] of [
      [1536, 664],
      [1320, 360],
      [1320, 320],
      [960, 360],
      [390, 700],
    ] as const) {
      await page.setViewportSize({ width, height });
      for (let step = 0; step < 5; step++) {
        await still(page); // the board has its new size, or its new words
        await expect.poll(room, `${width}×${height}, step ${step + 1}`).toBeGreaterThanOrEqual(0);
        if (step < 4) await page.keyboard.press("ArrowRight");
      }
      for (let step = 0; step < 4; step++) await page.keyboard.press("ArrowLeft");
    }
  });

test("at 200 % zoom what a screen says is in sight, and the scroll keys reach what is not", async ({ page }) => {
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
  // what the step asks for is on the board, and leaves the line to type its room
  const [asks, line] = [page.locator("#board-says"), page.locator("main p[aria-label]")];
  await expect(asks).toBeInViewport({ ratio: 1 });
  const [says, typed] = [await asks.boundingBox(), await line.boundingBox()];
  expect(says?.y ?? 0).toBeGreaterThanOrEqual((typed?.y ?? 0) + (typed?.height ?? 0));
  for (let i = 0; i < 5; i++) await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("heading", { name: en["basics.doneTitle"] })).toBeVisible();
  await expect.poll(() => whole("[data-frame] .scrolls button"), "the card's buttons").toBe(true);
  await page.keyboard.press("Alt+2");
  await expect(page.getByRole("region", { name: "Text to type" })).toHaveAttribute("aria-busy", "false");
  await page.keyboard.press("Backquote");
  await expect(page.getByRole("region", { name: "Learn Stats" })).toBeVisible();
  await expect.poll(() => whole("[data-numbers], [data-plot]"), "the numbers and the chart").toBe(true);
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "What's what" }).click();
  const last = page.locator("[data-frame] li p").last();
  await expect(last).toBeAttached();
  expect(await whole("[data-frame] li p")).toBe(false);
  for (let i = 0; i < 6; i++) await page.keyboard.press("PageDown");
  await expect.poll(() => whole("[data-frame] li:last-child p"), "the end of the guide").toBe(true);
});
