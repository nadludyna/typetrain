// The frame of the page (header, footer, messages) in every window, and what a hammered shortcut or button leaves on
// the screen.

import { execFileSync } from "node:child_process";
import { expect, type Page, test } from "@playwright/test";

let demo = "";
test.beforeAll(() => {
  demo = execFileSync("go", ["-C", "..", "run", "./tools/demo"], { encoding: "utf8" });
});

/** open opens a mode on the demo's rounds, with the first visit's question answered. */
async function open(page: Page, screen: "welcome" | "learn" | "practice", kept: Record<string, unknown> = {}) {
  await page.addInitScript(
    (all) => {
      for (const [k, v] of Object.entries(all))
        if (localStorage.getItem(`tt.${k}`) === null) localStorage.setItem(`tt.${k}`, JSON.stringify(v));
    },
    { checkedIn: true, screen, ...kept },
  );
  await page.goto("/");
  expect((await page.request.post("/api/import", { data: demo })).ok()).toBe(true);
  await page.reload();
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
      const screens = [...document.querySelectorAll("[data-frame] > .stack > *")];
      return {
        pictures: document.querySelectorAll(".picture").length,
        opacity: screens.map((el) => getComputedStyle(el).opacity).filter((o) => o !== "0"),
      };
    });
  await expect.poll(left).toEqual({ pictures: 0, opacity: ["1"] });
}

const SCREEN = "document.querySelector('[data-frame] > .stack > :not(.picture):not(.under)')";

test("the modes' keys hammered: the screen changes twice a second at most, and the last key wins", async ({ page }) => {
  await open(page, "learn");
  const changes = await watch(page, SCREEN);
  for (let i = 0; i < 30; i++) {
    await page.keyboard.press(`Alt+${(i % 3) + 1}`);
    await page.waitForTimeout(40);
  }
  await expect(page.getByRole("button", { name: "Practice", exact: true })).toHaveAttribute("aria-current", "page");
  await expect(page.locator("[data-switches]").getByRole("spinbutton").first()).toBeVisible();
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
    "[...document.querySelectorAll('header [aria-current], header [aria-keyshortcuts=Backquote]')].map((e) => e.textContent + e.ariaPressed).join()",
  );
  await hammer(Array.from({ length: 24 }, (_, i) => ["Alt+1", "Alt+3", "Backquote", "Alt+2"][i % 4] ?? ""));
  await expect(page.getByRole("button", { name: "Learn", exact: true })).toHaveAttribute("aria-current", "page");
  await clean(page);
  twiceASecond(await modes());
  // the button that hides the board
  const board = await watch(page, "document.querySelector('header [aria-keyshortcuts=\"Alt+K\"]').ariaPressed");
  await hammer(Array.from({ length: 21 }, () => "Alt+k"));
  await expect(page.getByRole("button", { name: "Keyboard", exact: true })).toHaveAttribute("aria-pressed", "false");
  twiceASecond(await board());
});

test("the panel of Start over hammered comes and goes twice a second at most, and takes no click once closed", async ({
  page,
}) => {
  await open(page, "practice");
  const panel = page.locator("#reset");
  const changes = await watch(page, "!!document.querySelector('#reset')");
  const button = page.getByRole("button", { name: "Start over" });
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
  await expect(panel.getByRole("button", { name: "Cancel" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(panel).toHaveCount(0);
  twiceASecond(await changes());
});

test("the stats' key, the guide and the modes hammered together leave one whole screen", async ({ page }) => {
  await open(page, "practice");
  const changes = await watch(page, SCREEN);
  const guide = page.getByRole("button", { name: "How it works" });
  for (let i = 0; i < 6; i++) {
    for (const key of ["Backquote", "Alt+2", "Backquote", "Tab", "Escape", "Alt+3"]) {
      await page.keyboard.press(key);
      await page.waitForTimeout(25);
    }
    await guide.click();
  }
  await page.keyboard.press("Escape");
  await expect(page.locator("[data-switches]").getByRole("spinbutton").first()).toBeVisible();
  await clean(page);
  twiceASecond(await changes());
  // an odd number of presses: the stats are open, and nothing else
  for (let i = 0; i < 9; i++) await page.keyboard.press("Backquote");
  await expect(page.getByRole("region", { name: "Practice Stats" })).toBeVisible();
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
    await page.addInitScript((v) => localStorage.setItem("tt.checkedIn", JSON.stringify(v)), checkedIn);
    await page.goto("/");
    await ready(page);
    const seen = await boardSeen(page);
    await page.keyboard.press(key);
    await expect(page.locator("[data-text] > span[data-m]").first()).toBeVisible();
    await page.waitForTimeout(300);
    expect(await seen()).toEqual({ opacity: 1, tops: 1 });
  });

test("the stats' key takes the place of a guide just asked for, as the stats' button does", async ({ page }) => {
  await open(page, "learn");
  await page.keyboard.press("Alt+3");
  await page.getByRole("button", { name: "How it works" }).click();
  await page.keyboard.press("Backquote");
  const stats = page.getByRole("region", { name: "Practice Stats" });
  await expect(stats).toBeVisible();
  await page.waitForTimeout(700);
  await page.keyboard.press("Escape");
  await expect(stats).toHaveCount(0);
  await expect(page.locator("[data-switches]").getByRole("spinbutton").first()).toBeVisible();
  await clean(page);
});

test("the page has its keys back at once when the stats and the guide close, however soon", async ({ page }) => {
  await open(page, "practice");
  await page.keyboard.press("Backquote");
  await expect(page.getByRole("region", { name: "Practice Stats" })).toBeVisible();
  await page.keyboard.press("Escape");
  // the stats may still be on the screen: the key is the text's already
  const first = (await page.locator("[data-text] > span[data-m='0']").first().textContent()) ?? "a";
  await page.keyboard.press(first);
  await expect(page.locator("[data-text] > span[data-m='1']")).toHaveCount(1);
  await page.waitForTimeout(700);
  await page.getByRole("button", { name: "How it works" }).click();
  await page.keyboard.press("Escape");
  await page.keyboard.press("Alt+k");
  await expect(page.locator(".board")).toBeHidden();
  await clean(page);
});

test("the theme and the language hammered: every click counts, and the page changes twice a second at most", async ({
  page,
}) => {
  await open(page, "practice", { theme: "dark" });
  const hammer = async (name: RegExp, times: number) => {
    const box = await page.getByRole("banner").getByRole("button", { name }).boundingBox();
    for (let i = 0; i < times; i++) {
      await page.mouse.click((box?.x ?? 0) + (box?.width ?? 0) / 2, (box?.y ?? 0) + (box?.height ?? 0) / 2);
      await page.waitForTimeout(40);
    }
    await page.waitForTimeout(1100); // the last change has come
  };
  const changes = await watch(page, "document.documentElement.dataset.theme + document.documentElement.lang");
  // the clicks that fall into the picture the browser animates count too: an odd number is the other theme
  await hammer(/theme/i, 15);
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await hammer(/language/i, 8); // twice round the three, and two more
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

for (const width of [1366, 1000, 700, 390]) {
  test(`the header's buttons keep their slots on every screen, ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 768 });
    await open(page, "practice");
    // in the page's own order, the ones that do not apply too
    const slots = () =>
      page.evaluate(() =>
        [...document.querySelectorAll("header button, header a")]
          .map((el) => Math.round(el.getBoundingClientRect().left))
          .join(" "),
      );
    const place = await slots();
    for (const [key, what] of [
      ["Backquote", "the stats"],
      ["Escape", "Practice"],
      ["Alt+1", "Basics"],
      ["Alt+2", "Learn"],
      ["Alt+k", "Learn with the keyboard hidden"],
    ] as const) {
      await page.keyboard.press(key);
      await page.waitForTimeout(600);
      expect(await slots(), what).toBe(place);
    }
    await page.keyboard.press("Alt+k");
    // a new visitor, with nothing to start over
    expect((await page.request.post("/api/reset")).ok()).toBe(true);
    await page.reload();
    await ready(page);
    await expect(page.getByRole("button", { name: "Start over" })).toBeHidden();
    expect(await slots(), "before any round").toBe(place);
  });
}

test("no window scrolls sideways or cuts a control, from 320 to 2560 px", async ({ page }) => {
  test.slow(); // every width, screen and language
  for (const lang of ["en", "pl", "ru"]) {
    await page.goto("/");
    await page.evaluate((l) => {
      localStorage.clear();
      localStorage.setItem("tt.lang", JSON.stringify(l));
    }, lang);
    for (const screen of ["practice", "learn"] as const) {
      await page.evaluate((s) => localStorage.setItem("tt.screen", JSON.stringify(s)), screen);
      await open(page, screen);
      for (const [width, height] of [
        [320, 480],
        [342, 192], // a laptop at 400 % zoom
        [360, 640],
        [640, 480],
        [683, 384],
        [768, 1024],
        [820, 600],
        [960, 540],
        [1024, 768],
        [1366, 480],
        [2560, 1440],
      ] as const) {
        await page.setViewportSize({ width, height });
        await page.waitForTimeout(150);
        const off = await page.evaluate(() => {
          const out = [
            ...document.querySelectorAll("header button, header a, main button, [role=spinbutton], footer a"),
          ]
            .filter((el) => el.checkVisibility({ visibilityProperty: true, opacityProperty: true }))
            .filter((el) => {
              const r = el.getBoundingClientRect();
              return r.left < 0 || r.right > innerWidth;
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

test("a message takes the place of the footer's hints and covers nothing", async ({ page }) => {
  await open(page, "practice");
  await page.route("**/api/export", (route) => route.fulfill({ status: 500, json: { error: "internal error" } }));
  await page.keyboard.press("Backquote");
  await page.getByRole("button", { name: "Export" }).click();
  const message = page.getByText("The server is daydreaming");
  await expect(message).toBeVisible();
  await expect(page.locator("[data-keys]")).toHaveCSS("opacity", "0");
  const [said, board] = [await message.boundingBox(), await page.locator(".board").boundingBox()];
  expect(said?.y).toBeGreaterThanOrEqual((board?.y ?? 0) + (board?.height ?? 0));
  await page.waitForTimeout(5200);
  await page.keyboard.press("Shift");
  await expect(message).toHaveCount(0);
  await expect(page.locator("[data-keys]")).toHaveCSS("opacity", "1");
});

test("a tip comes from the keyboard too, stays inside the window and goes with Escape", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page, "practice");
  const tip = page.getByRole("tooltip");
  for (const control of [
    page.getByRole("spinbutton", { name: /^Speed goal/ }),
    page.getByRole("group", { name: "Mistakes" }).getByRole("button", { name: "2" }),
    page.getByRole("button", { name: "How it works" }),
  ]) {
    await control.focus();
    await expect(tip).toHaveCSS("opacity", "1");
    const box = await tip.boundingBox();
    expect(box?.x).toBeGreaterThanOrEqual(0);
    expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(390);
  }
  await page.keyboard.press("Escape");
  await expect(tip).toHaveCSS("opacity", "0");
});

test("starting over: the panel is inside every window", async ({ page }) => {
  await open(page, "practice", { lang: "ru" });
  for (const [width, height] of [
    [320, 640],
    [683, 400],
    [1366, 768],
  ] as const) {
    await page.setViewportSize({ width, height });
    await page.locator("[data-reset] button").first().click();
    const box = await page.getByRole("dialog").boundingBox();
    expect(box?.x, `${width} px`).toBeGreaterThanOrEqual(0);
    expect((box?.x ?? 0) + (box?.width ?? 0), `${width} px`).toBeLessThanOrEqual(width);
    expect((box?.y ?? 0) + (box?.height ?? 0), `${width} px`).toBeLessThanOrEqual(height);
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
  }
});

test("in forced colours the chosen mode and settings are still marked", async ({ page }) => {
  await page.emulateMedia({ forcedColors: "active" });
  await open(page, "practice");
  const fill = (name: string) =>
    page.getByRole("button", { name, exact: true }).evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(await fill("Practice")).not.toBe(await fill("Learn"));
  expect(await fill("30 words")).not.toBe(await fill("15 s"));
  expect(await fill("No limit")).not.toBe(await fill("2"));
});

/** type types the next letters of the text, as many as asked or to the end of the round. */
async function type(page: Page, most = Number.POSITIVE_INFINITY) {
  for (let n = 0; n < most; ) {
    const left = await page
      .locator("[data-text] > span[data-m='0']:not(.invisible)")
      .evaluateAll((all) => all.map((el) => el.textContent).join(""));
    await page.keyboard.type(left.slice(0, most - n), { delay: 30 }); // the server turns down a faster round
    n += left.length;
    if (await page.locator("[data-last-round]").count()) return;
    await page.waitForTimeout(300); // the next words, or the round's numbers, come
  }
}

test("after a round the numbers, the settings and the key hints have room in a narrow window", async ({ page }) => {
  await open(page, "practice", { lang: "ru" }); // the longest words
  await type(page);
  await expect(page.locator("[data-last-round]")).toBeVisible();
  for (const width of [320, 360, 383, 384, 640, 960]) {
    await page.setViewportSize({ width, height: 740 });
    await page.waitForTimeout(150);
    const bad = await page.evaluate(() => {
      const box = (el: Element | null | undefined) => el?.getBoundingClientRect();
      const numbers = box(document.querySelector("[data-last-round]"));
      const text = box(document.querySelector("[data-text]")?.parentElement);
      const out: string[] = [];
      if (document.documentElement.scrollWidth > innerWidth) out.push("the page scrolls sideways");
      for (const el of document.querySelectorAll("[data-switches] .tray, [data-switches] span[aria-hidden]")) {
        const r = box(el);
        if (!r || !numbers || !text) continue;
        if (r.bottom > text.top) out.push(`over the text: ${el.textContent}`);
        if (r.left < numbers.right && r.right > numbers.left && r.top < numbers.bottom && r.bottom > numbers.top)
          out.push(`over the numbers: ${el.textContent}`);
      }
      return out;
    });
    expect(bad, `${width} px`).toEqual([]);
  }
});

test("the browser's font size makes the whole page bigger", async ({ page }) => {
  await open(page, "practice");
  const height = () =>
    page.getByRole("button", { name: "Practice", exact: true }).evaluate((el) => el.getBoundingClientRect().height);
  const usual = await height();
  const client = await page.context().newCDPSession(page);
  await client.send("Page.setFontSizes", { fontSizes: { standard: 24 } });
  await page.reload();
  await ready(page);
  expect(await height()).toBeCloseTo(usual * 1.5, 0);
  const goal = await page.locator("[data-switches]").getByText("Goal", { exact: true }).boundingBox();
  expect(goal?.x).toBeGreaterThan(0);
  // the keys grow too, so the page may scroll, but a round's text and its board fit the window together
  expect(await page.locator("[data-frame]").evaluate((el) => el.getBoundingClientRect().height <= innerHeight)).toBe(
    true,
  );
});

test("a picked goal shows at once, however slow the server, and every press counts", async ({ page }) => {
  await open(page, "practice");
  const sent: unknown[] = [];
  await page.route("**/api/practice/step", async (route) => {
    sent.push(route.request().postDataJSON());
    await new Promise((done) => setTimeout(done, 400));
    await route.continue();
  });
  const goal = page.getByRole("spinbutton", { name: "Speed goal" });
  await goal.focus();
  for (let i = 0; i < 4; i++) await page.keyboard.press("ArrowUp");
  expect(await goal.getAttribute("aria-valuetext")).toBe("70 wpm");
  await page.waitForTimeout(1600);
  expect(await goal.getAttribute("aria-valuetext")).toBe("70 wpm");
  expect(sent.length).toBeLessThanOrEqual(2);
  // a goal the server does not take goes back
  await page.unroute("**/api/practice/step");
  await page.route("**/api/practice/step", (route) =>
    route.fulfill({ status: 500, json: { error: "internal error" } }),
  );
  await page.keyboard.press("ArrowUp");
  await expect(goal).toHaveAttribute("aria-valuetext", "70 wpm");
});

test("a server that was away is asked again: the page and the next text come by themselves", async ({ page }) => {
  await open(page, "practice");
  let away = true;
  await page.route("**/api/**", (route) => (away ? route.abort() : route.continue()));
  await page.reload();
  await expect(page.getByText("The server is daydreaming")).toBeVisible();
  away = false;
  await expect(page.locator(".board")).toBeVisible({ timeout: 8000 });
  await expect(page.getByRole("spinbutton").first()).toBeVisible();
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

test("a mouse brushed while typing does not bring the controls back; a move after it and Shift+Tab do", async ({
  page,
}) => {
  await open(page, "practice");
  const head = page.locator(".calm").first();
  await type(page, 1);
  await expect(head).toHaveCSS("opacity", "0");
  const changes = await watch(page, "document.querySelector('.calm').classList.contains('away')");
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press("a");
    await page.mouse.move(300 + i, 300);
  }
  expect((await changes()).count).toBe(0);
  await page.waitForTimeout(600);
  await page.mouse.move(400, 300);
  await expect(head).toHaveCSS("opacity", "1");
  await page.waitForTimeout(600);
  await page.keyboard.press("a");
  await expect(head).toHaveCSS("opacity", "0");
  await page.waitForTimeout(600);
  await page.keyboard.press("Shift+Tab");
  await expect(head).toHaveCSS("opacity", "1");
});
