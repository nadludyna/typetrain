// The board as it is seen: its colours and marks in both themes, its size when the page is zoomed, and how often a key
// changes its brightness.

import { execFileSync } from "node:child_process";
import { expect, type Page, test } from "@playwright/test";

let demo = "";
test.beforeAll(() => {
  demo = execFileSync("go", ["-C", "..", "run", "./tools/demo"], { encoding: "utf8" });
});

type Screen = "welcome" | "learn" | "practice";

/** open opens a mode with the first visit's question answered; `rounds` brings the demo's rounds. */
async function open(page: Page, screen: Screen, kept: Record<string, unknown> = {}, rounds = false) {
  await page.addInitScript(
    (all) => {
      for (const [k, v] of Object.entries(all))
        if (localStorage.getItem(`tt.${k}`) === null) localStorage.setItem(`tt.${k}`, JSON.stringify(v));
    },
    { checkedIn: true, screen, ...kept },
  );
  await page.goto("/");
  if (rounds) {
    expect((await page.request.post("/api/import", { data: demo })).ok()).toBe(true);
    await page.reload();
  }
  await expect(page.locator(".board")).toBeVisible();
  if (screen !== "welcome")
    await expect(page.getByRole("region", { name: "Text to type" })).toHaveAttribute("aria-busy", "false");
}

const left = (page: Page) =>
  page.locator("[data-text] > span[data-m='0']").evaluateAll((all) => all.map((el) => el.textContent).join(""));

/** still waits until no animation runs, but for the ones that repeat (the bumps of F and J). */
const still = (page: Page) =>
  expect
    .poll(() =>
      page.evaluate(
        () =>
          document
            .getAnimations()
            .filter((a) => a.playState === "running" && a.effect?.getComputedTiming().iterations === 1).length,
      ),
    )
    .toBe(0);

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

/** unreadable lists the keys whose letter or number is under 4.5:1 on what is drawn under it, as they are now: the cap
 * and over it the fill, dimmed or not. */
function unreadable(): string[] {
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
    const [face, pour, legend] = [".face", ".pour", ".legend"].map((s) => key.querySelector(s));
    if (!face || !legend) continue;
    const tray = getComputedStyle(key.closest(".board") as Element).backgroundColor;
    const under: [string, number][] = [
      [tray, 1],
      [getComputedStyle(face).backgroundColor, seen(face)],
    ];
    const [f, p] = [legend.getBoundingClientRect(), pour?.getBoundingClientRect()];
    if (pour && p && p.top < f.bottom) under.push([getComputedStyle(pour).backgroundColor, seen(pour)]);
    const [ink, paper] = [lum([...under, [getComputedStyle(legend).color, seen(legend)]]), lum(under)];
    const ratio = Math.max(ink, paper) / Math.min(ink, paper);
    if (ratio < 4.5) out.push(`${key.dataset.key}: ${ratio.toFixed(1)}`);
  }
  return out;
}

for (const theme of ["dark", "light"]) {
  test(`while typing the dimmed keys stay readable, the count too, and the lit key alone has an outline, ${theme}`, async ({
    page,
  }) => {
    for (const screen of ["learn", "practice"] as const) {
      await page.goto("about:blank");
      await open(page, screen, { theme }, screen === "practice");
      await page.evaluate((s) => localStorage.setItem("tt.screen", JSON.stringify(s)), screen);
      await page.reload();
      await expect(page.getByRole("region", { name: "Text to type" })).toHaveAttribute("aria-busy", "false");
      const lit = page.locator(".cap.now");
      await expect(lit).toHaveCount(1);
      // hue is not the only sign of the lit key: it has a ring in the caret's colour. No other key has one, and no key
      // has a second outline, not even the letter in progress when it is the key to press
      const caret = await page
        .locator("[data-caret]")
        .evaluate((el) => getComputedStyle(el, "::before").backgroundColor);
      const outlines = await page.locator(".board .cap").evaluateAll((all) =>
        all.flatMap((el) => {
          const ring = getComputedStyle(el, "::before");
          const edge = getComputedStyle(el.querySelector(".face") ?? el, "::after").boxShadow;
          return [
            ...(ring.opacity === "0" ? [] : [`${(el as HTMLElement).dataset.key}: ring ${ring.borderTopColor}`]),
            ...(/ 0px 0px 0px [1-9][\d.]*px/.test(edge) ? [`${(el as HTMLElement).dataset.key}: edge`] : []),
          ];
        }),
      );
      expect(outlines, screen).toEqual([`${await lit.getAttribute("data-key")}: ring ${caret}`]);
      await page.keyboard.type((await left(page)).slice(0, 8), { delay: 60 });
      await expect(page.locator(".board .at.aside").first()).toBeAttached();
      await still(page);
      expect(await page.evaluate(unreadable), screen).toEqual([]);
    }
  });

  test(`the marks of the board and the stats' chart stand out, ${theme}`, async ({ page }) => {
    await open(page, "learn", { theme }, true);
    await page.keyboard.press("Backquote");
    const behind = page.locator("[data-plot] path").first();
    await expect(behind).toBeVisible();
    const drawn = await behind.evaluate((el) => getComputedStyle(el).stroke);
    const dashes = await page
      .locator(".cap.ahead > .face")
      .evaluate((el) => [getComputedStyle(el, "::after").borderTopColor, getComputedStyle(el, "::after").opacity]);
    expect(dashes[1]).toBe("1");
    const found = await contrast(page, {
      "the surface of a fill on the empty part": ["var(--surface-line)", "var(--open-face)"],
      "the edge of the key that opens next": [dashes[0] ?? "", "var(--tray)"],
      "the space bar's line on its track": ["var(--accent-text)", "var(--track)"],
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

test("a letter turns dark only when its key's fill has reached it", async ({ page }) => {
  await open(page, "welcome", {}, true);
  await still(page);
  await page.evaluate(() => {
    const w = window as unknown as { early: string[]; seen: number };
    w.early = [];
    w.seen = 0;
    const frame = () => {
      for (const key of document.querySelectorAll<HTMLElement>(".board .cap.poured:not(.now)")) {
        const [pour, legend] = [key.querySelector(".pour"), key.querySelector(".legend")];
        if (!pour || !legend || pour.getBoundingClientRect().top < legend.getBoundingClientRect().bottom) continue;
        w.seen++;
        if (getComputedStyle(legend).color !== "rgb(255, 255, 255)") w.early.push(key.dataset.key ?? "");
      }
      requestAnimationFrame(frame);
    };
    frame();
  });
  await page.keyboard.press("Alt+3");
  await expect(page.locator(".board .cap.poured").nth(20)).toBeAttached();
  await still(page);
  const { early, seen } = await page.evaluate(() => {
    const { early, seen } = window as unknown as { early: string[]; seen: number };
    return { early, seen };
  });
  expect(seen).toBeGreaterThan(0);
  expect(early).toEqual([]);
});

test("the light over the keys after a round at the goal speed leaves out those with a light letter", async ({
  page,
}) => {
  await open(page, "practice", {}, true); // Q and J have not been typed yet
  while (!(await page.locator("[data-last-round]").count())) {
    await page.keyboard.type(await left(page), { delay: 30 }); // the server turns down a faster round
    await page.waitForTimeout(100); // the next words, or the round's numbers, come
  }
  const keys = await page.locator(".board .cap.open").evaluateAll((all) =>
    all.map((key) => ({
      dark: key.classList.contains("poured"),
      lit: getComputedStyle(key.querySelector(".face") ?? key, "::before").animationName !== "none",
    })),
  );
  expect(keys.filter((k) => k.lit).length).toBeGreaterThan(15);
  expect(keys.filter((k) => !k.dark).length).toBeGreaterThan(0);
  expect(keys.filter((k) => k.lit !== k.dark)).toEqual([]);
});

test("one key lights and moves at most once a second, however fast it is pressed", async ({ page }) => {
  await open(page, "welcome");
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
    expect(Math.min(...gaps), what).toBeGreaterThan(950);
  }
});

test("with the finger map on every key says its finger, and a click still picks the letter", async ({ page }) => {
  await open(page, "learn", {}, true);
  await page.getByRole("button", { name: "Which finger types which key" }).click();
  const key = (ch: string) => page.locator(`[data-key="${ch}"]`);
  await expect(key("e")).toHaveAccessibleName("E, left middle");
  await expect(key("z")).toHaveAccessibleName("Z, left pinky");
  await expect(key("e")).not.toHaveClass(/work/);
  await key("e").click();
  await expect(key("e")).toHaveAttribute("aria-pressed", "true");
  await expect(key("e")).toHaveClass(/work/);
});

test("the finger map leaves the space bar its count, lies aside in the stats and takes no accent while typing", async ({
  page,
}) => {
  await open(page, "learn", {}, true);
  const hand = page.getByRole("button", { name: "Which finger types which key" });
  await hand.click();
  const space = page.locator('[data-key=" "]');
  await expect(space).toHaveText("thumb");
  await expect(hand).toHaveClass(/\bon\b/);
  const word = (await left(page)).split(" ")[0] ?? "";
  await page.keyboard.type(`${word} `, { delay: 60 });
  await expect(space).toHaveText("1 / 30");
  await expect(hand).not.toHaveClass(/\bon\b/);
  await expect(hand).toHaveAttribute("aria-pressed", "true");
  // the stats mark the keys themselves
  await page.keyboard.press("Backquote");
  await expect(page.getByRole("region", { name: "Learn Stats" })).toBeVisible();
  await expect(hand).toHaveCount(0);
  await expect(page.locator(".board .name")).toHaveCount(0);
  await expect(page.locator('[data-key="e"] .num')).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator(".board .name")).toHaveCount(8);
});

test("the finger map does not hide why a round ended", async ({ page }) => {
  await open(page, "practice", { difficulty: "master" }, true);
  await page.getByRole("button", { name: "Which finger types which key" }).click();
  const space = page.locator('[data-key=" "]');
  await expect(space).toHaveText("thumb");
  await page.keyboard.press((await left(page)).startsWith("x") ? "z" : "x");
  await expect(space).toHaveText("Oops, mistake limit. One more go?");
});

test("a key with no time yet says so, and the arrow keys stop at it", async ({ page }) => {
  await open(page, "practice", {}, true);
  const key = page.locator('[data-key="q"]');
  await expect(key).toHaveAccessibleName(/^Q: not timed yet\. Goal: \d+ ms\.$/);
  await page.locator('[data-key="w"]').focus();
  await page.keyboard.press("ArrowLeft");
  await expect(key).toBeFocused();
});

test("the page has one ring: with the focus on a control no key is lit until the next letter", async ({ page }) => {
  await open(page, "learn", {}, true);
  const lit = page.locator("[data-key].now");
  await expect(lit).toHaveCount(1);
  await page.keyboard.press("Shift+Tab");
  await expect(page.locator(":focus-visible")).toHaveCount(1);
  await expect(lit).toHaveCount(0);
  await page.keyboard.press((await left(page))[0] ?? "a");
  await expect(page.locator(":focus-visible")).toHaveCount(0);
  await expect(lit).toHaveCount(1);
});

test("a mistake on the last round's line has a form of its own, and the marks stay in forced colours", async ({
  page,
}) => {
  await open(page, "practice", {}, true);
  const wrong = (await left(page))[1] === "x" ? "z" : "x";
  for (let n = 0; !(await page.locator("[data-last-round]").count()); n++) {
    const text = await left(page);
    // the server turns down a faster round
    await page.keyboard.type(n ? text : `${text[0]}${wrong}${text.slice(2)}`, { delay: 30 });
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

test("the finger names stand between the board and what is above it, in every window", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator(".board .name").first()).toBeVisible();
  /** the free space over the names, and between them and the board's keys, in px */
  const gaps = (above: string) =>
    page.evaluate((selector) => {
      const names = [...document.querySelectorAll(".board .name")].map((el) => el.getBoundingClientRect());
      const over = Math.max(...[...document.querySelectorAll(selector)].map((el) => el.getBoundingClientRect().bottom));
      const board = document.querySelector(".board")?.getBoundingClientRect().top ?? 0;
      return [Math.min(...names.map((n) => n.top)) - over, board - Math.max(...names.map((n) => n.bottom))];
    }, above);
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
    await expect
      .poll(async () => Math.min(...(await gaps("[role=group] .answer"))), {
        message: `the first visit, ${width}×${height}`,
      })
      .toBeGreaterThanOrEqual(2);
  }
  await page.keyboard.press("2");
  await page.getByRole("button", { name: "Which finger types which key" }).click();
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height });
    await expect
      .poll(async () => Math.min(...(await gaps("[data-text-window]"))), { message: `a round, ${width}×${height}` })
      .toBeGreaterThanOrEqual(1);
  }
});

test("the browser's zoom makes the letters on the keys bigger", async ({ page }) => {
  await open(page, "learn", {}, true);
  // a letter's size on the glass: its CSS size times the zoom. A zoomed window has fewer CSS pixels
  const letter = async (zoom: number) => {
    await page.setViewportSize({ width: Math.round(1366 / zoom), height: Math.round(768 / zoom) });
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
  await page.setViewportSize({ width: 683, height: 384 });
  await expect(page.locator(".cap.work .num")).toBeVisible();
});

test("at 200 % zoom what a screen says is in sight, and the scroll keys reach what is not", async ({ page }) => {
  await page.setViewportSize({ width: 683, height: 384 });
  await open(page, "welcome", {}, true);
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
  await expect.poll(() => whole("h2.note"), "what the step asks for").toBe(true);
  for (let i = 0; i < 5; i++) await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("heading", { name: "You know the basics" })).toBeVisible();
  await expect.poll(() => whole("[data-frame] .scrolls button"), "the card's buttons").toBe(true);
  await page.keyboard.press("Alt+2");
  await expect(page.getByRole("region", { name: "Text to type" })).toHaveAttribute("aria-busy", "false");
  await page.keyboard.press("Backquote");
  await expect(page.getByRole("region", { name: "Learn Stats" })).toBeVisible();
  await expect.poll(() => whole("[data-numbers], [data-plot]"), "the numbers and the chart").toBe(true);
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "How it works" }).click();
  const last = page.locator("[data-frame] li p").last();
  await expect(last).toBeAttached();
  expect(await whole("[data-frame] li p")).toBe(false);
  for (let i = 0; i < 6; i++) await page.keyboard.press("PageDown");
  await expect.poll(() => whole("[data-frame] li:last-child p"), "the end of the guide").toBe(true);
});
