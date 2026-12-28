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
import type { LearnResult, LearnStats, PracticeResult, PracticeStats } from "../src/core/api-types.ts";
import { layoutProblems } from "./layout.ts";
import { AT_GAMES, bring, howTo, keep, openReset, opensLetter, progress, startGame, untyped } from "./page.ts";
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

/** typeRound types the text shown to its end, as it grows, until the round's numbers stand above the next one's text (or
 * until: what else ends it, a card); the letters at `wrongAt` are typed wrong, so the stats have mistakes to show. */
async function typeRound(page: Page, until = "[data-last-round]", wrongAt = [7, 40]) {
  let n = 0;
  for (let tries = 0; tries < 40 && !(await page.locator(until).count()); tries++) {
    for (const ch of await untyped(page)) {
      const wrong = wrongAt.includes(n) && ch !== " ";
      n++;
      await page.keyboard.press(wrong ? (ch === "x" ? "z" : "x") : ch === " " ? "Space" : ch, { delay: 0 });
      await page.waitForTimeout(50); // a speed the server takes for a person's
    }
    await page.waitForTimeout(150);
  }
}

/** opensLastLetter makes the end of the next round open the last letter. */
async function opensLastLetter(page: Page) {
  await opensLetter(page);
  await page.route("**/api/learn/stats?*", async (route) => {
    const response = await route.fetch();
    const body: LearnStats = await response.json();
    for (const l of body.letters) l.open = true;
    body.unlocked = body.letters.length;
    await route.fulfill({ response, json: body });
  });
}

/** openData opens the stats and the panel of the progress data. */
async function openData(page: Page) {
  await page.keyboard.press("Backquote");
  await (await progress(page)).waitFor();
}

/** openSettings turns the keys over to the settings of a round. */
async function openSettings(page: Page) {
  await page.keyboard.press("Space");
  await page.locator(".cap.picked").first().waitFor();
}

/** loseServer cuts the page off its server and asks it for a new round. */
async function loseServer(page: Page) {
  await page.route("**/api/**", (route) => route.abort());
  await page.keyboard.press("Tab");
  await page.locator("[data-toasts] > *").waitFor();
}

interface State {
  name: string;
  kept: Record<string, unknown>;
  demo?: boolean;
  act?: (page: Page) => Promise<void>;
}
const NO_KEYS = { learn: false, practice: false };
const STATES: State[] = [
  { name: "first-visit", kept: {} }, // the question before any mode
  { name: "basics", kept: { checkedIn: true } },
  {
    name: "basics-line-typed",
    kept: { checkedIn: true },
    act: async (p) => {
      for (const k of "fjx") await p.keyboard.press(k); // two keys of a round, and a wrong one
    },
  },
  { name: "games", kept: { checkedIn: true, ...AT_GAMES, games: { echo: 7, blind: 31 } } },
  { name: "game-how", kept: { checkedIn: true, ...AT_GAMES, games: { rain: 40 } }, act: (p) => howTo(p, "rain") },
  {
    name: "game-memory", // the second key of the first chain is lit
    kept: { checkedIn: true, ...AT_GAMES },
    act: async (p) => {
      await startGame(p, "echo");
      await p.locator(".chain .lit").waitFor();
      await p.waitForTimeout(700);
    },
  },
  {
    name: "game-rain", // two letters on their way, and a wrong key
    kept: { checkedIn: true, ...AT_GAMES, games: { rain: 40 } },
    act: async (p) => {
      await startGame(p, "rain");
      await p.locator(".drop").nth(1).waitFor();
      await p.keyboard.press("z");
    },
  },
  {
    name: "game-blindfold", // a wrong key: the board shows the right one
    kept: { checkedIn: true, ...AT_GAMES, games: { blind: 31 } },
    act: async (p) => {
      await startGame(p, "blind");
      const ask = await p.locator(".ask").getAttribute("aria-label");
      await p.keyboard.press(ask === "q" ? "z" : "q");
    },
  },
  {
    name: "game-over",
    kept: { checkedIn: true, ...AT_GAMES, games: { rain: 40 } },
    act: async (p) => {
      await startGame(p, "rain");
      // every wrong key pushes the letters down
      while (!(await p.locator("[role=status] h2").count())) await p.keyboard.press("z");
    },
  },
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
    name: "learn-pause",
    kept: { screen: "learn", checkedIn: true },
    act: async (p) => {
      await typeSome(p, 6);
      await p.evaluate(() => window.dispatchEvent(new Event("blur"))); // away in another window
    },
  },
  {
    // the round opens a letter: its card
    name: "learn-new-letter",
    kept: { screen: "learn", checkedIn: true },
    act: async (p) => {
      await opensLetter(p);
      await typeRound(p, "[role=status]");
    },
  },
  {
    // the round opens the last letter: its card, then Learn's end
    name: "learn-finish",
    kept: { screen: "learn", checkedIn: true },
    act: async (p) => {
      await opensLastLetter(p);
      await typeRound(p, "[role=status]");
      await p.waitForTimeout(600); // a key sooner than half a second was meant for the round, and the card ignores it
      await p.keyboard.press("Enter");
      await p.getByRole("heading", { name: "All 26 letters are yours" }).waitFor();
    },
  },
  {
    // a typist who types already: the server says so after the round, and Learn points them to Practice, once
    name: "learn-skilled",
    kept: { screen: "learn", checkedIn: true },
    act: async (p) => {
      await p.route("**/api/learn/results", async (route) => {
        const response = await route.fetch();
        const body: LearnResult = await response.json();
        body.skilled = true;
        await route.fulfill({ response, json: body });
      });
      await typeRound(p, "h2");
    },
  },
  {
    // a slow start in Practice: the server says so after the round, and Practice points to Learn, once
    name: "practice-to-learn",
    kept: { screen: "practice", checkedIn: true },
    act: async (p) => {
      await p.route("**/api/practice/results", async (route) => {
        const response = await route.fetch();
        const body: PracticeResult = await response.json();
        body.toLearn = true;
        await route.fulfill({ response, json: body });
      });
      await typeRound(p, "h2");
    },
  },
  { name: "practice", kept: { screen: "practice", checkedIn: true }, demo: true },
  {
    // the round opens a word level: its card
    name: "practice-new-words",
    kept: { screen: "practice", checkedIn: true },
    demo: true,
    act: async (p) => {
      await p.route("**/api/practice/stats?*", async (route) => {
        const response = await route.fetch();
        const body: PracticeStats = await response.json();
        body.standing = { ...body.standing, level: 2, moved: 1 };
        await route.fulfill({ response, json: body });
      });
      await typeRound(p, "[role=status] h2");
      await p.waitForTimeout(1500); // the line comes to the new level
    },
  },
  { name: "practice-round-done", kept: { screen: "practice", checkedIn: true }, demo: true, act: typeRound },
  // the round alone, in the middle of the room the keyboard leaves
  { name: "practice-no-keys", kept: { screen: "practice", checkedIn: true, keyboard: NO_KEYS }, demo: true },
  {
    name: "practice-no-keys-done",
    kept: { screen: "practice", checkedIn: true, keyboard: NO_KEYS },
    demo: true,
    act: typeRound,
  },
  {
    // the round just typed on the left, and what it changed on the keys
    name: "practice-stats-after-round",
    kept: { screen: "practice", checkedIn: true },
    demo: true,
    act: async (p) => {
      await typeRound(p);
      await p.keyboard.press("Backquote");
    },
  },
  {
    // a round its mistake limit ended: why, and how far it got
    name: "practice-stats-struck",
    kept: { screen: "practice", checkedIn: true, difficulty: "master" },
    demo: true,
    act: async (p) => {
      await typeRound(p, "[data-last-round]", [60, 61]); // one of them is a letter
      await p.keyboard.press("Backquote");
    },
  },
  {
    name: "practice-typing",
    kept: { screen: "practice", checkedIn: true },
    demo: true,
    act: (p) => typeSome(p, 12),
  },
  // the settings of a round on the other side of the keys, with one of each kind changed
  {
    name: "practice-settings",
    kept: { screen: "practice", checkedIn: true, level: 3, difficulty: "expert" },
    demo: true,
    act: openSettings,
  },
  {
    name: "practice-settings-faster",
    kept: { screen: "practice", checkedIn: true, kind: "sprint" },
    demo: true,
    act: async (p) => {
      await openSettings(p);
      await p.keyboard.press(";");
    },
  },
  {
    name: "practice-settings-no-keys",
    kept: { screen: "practice", checkedIn: true, keyboard: NO_KEYS },
    demo: true,
    act: openSettings,
  },
  {
    name: "practice-expert",
    kept: { screen: "practice", checkedIn: true, difficulty: "expert" },
    demo: true,
  },
  {
    name: "practice-sprint",
    kept: { screen: "practice", checkedIn: true, kind: "sprint" },
    demo: true,
  },
  // a typist some way in: the letter in work partly there, its line partly run
  { name: "learn-midway", kept: { screen: "learn", checkedIn: true }, demo: true },
  // what a Learn round did to the letters it typed
  {
    name: "learn-stats-after-round",
    kept: { screen: "learn", checkedIn: true },
    demo: true,
    act: async (p) => {
      await typeRound(p);
      // a round that opens a letter shows its card first: it waits for a key, and takes none in its first half second
      await p.waitForTimeout(1200);
      const card = p.getByRole("status");
      if (await card.isVisible()) {
        await p.keyboard.press("Enter");
        await card.waitFor({ state: "detached" });
        await p.waitForTimeout(500); // the next round's text loads behind the card: keys wait for it
      }
      await p.keyboard.press("Backquote");
    },
  },
  {
    name: "learn-stats",
    kept: { screen: "learn", checkedIn: true },
    demo: true,
    act: (p) => p.keyboard.press("Backquote"),
  },
  {
    name: "practice-stats",
    kept: { screen: "practice", checkedIn: true },
    demo: true,
    act: (p) => p.keyboard.press("Backquote"),
  },
  // a key pointed at: its letter's numbers above, and its marks on the keys it goes with
  {
    name: "learn-stats-letter",
    kept: { screen: "learn", checkedIn: true },
    demo: true,
    act: async (p) => {
      await p.keyboard.press("Backquote");
      await p.waitForTimeout(600); // the board has changed to the stats
      await p.locator('[data-key="e"]').hover();
      await p.locator('[data-letter="e"]').waitFor();
    },
  },
  // the stats before any round
  { name: "stats-empty", kept: { screen: "learn", checkedIn: true }, act: (p) => p.keyboard.press("Backquote") },
  // the progress data: what can be done with it, and the question of an import
  { name: "data", kept: { screen: "learn", checkedIn: true }, demo: true, act: openData },
  {
    name: "reset",
    kept: { screen: "learn", checkedIn: true },
    demo: true,
    act: async (p) => (await openReset(p)).waitFor(),
  },
  {
    name: "data-import",
    kept: { screen: "learn", checkedIn: true },
    demo: true,
    act: async (p) => {
      await openData(p);
      const buffer = await (await p.request.get(`${url}/api/export`)).body();
      const backup = { name: "backup.json", mimeType: "application/json", buffer };
      await p.locator("[data-progress] input").setInputFiles(backup);
      await p.getByRole("alertdialog").waitFor();
    },
  },
  // a message: the next words did not come
  { name: "message", kept: { screen: "practice", checkedIn: true }, demo: true, act: loseServer },
  {
    name: "message-no-keys",
    kept: { screen: "practice", checkedIn: true, keyboard: NO_KEYS },
    demo: true,
    act: loseServer,
  },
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
