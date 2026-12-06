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
const SCREENS: ("welcome" | "learn" | "reinforce")[] = ["welcome", "learn", "reinforce"];

let demo = "";
test.beforeAll(() => {
  demo = execFileSync("go", ["-C", "..", "run", "./tools/demo"], { encoding: "utf8" });
});

/** scan lists what axe finds on the page as it is now, one line each. */
async function scan(page: Page, state: string) {
  await page.waitForTimeout(450); // the screen's entrance is over
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  const found = violations.flatMap((v) =>
    v.nodes.map((n) => `${v.id} (${v.impact}): ${n.target.join(" ")} — ${n.failureSummary?.split("\n")[1]?.trim()}`),
  );
  expect(found, state).toEqual([]);
}

/**
 * lowContrast lists the heatmap's keys whose letter or percentage reads under
 * 4.5:1 on the key. Axe skips text on a gradient, and a key's face is one: its
 * colour is the stop at 45 %. Runs in the page.
 */
function lowContrast(): string[] {
  const ctx = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  if (!ctx) return ["no canvas"];
  const rgba = (css: string) => {
    ctx.clearRect(0, 0, 1, 1);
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
  for (const key of document.querySelectorAll("section[aria-label] [data-key]")) {
    const face = key.firstElementChild;
    const pct = face?.querySelector(".font-mono");
    if (!face || !pct) continue; // only the keys with a percentage are the heatmap's
    const stop = /(color\([^)]*\)|rgba?\([^)]*\)) 45%/.exec(getComputedStyle(face).backgroundImage)?.[1];
    if (!stop) continue;
    const bg = rgba(stop);
    for (const text of [face, pct]) {
      const s = getComputedStyle(text);
      const [r, g, b, a] = rgba(s.color);
      const k = a * Number(s.opacity);
      const ink = [r, g, b].map((v, i) => v * k + (bg[i] ?? 0) * (1 - k));
      const [hi, lo] = [lum(ink), lum(bg)].sort((x, y) => y - x);
      const ratio = ((hi ?? 0) + 0.05) / ((lo ?? 0) + 0.05);
      if (ratio < 4.5)
        out.push(`${key.getAttribute("data-key")} ${text === pct ? "%" : "letter"}: ${ratio.toFixed(1)}:1`);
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
        { welcomed: true, theme },
      );
      await page.goto("/");
      await scan(page, "a new visitor's Basics");
      expect((await page.request.post("/api/import", { data: demo })).ok()).toBe(true);
      await page.evaluate(() => localStorage.setItem("tt.checkedIn", "true"));
      for (const screen of SCREENS) {
        await page.evaluate((s) => localStorage.setItem("tt.screen", JSON.stringify(s)), screen);
        await page.reload();
        await scan(page, screen);
        if (screen !== "welcome") {
          await page.keyboard.press("Backquote");
          await scan(page, `${screen}: stats`);
          expect(await page.evaluate(lowContrast), `${screen}: the heatmap`).toEqual([]);
          await page.keyboard.press("Escape");
        }
        await page.keyboard.press("Escape");
        await expect(page.getByRole("dialog")).toBeVisible();
        await scan(page, `${screen}: settings`);
        await page.keyboard.press("Escape");
      }
    });
  }
}
