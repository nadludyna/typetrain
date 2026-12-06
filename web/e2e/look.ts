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
import { layoutProblems } from "./layout.ts";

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
  { width: 1366, height: 768 },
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

/** typeRound types the text shown to its end, as it grows, until the round's result stands under the next one;
 * two of its letters are typed wrong, so the result has mistakes to show. */
async function typeRound(page: Page) {
  let n = 0;
  for (let tries = 0; tries < 40 && !(await page.locator("[data-last-round]").count()); tries++) {
    const left = await page.$$eval("[data-text] > span[data-m='0']:not(.invisible)", (s) =>
      s.map((e) => e.textContent).join(""),
    );
    for (const ch of left) {
      const wrong = (n === 7 || n === 40) && ch !== " ";
      n++;
      await page.keyboard.press(wrong ? (ch === "x" ? "z" : "x") : ch === " " ? "Space" : ch, { delay: 0 });
      await page.waitForTimeout(50); // a speed the server takes for a person's
    }
    await page.waitForTimeout(150);
  }
}

interface State {
  name: string;
  kept: Record<string, unknown>;
  demo?: boolean;
  /** a phone as it comes, with no key pressed on it: photographed at the phone's size only */
  noKeys?: boolean;
  act?: (page: Page) => Promise<void>;
}
const seen = { introSeen: true, guideSeen: true };
const STATES: State[] = [
  { name: "basics", kept: { ...seen } },
  {
    name: "basics-line-typed",
    kept: { ...seen },
    act: async (p) => {
      for (const k of "fjf") await p.keyboard.press(k); // a line done, and one key of the next
    },
  },
  {
    name: "basics-done",
    kept: { ...seen },
    act: async (p) => {
      for (let i = 0; i < 5; i++) await p.keyboard.press("ArrowRight");
    },
  },
  { name: "guide", kept: { introSeen: true } },
  { name: "learn-checkin", kept: { ...seen, screen: "learn" } },
  { name: "learn", kept: { ...seen, screen: "learn", checkedIn: true } },
  { name: "learn-typing", kept: { ...seen, screen: "learn", checkedIn: true }, act: (p) => typeSome(p, 8) },
  {
    name: "learn-pause",
    kept: { ...seen, screen: "learn", checkedIn: true },
    act: async (p) => {
      await typeSome(p, 6);
      await p.waitForTimeout(2600);
    },
  },
  { name: "learn-round-done", kept: { ...seen, screen: "learn", checkedIn: true }, demo: true, act: typeRound },
  { name: "reinforce", kept: { ...seen, screen: "reinforce", checkedIn: true }, demo: true },
  { name: "reinforce-round-done", kept: { ...seen, screen: "reinforce", checkedIn: true }, demo: true, act: typeRound },
  {
    name: "reinforce-result",
    kept: { ...seen, screen: "reinforce", checkedIn: true },
    demo: true,
    act: async (p) => {
      await typeRound(p);
      await p.keyboard.press("Enter");
    },
  },
  {
    name: "reinforce-typing",
    kept: { ...seen, screen: "reinforce", checkedIn: true },
    demo: true,
    act: (p) => typeSome(p, 12),
  },
  {
    name: "reinforce-expert",
    kept: { ...seen, screen: "reinforce", checkedIn: true, difficulty: "expert" },
    demo: true,
  },
  {
    name: "reinforce-expert-typing",
    kept: { ...seen, screen: "reinforce", checkedIn: true, difficulty: "expert" },
    demo: true,
    act: async (p) => {
      await typeSome(p, 5);
      await p.keyboard.press("q"); // one strike
    },
  },
  {
    name: "reinforce-sprint",
    kept: { ...seen, screen: "reinforce", checkedIn: true, kind: { reinforce: "sprint" } },
    demo: true,
  },
  {
    name: "learn-stats",
    kept: { ...seen, screen: "learn", checkedIn: true },
    demo: true,
    act: (p) => p.keyboard.press("Backquote"),
  },
  {
    name: "reinforce-stats",
    kept: { ...seen, screen: "reinforce", checkedIn: true },
    demo: true,
    act: (p) => p.keyboard.press("Backquote"),
  },
  { name: "settings", kept: { ...seen, screen: "learn", checkedIn: true }, act: (p) => p.keyboard.press("Escape") },
  { name: "phone-no-keyboard", kept: { ...seen, screen: "learn", checkedIn: true }, noKeys: true },
].filter((s) => !args.only || args.only.split(",").some((o) => (o.startsWith("=") ? s.name === o.slice(1) : s.name.includes(o))));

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
