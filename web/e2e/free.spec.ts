// Free typing: the typist picks the words and the length, and nothing else changes them.

import { expect, type Page, test } from "@playwright/test";
import type { FreeStats, PortionRequest, PracticeStats, Result } from "../src/core/api-types.ts";
import { en } from "../src/core/texts/en.ts";
import { pl } from "../src/core/texts/pl.ts";
import { ru } from "../src/core/texts/ru.ts";
import { count, lastRound, open, options, untyped } from "./page.ts";

const LEVELS = ["200", "500", "1k", "2k", "3k", "5k", "7.5k", "10k", "15k", "25k"];
const LENGTHS = ["15 words", "30 words", "60 words", "15 seconds", "30 seconds", "60 seconds"];
const value = (page: Page, name: string) => options(page).getByRole("radio", { name, exact: true });
const picked = (page: Page) =>
  options(page)
    .getByRole("radio", { checked: true })
    .evaluateAll((all) => all.map((el) => el.getAttribute("aria-label")));

test("every word level and length is there to pick, and a pick is kept", async ({ page }) => {
  await open(page, "free", {}, "");
  const names = await options(page)
    .getByRole("radio")
    .evaluateAll((all) => all.map((el) => el.getAttribute("aria-label")));
  expect(names).toEqual([...LEVELS.map((n) => `top ${n} words`), ...LENGTHS]);
  expect(await picked(page)).toEqual(["top 200 words", "30 words"]);
  const asked = page.waitForRequest(
    (r) => r.url().endsWith("/api/free/portion") && (r.postDataJSON() as PortionRequest).kind === "sprint",
  );
  await value(page, "top 5k words").click();
  await value(page, "15 seconds").click();
  expect((await asked).postDataJSON()).toMatchObject({ level: 6, start: true });
  await expect(count(page)).toHaveText("15 s");
  await page.reload();
  await expect.poll(() => picked(page)).toEqual(["top 5k words", "15 seconds"]);
});

test("a time round ends when its time is up, and moves nothing in Reinforce", async ({ page }) => {
  test.slow(); // 15 seconds of typing
  await open(page, "free", { length: "time-15" });
  const practice = async (): Promise<PracticeStats> => (await page.request.get("/api/practice/stats?since=0")).json();
  const before = await practice();
  const saved = page.waitForRequest("**/api/free/results");
  while (!(await lastRound(page).isVisible())) {
    await page.keyboard.type((await untyped(page)).slice(0, 12), { delay: 70 });
  }
  const sent: Result = (await saved).postDataJSON();
  expect(sent).toMatchObject({ kind: "sprint", length: "time-15", level: 1 });
  expect(sent.perSecond).toHaveLength(15);
  const free: FreeStats = await (await page.request.get("/api/free/stats?since=0")).json();
  expect(free.history.count).toBe(1);
  expect(await practice()).toEqual(before);
});

test("the row steps back while a round is typed and takes no click", async ({ page }) => {
  await open(page, "free", {}, "");
  await page.keyboard.type((await untyped(page)).slice(0, 8), { delay: 60 });
  await expect(value(page, "60 words")).toBeDisabled();
  await expect(options(page)).toHaveCSS("opacity", "0.3");
});

for (const [lang, table] of Object.entries({ en, pl, ru }))
  test(`the row and the header have room in every window (${lang})`, async ({ page }) => {
    await open(page, "free", { lang, level: 10, length: "time-60" }, "");
    await expect(page.getByRole("button", { name: table["nav.free"], exact: true })).toBeVisible();
    for (const width of [
      1920, 1366, 1280, 1024, 960, 900, 800, 768, 700, 683, 672, 660, 640, 639, 560, 500, 400, 340,
    ]) {
      await page.setViewportSize({ width, height: 720 });
      const off = () =>
        page.evaluate(() => {
          const out: string[] = [];
          const boxes = (of: string) =>
            [...document.querySelectorAll<HTMLElement>(of)].map((el) => ({ el, r: el.getBoundingClientRect() }));
          for (const of of [".options .group", "header > *"]) {
            const all = boxes(of);
            for (const { el, r } of all)
              if (r.left < 0 || r.right > innerWidth + 0.5) out.push(`${el.className} leaves the window`);
            for (const [i, a] of all.entries())
              for (const b of all.slice(i + 1))
                if (
                  a.r.left < b.r.right - 0.5 &&
                  b.r.left < a.r.right - 0.5 &&
                  a.r.top < b.r.bottom - 0.5 &&
                  b.r.top < a.r.bottom - 0.5
                )
                  out.push(`${a.el.className} is over ${b.el.className}`);
          }
          for (const { el } of boxes("header button, .options label"))
            if (el.scrollWidth > el.clientWidth + 1 || el.clientHeight > 60) out.push(`${el.textContent} does not fit`);
          if (document.documentElement.scrollWidth > innerWidth) out.push("the page is wider than the window");
          // from 960 px on the row is one line, and so is it in smaller words down to 640
          const tops = new Set(boxes(".options .group").map(({ r }) => Math.round(r.top + r.height / 2)));
          if (innerWidth >= 640 && tops.size > 1) out.push("the row breaks into two lines");
          return out;
        });
      await expect.soft.poll(off, { message: `${width} px`, timeout: 2000 }).toEqual([]); // the row settles in a frame or two
    }
  });
