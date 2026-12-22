// Look at every screen: node e2e/look.ts [--against main] [--out <dir>] [--port 3300]
// [--only learn], from web/. Builds this code (and, with --against, that git
// ref beside it), serves each on --port, and photographs every state below at
// three window sizes in both themes. Each photo is checked with the layout
// check (layout.ts) and what it finds is printed. --out (look/ at the top of
// the repository by default, which git ignores) gets one folder per
// side and an index.html that puts each photo of the ref beside this code's,
// so looking at a change costs seconds. --only keeps the states whose name
// contains it; several, set apart by commas; =name is that state alone. TT_CHROMIUM names a Chromium to run where Playwright's own is
// missing.

import { type ChildProcess, execFileSync, spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium, type Page } from "@playwright/test";
import type { LearnResult, LearnStats, PracticeResult } from "../src/core/api-types.ts";
import { layoutProblems } from "./layout.ts";
import { stale } from "./ref.ts";

const args: Record<string, string> = Object.fromEntries(
  process.argv
    .slice(2)
    .join(" ")
    .split("--")
    .filter(Boolean)
    .map((a) => a.trim().split(/\s+/))
    .map(([k = "", v]) => [k, v ?? "1"]),
);
const repo = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const out = resolve(args.out ?? join(repo, "look"));
const port = Number(args.port ?? 3300);
const url = `http://localhost:${port}`;
const SIZES = [
  { width: 1920, height: 1080 },
  { width: 1320, height: 660 },
  { width: 390, height: 844 },
];
const THEMES = ["dark", "light"];
const FONTS = ["Geist Mono", "Space Grotesk"];

/** typeSome types the first n letters of the text shown. */
async function typeSome(page: Page, n: number) {
  const text = await page.$$eval("[data-text] > span[data-m]", (s) => s.map((e) => e.textContent).join(""));
  for (const ch of text.slice(0, n)) {
    await page.keyboard.press(ch === " " ? "Space" : ch);
    await page.waitForTimeout(90);
  }
}

/** typeRound types the text shown to its end, as it grows, until the round's numbers stand above the next one's text (or
 * until: what else ends it, a card); the letters at `wrongAt` are typed wrong, so the stats have mistakes to show. */
async function typeRound(page: Page, until = "[data-last-round]", wrongAt = [7, 40]) {
  let n = 0;
  for (let tries = 0; tries < 40 && !(await page.locator(until).count()); tries++) {
    const left = await page.$$eval("[data-text] > span[data-m='0']", (s) => s.map((e) => e.textContent).join(""));
    for (const ch of left) {
      const wrong = wrongAt.includes(n) && ch !== " ";
      n++;
      await page.keyboard.press(wrong ? (ch === "x" ? "z" : "x") : ch === " " ? "Space" : ch, { delay: 0 });
      await page.waitForTimeout(50); // a speed the server takes for a person's
    }
    await page.waitForTimeout(150);
  }
}

/** opensLetter makes the next round's end open a letter, as the server says it when a letter is mastered; last: the
 * last one, every letter open after it. */
async function opensLetter(page: Page, last = false) {
  await page.route("**/api/learn/results", async (route) => {
    const response = await route.fetch();
    const body: LearnResult = await response.json();
    body.newLetter = "k";
    await route.fulfill({ response, json: body });
  });
  if (!last) return;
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
  await page.getByRole("button", { name: "Progress", exact: true }).click();
  await page.locator("#progress").waitFor();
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
  /** a phone as it comes, with no key pressed on it: photographed at the phone's size only */
  noKeys?: boolean;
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
      for (const k of "fjf") await p.keyboard.press(k); // a line done, and one key of the next
    },
  },
  {
    name: "basics-done",
    kept: { checkedIn: true },
    act: async (p) => {
      for (let i = 0; i < 5; i++) await p.keyboard.press("ArrowRight");
    },
  },
  { name: "guide", kept: {}, act: (p) => p.getByRole("main").getByRole("button", { name: "How it works" }).click() },
  { name: "learn-checkin", kept: { screen: "learn" } },
  { name: "learn", kept: { screen: "learn", checkedIn: true } },
  { name: "learn-typing", kept: { screen: "learn", checkedIn: true }, act: (p) => typeSome(p, 8) },
  {
    name: "learn-mistakes", // letters typed past a word, a wrong letter, a word skipped
    kept: { screen: "learn", checkedIn: true },
    act: async (p) => {
      const text = await p.$$eval("[data-text] > span[data-m]", (s) => s.map((e) => e.textContent).join(""));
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
      await opensLetter(p, true);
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
    kept: { screen: "practice", checkedIn: true, kind: { practice: "sprint" } },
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
    kept: { screen: "practice", checkedIn: true, kind: { practice: "sprint" } },
    demo: true,
  },
  // a typist some way in: the letter in work partly there, its key partly filled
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
  // the progress data: what can be done with it, and its two questions
  { name: "data", kept: { screen: "learn", checkedIn: true }, demo: true, act: openData },
  {
    name: "data-start-over",
    kept: { screen: "learn", checkedIn: true },
    demo: true,
    act: async (p) => {
      await openData(p);
      await p.getByRole("button", { name: "Start over" }).click();
      await p.getByRole("dialog").waitFor();
    },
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
  { name: "phone-no-keyboard", kept: { screen: "learn", checkedIn: true }, noKeys: true },
].filter(
  (s) =>
    !args.only || args.only.split(",").some((o) => (o.startsWith("=") ? s.name === o.slice(1) : s.name.includes(o))),
);

async function serving() {
  try {
    return (await fetch(`${url}/api/layout`)).ok;
  } catch {
    return false;
  }
}
async function until(ok: () => Promise<boolean>) {
  for (let i = 0; i < 300; i++) {
    if (await ok()) return;
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error(`look: the server on :${port} did not start or stop in a minute`);
}

/** shoot photographs every state of the site served on :port into dir; it returns what the layout check found. */
async function shoot(dir: string): Promise<string[]> {
  mkdirSync(dir, { recursive: true });
  const demo = execFileSync("go", ["run", "./tools/demo"], { cwd: repo, encoding: "utf8" });
  const browser = await chromium.launch({ executablePath: process.env.TT_CHROMIUM || undefined });
  const found: string[] = [];
  try {
    for (const state of STATES) {
      for (const size of SIZES) {
        for (const theme of THEMES) {
          // a new browser for each: a new guest, whose data is only what the state asks for
          // a phone has a touch screen, and the page reads it so (the "phone" variant in app.css)
          const phone = size.width < 768;
          if (state.noKeys && !phone) continue;
          const context = await browser.newContext({ viewport: size, isMobile: phone, hasTouch: phone });
          const page = await context.newPage();
          await page.addInitScript(
            (kept) => {
              for (const [k, v] of Object.entries(kept)) localStorage.setItem(`tt.${k}`, JSON.stringify(v));
            },
            { ...state.kept, theme },
          );
          await page.goto(url);
          if (state.demo) {
            await page.request.post(`${url}/api/import`, { data: demo });
            await page.reload();
          }
          // every other state is a phone with a keyboard connected: its first key brings the page
          if (phone && !state.noKeys) await page.keyboard.press("Shift");
          await page.waitForTimeout(900);
          await state.act?.(page);
          await page.waitForTimeout(500);
          const file = `${state.name}-${theme}-${size.width}.png`;
          await page.screenshot({ path: join(dir, file) });
          for (const p of await page.evaluate(layoutProblems, FONTS)) found.push(`${file}: ${p}`);
          await context.close();
        }
      }
    }
  } finally {
    await browser.close();
  }
  return found;
}

/** serve builds the code in tree, serves it on :port while run runs, and stops it. */
async function serve(tree: string, run: () => Promise<void>) {
  const web = join(tree, "web");
  const npm = process.platform === "win32" ? "npm.cmd" : "npm";
  if (!existsSync(join(web, "node_modules"))) execFileSync(npm, ["ci"], { cwd: web, stdio: "inherit", shell: true });
  execFileSync(npm, ["run", "build"], { cwd: web, stdio: "inherit", shell: true });
  // Windows starts a program only by a name that ends in .exe
  const bin = join(mkdtempSync(join(tmpdir(), "tt-look-")), process.platform === "win32" ? "server.exe" : "server");
  execFileSync("go", ["build", "-o", bin, "./cmd/typetrain"], { cwd: tree, stdio: "inherit" });
  if (await serving()) throw new Error(`look: something already serves :${port}`);
  const server: ChildProcess = spawn(bin, [], {
    cwd: tree,
    stdio: "ignore",
    env: { ...process.env, ADDR: `localhost:${port}` },
  });
  try {
    await until(serving);
    await run();
  } finally {
    server.kill();
    await until(async () => !(await serving()));
  }
}

const sides: { name: string; tree: string }[] = [{ name: "this code", tree: repo }];
let base = "";
if (args.against) {
  const old = stale(args.against, repo);
  if (old) {
    console.error(`look: ${old}.`);
    process.exit(1);
  }
  base = join(mkdtempSync(join(tmpdir(), "tt-look-")), "base");
  execFileSync("git", ["worktree", "add", "--detach", base, args.against], { cwd: repo, stdio: "ignore" });
  sides.unshift({ name: args.against, tree: base });
}
const folder = (name: string) => name.replace(/[^a-z0-9.-]+/gi, "-");
try {
  for (const side of sides) {
    let found: string[] = [];
    await serve(side.tree, async () => {
      found = await shoot(join(out, folder(side.name)));
    });
    console.log(
      `\n${side.name}: ${STATES.length * SIZES.length * THEMES.length} photos in ${join(out, folder(side.name))}`,
    );
    console.log(found.length ? found.map((f) => `  ${f}`).join("\n") : "  the layout check found nothing");
  }
} finally {
  if (base) execFileSync("git", ["worktree", "remove", "--force", base], { cwd: repo, stdio: "ignore" });
}

// one page to look through: each state, size and theme in a row, the ref's photo beside this code's
const rows = STATES.flatMap((s) =>
  SIZES.flatMap((z) =>
    THEMES.map((t) => {
      const file = `${s.name}-${t}-${z.width}.png`;
      const cells = sides.map((side) => `<td><img src="${folder(side.name)}/${file}" loading="lazy"></td>`).join("");
      return `<tr><th>${file}</th>${cells}</tr>`;
    }),
  ),
);
writeFileSync(
  join(out, "index.html"),
  `<!doctype html><meta charset="utf-8"><title>look</title><style>body{font:14px sans-serif;background:#222;color:#eee}img{max-width:46vw;border:1px solid #555}th{text-align:left;vertical-align:top;width:10em}</style><table><tr><th></th>${sides.map((s) => `<th>${s.name}</th>`).join("")}</tr>${rows.join("")}</table>`,
);
console.log(`\nopen ${join(out, "index.html")}`);
