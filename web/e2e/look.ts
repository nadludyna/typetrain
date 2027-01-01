// Look at every screen: node e2e/look.ts [--against main] [--out <dir>] [--port 3300] [--only learn], from web/.
// Builds this code (and, with --against, that git ref beside it), serves each on --port, and photographs every state
// below at two window sizes in both themes. Each photo is checked with the layout check (layout.ts) and what it finds
// is printed. --out (look/ at the top of the repository by default, which git ignores) gets one folder per side and an
// index.html that puts each photo of the ref beside this code's, so looking at a change costs seconds. --only keeps the
// states whose name contains it; several, set apart by commas; =name is that state alone. TT_CHROMIUM names a Chromium
// to run where Playwright's own is missing.

import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { chromium, type Page } from "@playwright/test";
import type { PracticeStats } from "../src/core/api-types.ts";
import { layoutProblems } from "./layout.ts";
import { atEnd, bring, finishes, goOn, keep, openReset, untyped } from "./page.ts";
import { args, repo, serve, sides } from "./sides.ts";

const out = resolve(args.out ?? join(repo, "look"));
const port = Number(args.port ?? 3300);
const url = `http://localhost:${port}`;
const SIZES = [
  { width: 1920, height: 1080 },
  { width: 1320, height: 660 },
];
const THEMES = ["dark", "light"];

/** typeSome types the first n letters of the text shown. */
async function typeSome(page: Page, n: number) {
  await page.keyboard.type((await untyped(page)).slice(0, n), { delay: 90 });
}

/** typeRound types the text shown to its end, as it grows, until the round's result, or a card, is there; the letters at
 * `wrongAt` are typed wrong, so there are mistakes to show. */
async function typeRound(page: Page, wrongAt = [7, 40]) {
  let n = 0;
  for (let tries = 0; tries < 40 && !(await page.locator("[role=status]").count()); tries++) {
    for (const ch of await untyped(page)) {
      const wrong = wrongAt.includes(n) && ch !== " ";
      n++;
      await page.keyboard.press(wrong ? (ch === "x" ? "z" : "x") : ch === " " ? "Space" : ch, { delay: 0 });
      await page.waitForTimeout(50); // a speed the server takes for a person's
    }
    await page.waitForTimeout(150);
  }
}

type Standing = Partial<PracticeStats["standing"]>;
/** passLevel types a round of Practice after which the server says this standing. */
async function passLevel(page: Page, standing: Standing, before: Standing = { level: 2, fill: 80 }) {
  let now = before;
  await page.route("**/api/practice/stats", async (route) => {
    const response = await route.fetch();
    const body: PracticeStats = await response.json();
    body.standing = { ...body.standing, ...now };
    await route.fulfill({ response, json: body });
  });
  await page.reload();
  await page.locator("[data-text] > span").first().waitFor();
  now = standing;
  await typeRound(page);
  await page.waitForTimeout(600); // the row has settled
}

/** loseServer cuts the page off its server, which it finds when it asks for a round's next words. */
async function loseServer(page: Page) {
  await page.route("**/api/**", (route) => route.abort());
  await typeSome(page, 60);
  await page.locator("[data-toasts] > *").waitFor();
}

interface State {
  name: string;
  kept: Record<string, unknown>;
  demo?: boolean;
  act?: (page: Page) => Promise<void>;
}
const STATES: State[] = [
  { name: "first-visit", kept: {} }, // the question before any mode
  // what comes before each stage
  ...["basics", "learn", "practice"].map((stage) => ({
    name: `intro-${stage}`,
    kept: { checkedIn: true, screen: stage, intro: stage },
    act: async (p: Page) => {
      await p.locator(".parts .ahead").waitFor({ state: "detached" }); // every part has come
      await p.waitForTimeout(2200);
    },
  })),
  { name: "basics", kept: { checkedIn: true } },
  {
    name: "basics-line-typed",
    kept: { checkedIn: true },
    act: async (p) => {
      for (const k of "fjx") await p.keyboard.press(k); // two keys of a round, and a wrong one
    },
  },
  {
    name: "basics-keys", // some letters found, and a wrong key
    kept: {
      checkedIn: true,
      basics: { step: "keys", round: 0, done: ["hands", "ladder"], found: { f: 3, j: 3, d: 3, k: 2, s: 2, l: 1 } },
    },
    act: (p) => p.keyboard.press("q"),
  },
  { name: "basics-end", kept: { checkedIn: true, ...atEnd(31, 38, 44) } },
  { name: "basics-end-ready", kept: { checkedIn: true, ...atEnd(31, 38, 44, 52, 66) } },
  { name: "progress", kept: { screen: "progress", checkedIn: true }, demo: true },
  { name: "progress-empty", kept: { screen: "progress", checkedIn: true } },
  { name: "learn", kept: { screen: "learn", checkedIn: true } },
  { name: "learn-typing", kept: { screen: "learn", checkedIn: true }, act: (p) => typeSome(p, 8) },
  {
    name: "learn-mistakes", // letters typed past a word, a wrong letter, a word skipped
    kept: { screen: "learn", checkedIn: true },
    act: async (p) => {
      const text = await untyped(p);
      const [first = ""] = text.split(" ");
      const next = text[first.length + 1] === "x" ? "z" : "x";
      for (const k of [...first, "n", "t", "Space", next, "Space"]) await p.keyboard.press(k);
    },
  },
  {
    name: "learn-round-done", // what it got, and what is next
    kept: { screen: "learn", checkedIn: true },
    demo: true,
    act: async (p) => {
      await typeRound(p);
      await p.waitForTimeout(600); // the keys have filled
    },
  },
  {
    // the round masters the last letter: Learn's end
    name: "learn-finish",
    kept: { screen: "learn", checkedIn: true },
    act: async (p) => {
      await finishes(p);
      await typeRound(p);
      await p.getByRole("heading", { name: "You've learned all 26 letters" }).waitFor();
    },
  },
  { name: "practice", kept: { screen: "practice", checkedIn: true }, demo: true },
  {
    // the round has passed a level: its end says so
    name: "practice-level-passed",
    kept: { screen: "practice", checkedIn: true },
    demo: true,
    act: (p) => passLevel(p, { level: 3, fill: 0 }),
  },
  {
    // and its first round is under way
    name: "practice-next-level",
    kept: { screen: "practice", checkedIn: true },
    demo: true,
    act: async (p) => {
      await passLevel(p, { level: 3, fill: 0 });
      await goOn(p);
      await typeSome(p, 30);
      await p.locator("[data-level]").waitFor();
    },
  },
  {
    // no level is left after this one
    name: "practice-last-level",
    kept: { screen: "practice", checkedIn: true },
    demo: true,
    act: (p) => passLevel(p, { level: 10, fill: 100 }, { level: 10, fill: 80 }),
  },
  { name: "practice-round-done", kept: { screen: "practice", checkedIn: true }, act: (p) => typeRound(p) }, // a step to the next level,
  {
    name: "practice-typing",
    kept: { screen: "practice", checkedIn: true },
    demo: true,
    act: (p) => typeSome(p, 12),
  },
  { name: "practice-first", kept: { screen: "practice", checkedIn: true } }, // no round yet
  // a typist some way in: its letters partly filled
  { name: "learn-midway", kept: { screen: "learn", checkedIn: true }, demo: true },
  // the question of the footer: what to erase
  {
    name: "reset",
    kept: { screen: "learn", checkedIn: true },
    demo: true,
    act: async (p) => (await openReset(p)).waitFor(),
  },
  // a message: the next words did not come
  { name: "message", kept: { screen: "practice", checkedIn: true }, demo: true, act: loseServer },
];

/** asked: --only names the state, or there is no --only. */
const asked = ({ name }: State) =>
  !args.only || args.only.split(",").some((o) => (o.startsWith("=") ? name === o.slice(1) : name.includes(o)));

/** PHOTOS is each state asked for at every size in both themes. */
const PHOTOS = STATES.filter(asked).flatMap((state) =>
  SIZES.flatMap((size) =>
    THEMES.map((theme) => ({ state, size, theme, file: `${state.name}-${theme}-${size.width}.png` })),
  ),
);

/** shoot takes every photo of the site served on :port into dir; it returns what the layout check found. */
async function shoot(dir: string): Promise<string[]> {
  mkdirSync(dir, { recursive: true });
  const browser = await chromium.launch({ executablePath: process.env.TT_CHROMIUM || undefined });
  const found: string[] = [];
  try {
    for (const { state, size, theme, file } of PHOTOS) {
      // a new browser for each: a new guest, whose data is only what the state asks for
      const context = await browser.newContext({ baseURL: url, viewport: size });
      const page = await context.newPage();
      await keep(page, { ...state.kept, theme });
      await page.goto("/");
      if (state.demo) {
        await bring(page);
        await page.reload();
      }
      await page.waitForTimeout(900);
      await state.act?.(page);
      await page.waitForTimeout(500);
      await page.screenshot({ path: join(dir, file) });
      for (const p of await page.evaluate(layoutProblems)) found.push(`${file}: ${p}`);
      await context.close();
    }
  } finally {
    await browser.close();
  }
  return found;
}

const folder = (name: string) => name.replace(/[^a-z0-9.-]+/gi, "-");
const names: string[] = [];
await sides(port, async (all) => {
  for (const side of all) {
    const dir = join(out, folder(side.name));
    await serve(side, port, async () => {
      const found = await shoot(dir);
      console.log(`\n${side.name}: ${PHOTOS.length} photos in ${dir}`);
      console.log(found.length ? found.map((f) => `  ${f}`).join("\n") : "  the layout check found nothing");
    });
    names.push(side.name);
  }
});

// one page to look through: each photo in a row, the ref's beside this code's
const rows = PHOTOS.map(({ file }) => {
  const cells = names.map((name) => `<td><img src="${folder(name)}/${file}" loading="lazy"></td>`).join("");
  return `<tr><th>${file}</th>${cells}</tr>`;
});
writeFileSync(
  join(out, "index.html"),
  `<!doctype html><meta charset="utf-8"><title>look</title><style>body{font:14px sans-serif;background:#222;color:#eee}img{max-width:46vw;border:1px solid #555}th{text-align:left;vertical-align:top;width:10em}</style><table><tr><th></th>${names.map((name) => `<th>${name}</th>`).join("")}</tr>${rows.join("")}</table>`,
);
console.log(`\nopen ${join(out, "index.html")}`);
