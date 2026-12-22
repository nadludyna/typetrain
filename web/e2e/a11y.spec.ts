// An automated accessibility scan (axe, WCAG 2.1 A and AA) of every screen
// and layer with a history in it, in both themes (contrast differs) and on a
// laptop and a phone.

import { execFileSync } from "node:child_process";
import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";

const SIZES = [
  { width: 1366, height: 768 },
  { width: 390, height: 844 },
];
const THEMES = ["dark", "light"];
const SCREENS: ("welcome" | "learn" | "practice")[] = ["welcome", "learn", "practice"];

let demo = "";
test.beforeAll(() => {
  demo = execFileSync("go", ["-C", "..", "run", "./tools/demo"], { encoding: "utf8" });
});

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
 * lowContrast lists the board's keys whose letter or number reads under 4.5:1 on what is drawn under it: the fill, or
 * the empty key above it, and over them the number's own chip. axe skips text over a positioned layer. Runs in the page.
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
    const under = key.querySelector(key.classList.contains("poured") ? ".pour" : ".face");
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
      await page.addInitScript(
        (kept) => {
          for (const [k, v] of Object.entries(kept)) localStorage.setItem(`tt.${k}`, JSON.stringify(v));
        },
        { theme },
      );
      await page.goto("/");
      await scan(page, "a new visitor's Basics");
      expect((await page.request.post("/api/import", { data: demo })).ok()).toBe(true);
      await page.evaluate(() => localStorage.setItem("tt.checkedIn", "true"));
      for (const screen of SCREENS) {
        await page.evaluate((s) => localStorage.setItem("tt.screen", JSON.stringify(s)), screen);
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
        if (screen !== "welcome") {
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
