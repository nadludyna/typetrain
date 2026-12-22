// The page under the server's Content-Security-Policy: no screen may need
// anything the policy blocks, and text from an imported file reaches the page
// as text.

import { execFileSync } from "node:child_process";
import { expect, type Page, test } from "@playwright/test";
import { progress } from "./page.ts";

declare global {
  interface Window {
    csp: string[]; // what the policy blocked, gathered by the page
  }
}

/** violations is what the policy blocked since the page loaded. */
const violations = (page: Page) => page.evaluate(() => window.csp);

test.beforeEach(({ page }) =>
  page.addInitScript(() => {
    window.csp = [];
    document.addEventListener("securitypolicyviolation", (e) =>
      window.csp.push(`${e.violatedDirective} ${e.blockedURI}`),
    );
  }),
);

test("the first visit, every mode and its stats run under the policy", async ({ page }) => {
  const res = await page.goto("/");
  expect(res?.headers()["content-security-policy"]).toContain("script-src 'self'");
  // the first visit asks where to start, before any mode
  await expect(page.getByRole("heading", { name: "Can you type without looking at the keys?" })).toBeVisible();
  await page.keyboard.press("2");
  await expect(page.getByRole("heading", { name: "Can you type without looking at the keys?" })).toHaveCount(0);

  const demo = execFileSync("go", ["-C", "..", "run", "./tools/demo"], { encoding: "utf8" });
  expect((await page.request.post("/api/import", { data: demo })).ok()).toBe(true);
  for (const mode of ["Learn", "Practice"]) {
    await page.getByRole("button", { name: mode, exact: true }).click();
    await page.keyboard.press("Backquote");
    await expect(page.getByRole("region", { name: `${mode} Stats` })).toBeVisible();
    await expect(await progress(page)).toBeVisible();
    await page.keyboard.press("Escape");
    await page.keyboard.press("Escape");
    await expect(page.getByRole("region", { name: `${mode} Stats` })).toHaveCount(0);
  }
  await page.getByRole("button", { name: "Switch theme" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  expect(await violations(page)).toEqual([]);
});

test("characters typed by mistake come back from an imported file as text, not markup", async ({ page }) => {
  await page.goto("/");
  // a Learn round where every "a" was typed as one of the characters markup is made of
  const hostile = ["<", ">", "&", '"', "'"];
  const keys = Array.from({ length: 40 }, (_, i) => [
    { char: "a", errors: 1, ms: 200, typed: hostile[i % hostile.length] },
    { char: "s", errors: 0, ms: 200 },
  ]).flat();
  const round = {
    id: "hostile-1",
    mode: "learn",
    length: "words-30",
    wpm: 30,
    accuracy: 50,
    chars: keys.length,
    finishedAt: new Date().toISOString(),
    keys,
  };
  const ok = await page.request.post("/api/import", { data: { progress: { unlocked: 6 }, rounds: [round] } });
  expect(ok.status(), await ok.text()).toBe(200);
  await page.reload();
  await page.getByRole("button", { name: "Learn", exact: true }).click();
  await page.keyboard.press("Backquote");
  await expect(page.getByRole("region", { name: "Learn Stats" })).toBeVisible();
  // whatever the stats show of those characters is text: nothing in them became an element
  const injected = await page.evaluate(
    () => document.querySelectorAll("body script, body img, body iframe, body object, body embed").length,
  );
  expect(injected).toBe(0);
  expect(await violations(page)).toEqual([]);
});
