// An automated accessibility scan (axe, WCAG 2.1 A and AA) of every screen
// and layer with a history in it, in both themes (contrast differs), on a
// laptop, in a narrow window and in a laptop's window at 200 % zoom.

import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";
import { AT_GAMES, bring, GAMES, howTo, keep, open, set } from "./page.ts";

const SIZES = [
  { width: 1366, height: 768 },
  { width: 500, height: 900 },
  { width: 683, height: 384 },
];
const THEMES = ["dark", "light"];
const SCREENS: ("basics" | "learn" | "practice")[] = ["basics", "learn", "practice"];

/** scan lists what axe finds on the page as it is now, one line each. */
async function scan(page: Page, state: string) {
  await page.waitForTimeout(450); // the screen's entrance is over
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "best-practice"])
    .analyze();
  const found = violations.flatMap((v) =>
    v.nodes.map((n) => `${v.id} (${v.impact}): ${n.target.join(" ")} — ${n.failureSummary?.split("\n")[1]?.trim()}`),
  );
  expect(found, state).toEqual([]);
}

/**
 * lowContrast lists the board's keys whose letter or number reads under 4.5:1 on what is drawn under it: the key, and
 * over it the number's own chip. axe skips text over a positioned layer. Runs in the page.
 */
function lowContrast(): string[] {
  const ctx = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  if (!ctx) return ["no canvas"];
  const rgba = (css: string) => {
    ctx.clearRect(0, 0, 1, 1);
    ctx.fillStyle = "transparent"; // a colour the canvas cannot read leaves nothing drawn, not the last one
    ctx.fillStyle = css;
    ctx.fillRect(0, 0, 1, 1);
    const [r = 0, g = 0, b = 0, a = 0] = ctx.getImageData(0, 0, 1, 1).data;
    return [r, g, b, a / 255] as const;
  };
  const lum = (c: readonly number[]) => {
    const [r = 0, g = 0, b = 0] = c.map((v) =>
      v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4,
    );
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const out: string[] = [];
  for (const key of document.querySelectorAll<HTMLElement>(".board [data-key][data-lit]")) {
    const [letter, value, caption] = [".legend", ".num", ".caption"].map((part) => key.querySelector(part));
    const under = key.querySelector(".face");
    if (!letter || !under) continue;
    const bg = rgba(getComputedStyle(under).backgroundColor);
    if (!bg[3]) {
      out.push(`${key.dataset.key}: its colour not read`);
      continue;
    }
    for (const text of [letter, value, caption]) {
      if (!text) continue;
      const s = getComputedStyle(text);
      const over = (css: string, on: readonly number[]) => {
        const [r, g, b, a] = rgba(css);
        const k = a * Number(s.opacity);
        return [r, g, b].map((v, i) => v * k + (on[i] ?? 0) * (1 - k));
      };
      const paper = over(s.backgroundColor, bg);
      const [hi, lo] = [lum(over(s.color, paper)), lum(paper)].sort((x, y) => y - x);
      const ratio = ((hi ?? 0) + 0.05) / ((lo ?? 0) + 0.05);
      if (ratio < 4.5) out.push(`${key.dataset.key} ${text.className}: ${ratio.toFixed(1)}:1`);
    }
  }
  return out;
}

for (const size of SIZES) {
  for (const theme of THEMES) {
    test(`accessibility at ${size.width}×${size.height}, ${theme}`, async ({ page }) => {
      await page.setViewportSize(size);
      await keep(page, { theme });
      await page.goto("/");
      await scan(page, "the first visit's question");
      await bring(page);
      for (const screen of SCREENS) {
        await set(page, { checkedIn: true, screen });
        await page.reload();
        await scan(page, screen);
        if (screen === "practice") {
          await page.keyboard.press("Space");
          await expect(page.locator("[data-key='q']")).toHaveRole("button");
          await scan(page, "practice: the settings of a round");
          expect(await page.evaluate(lowContrast), "the keys of the settings").toEqual([]);
          await page.keyboard.press("Escape");
          await page.waitForTimeout(700); // the board turns back before it can show the stats
        }
        if (screen !== "basics") {
          await page.keyboard.press("Backquote");
          await scan(page, `${screen}: stats`);
          expect(await page.evaluate(lowContrast), `${screen}: the board`).toEqual([]);
          await page.locator('[data-key="e"]').hover();
          await expect(page.locator('[data-letter="e"]')).toBeVisible();
          await scan(page, `${screen}: stats, a letter pointed at`);
          await page.keyboard.press("Escape");
        }
      }
    });
  }
}

for (const theme of THEMES)
  test(`accessibility of the mini-games, ${theme}`, async ({ page }) => {
    await open(page, "basics", { theme, ...AT_GAMES, games: { echo: 5, rain: 40, blind: 31 } }, "");
    await scan(page, "the choice of games");
    for (const [, game] of GAMES) {
      await howTo(page, game);
      await scan(page, `how to play ${game}`);
      await page.keyboard.press("Space");
      await expect(page.locator(".chain, .field, .ask")).toBeVisible();
      await scan(page, game);
      await page.keyboard.press("Escape");
    }
  });
