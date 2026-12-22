// Typing latency: node e2e/perf.ts [--mode practice] [--kind sprint] [--runs 3]
// [--slow 6] [--bare] [--against main] [--goal 15] [--port 3000], from web/.
// --kind sprint types a Practice sprint, which shows its whole text. Three
// numbers: style recalc per key at full speed, key → caret start and the share
// of slow frames with the CPU slowed down. Without --against it measures the
// server on --port, and with --goal it fails when the slow frames are over that
// many percent (the goal is 15, AGENTS.md; CI runs it so). With --against it
// builds that git ref and this code, runs each on --port in turn (which must
// be free), alternating for --rounds rounds, and prints both side by side:
// the slow frames move a lot between runs, so only numbers measured side by
// side compare.

import { type Browser, chromium } from "@playwright/test";
import { keep } from "./page.ts";
import { args, HERE, serve, sides } from "./sides.ts";

const port = Number(args.port ?? 3000);
const opt = {
  url: `http://localhost:${port}`,
  mode: args.mode ?? "learn",
  kind: args.kind ?? "",
  slow: Number(args.slow ?? 6),
  delay: 80,
  keys: 50,
  runs: Number(args.runs ?? 3),
  bare: "bare" in args,
  against: args.against,
  rounds: Number(args.rounds ?? 2),
  // the slow frames' goal in %
  goal: args.goal === undefined ? undefined : Number(args.goal),
};

interface Probe {
  keys: number[];
  moves: number[];
  frames: number[];
}

function setupProbes() {
  const W: Probe = { keys: [], moves: [], frames: [] };
  (window as unknown as { __perf: Probe }).__perf = W;
  addEventListener("keydown", (e) => W.keys.push(e.timeStamp), true);
  // the caret moves by its style, or on a new line is a new element
  const caret = "[data-caret]";
  const place = document.querySelector(caret)?.parentElement;
  if (place)
    new MutationObserver((changes) => {
      const moved = changes.some((c) =>
        [c.target, ...c.addedNodes].some((n) => n instanceof Element && n.matches(caret)),
      );
      if (moved) W.moves.push(performance.now());
    }).observe(place, { attributes: true, childList: true, subtree: true });
  let last = 0;
  const frame = (t: number) => {
    if (last) W.frames.push(t - last);
    last = t;
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

const median = (a: number[]) => {
  const s = [...a].sort((x, y) => x - y);
  return s.length ? (s[s.length >> 1] ?? Number.NaN) : Number.NaN;
};

async function oneRun(browser: Browser, cpu: number) {
  const ctx = await browser.newContext({ baseURL: opt.url, viewport: { width: 1920, height: 1080 } });
  const keyboard = { learn: !opt.bare, practice: !opt.bare };
  await keep(ctx, { checkedIn: true, screen: opt.mode, keyboard, kind: opt.kind });
  const page = await ctx.newPage();
  await page.goto("/");
  await page.waitForFunction((n) => document.querySelectorAll("[data-text] > span[data-m]").length > n, opt.keys + 1);
  await page.waitForTimeout(800);
  const text = await page.evaluate(() =>
    [...document.querySelectorAll("[data-text] > span[data-m]")].map((s) => s.textContent).join(""),
  );
  const cdp = await ctx.newCDPSession(page);
  await cdp.send("Performance.enable");
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: cpu });
  await page.evaluate(setupProbes);
  const recalc = async () =>
    (await cdp.send("Performance.getMetrics")).metrics.find((m) => m.name === "RecalcStyleDuration")?.value ?? 0;
  const before = await recalc();
  for (const ch of text.slice(0, opt.keys)) {
    await page.keyboard.press(ch === " " ? "Space" : ch);
    await page.waitForTimeout(opt.delay);
  }
  await page.waitForTimeout(400);
  const after = await recalc();
  const W = await page.evaluate(() => (window as unknown as { __perf: Probe }).__perf);
  await ctx.close();
  const lags: number[] = [];
  let j = 0;
  for (const k of W.keys) {
    while (j < W.moves.length && (W.moves[j] ?? 0) < k) j++;
    if (j < W.moves.length) lags.push((W.moves[j] ?? 0) - k);
  }
  return {
    recalc: ((after - before) * 1000) / opt.keys,
    caret: median(lags),
    slow: W.frames.filter((f) => f > 25).length / W.frames.length,
  };
}

type Runs = { fast: Awaited<ReturnType<typeof oneRun>>[]; slow: Awaited<ReturnType<typeof oneRun>>[] };

const browser = await chromium.launch({
  channel: process.env.TT_BROWSER || undefined,
  executablePath: process.env.TT_CHROMIUM || undefined,
});

async function measure(): Promise<Runs> {
  const out: Runs = { fast: [], slow: [] };
  for (let i = 0; i < opt.runs; i++) out.fast.push(await oneRun(browser, 1));
  for (let i = 0; i < opt.runs; i++) out.slow.push(await oneRun(browser, opt.slow));
  return out;
}

const numbers = ({ fast, slow }: Runs) => ({
  recalc: median(fast.map((r) => r.recalc)),
  caret: median(slow.map((r) => r.caret)),
  slow: median(slow.map((r) => r.slow)) * 100,
});
const fmt = (x: number, d = 1) => x.toFixed(d);
const title = `mode ${opt.mode}${opt.kind ? ` ${opt.kind}` : ""}${opt.bare ? " (bare: no keyboard)" : ""}, ${opt.keys} keys every ${opt.delay} ms`;

if (!opt.against) {
  const n = numbers(await measure());
  console.log(`${title}, median of ${opt.runs} runs`);
  console.log(`  style recalc per key   ${fmt(n.recalc)} ms   (full speed)`);
  console.log(`  key -> caret start     ${fmt(n.caret, 0)} ms    (CPU ${opt.slow}x slower)`);
  console.log(`  slow frames (>25 ms)   ${fmt(n.slow, 0)}%    (CPU ${opt.slow}x slower)`);
  if (opt.goal !== undefined && n.slow > opt.goal) {
    console.error(`perf: ${fmt(n.slow, 0)}% slow frames, over the goal of ${opt.goal}%`);
    process.exitCode = 1;
  }
} else {
  const runs = new Map<string, Runs>();
  const of = (name: string) => runs.get(name) ?? { fast: [], slow: [] };
  await sides(port, async (all) => {
    for (let r = 0; r < opt.rounds; r++)
      for (const side of r % 2 ? all.toReversed() : all)
        await serve(side, port, async () => {
          const had = of(side.name);
          const m = await measure();
          runs.set(side.name, { fast: [...had.fast, ...m.fast], slow: [...had.slow, ...m.slow] });
          console.log(`round ${r + 1}: ${side.name} measured`);
        });
  });
  const a = numbers(of(opt.against));
  const b = numbers(of(HERE));
  const row = (name: string, x: number, y: number, d: number, unit: string) =>
    console.log(
      `  ${name.padEnd(22)} ${(fmt(x, d) + unit).padStart(9)} ${(fmt(y, d) + unit).padStart(11)} ${((y >= x ? "+" : "") + fmt(y - x, d) + unit).padStart(9)}`,
    );
  console.log(`\n${title}, median of ${opt.runs * opt.rounds} runs each, ${opt.rounds} rounds taking turns`);
  console.log(`  ${"".padEnd(22)} ${opt.against.padStart(9)} ${"this code".padStart(11)} ${"change".padStart(9)}`);
  row("style recalc per key", a.recalc, b.recalc, 1, " ms");
  row(`key -> caret (CPU ${opt.slow}x)`, a.caret, b.caret, 0, " ms");
  row(`slow frames (CPU ${opt.slow}x)`, a.slow, b.slow, 0, "%");
}
await browser.close();
