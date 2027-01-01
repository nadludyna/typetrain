// The page under the server's Content-Security-Policy: no screen may need
// anything the policy blocks, and text from an imported file reaches the page
// as text.

import { expect, type Page, test } from "@playwright/test";
import { bring, openReset, untyped } from "./page.ts";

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

test("the first visit, every mode and the reset run under the policy", async ({ page }) => {
  const faults: string[] = []; // a header the browser does not understand is one too
  page.on("console", (m) => /error|warning/.test(m.type()) && faults.push(m.text()));
  const res = await page.goto("/");
  expect(res?.headers()["content-security-policy"]).toContain("script-src 'self'");
  // the first visit asks where to start, before any mode
  await expect(page.getByRole("heading", { name: "Can you type without looking at the keys?" })).toBeVisible();
  await page.keyboard.press("2");
  await expect(page.getByRole("heading", { name: "Can you type without looking at the keys?" })).toHaveCount(0);

  expect(await violations(page)).toEqual([]);
  await bring(page);
  await page.reload(); // with rounds there is something to reset
  for (const mode of ["Learn", "Reinforce"]) {
    await page.getByRole("button", { name: mode, exact: true }).click();
    await page.keyboard.type((await untyped(page)).slice(0, 20), { delay: 60 });
    await expect(await openReset(page)).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
  }
  await page.getByRole("button", { name: /theme$/ }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  expect(await violations(page)).toEqual([]);
  expect(faults).toEqual([]);
});

test("characters typed by mistake in an imported file become no markup", async ({ page }) => {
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
  const a = { count: 40, errEma: 1, timeEma: 200, timedCount: 40, hits: "0".repeat(40) };
  const progress = { unlocked: 6, letters: { a } };
  const ok = await page.request.post("/api/import", { data: { progress, rounds: [round] } });
  expect(ok.status(), await ok.text()).toBe(200);
  await page.reload();
  await page.getByRole("button", { name: "Learn", exact: true }).click();
  await expect(page.locator('[data-key="a"]')).toHaveClass(/\bopen\b/);
  // nothing in those characters became an element
  const injected = await page.evaluate(
    () => document.querySelectorAll("body script, body img, body iframe, body object, body embed").length,
  );
  expect(injected).toBe(0);
  expect(await violations(page)).toEqual([]);
});
