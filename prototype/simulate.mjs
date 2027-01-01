// Simulated typists run the lesson of index.html: node prototype/simulate.mjs
// It shows that the lesson ends, how long it takes and how often a key comes back. It is not a proof that people learn.
import { readFileSync } from "node:fs";

const html = readFileSync(new URL("index.html", import.meta.url), "utf8");
const code = /<script id="engine">([\s\S]*?)<\/script>/.exec(html)[1];
const { Lesson, LETTERS, OUT } = new Function(`${code}; return { Lesson, LETTERS, OUT };`)();

// slow: ms of a key never pressed before; quick: ms once it is known; slips: share of wrong presses, then and now;
// pace: presses until about two thirds of the way is made
const TYPISTS = {
  beginner: { slow: 1800, quick: 450, slips: [0.15, 0.03], pace: 15 },
  "slow beginner": { slow: 3000, quick: 900, slips: [0.2, 0.05], pace: 30 },
  "never gets better": { slow: 1500, quick: 1500, slips: [0.1, 0.1], pace: 1 },
  "answers No": { slow: 250, quick: 200, slips: [0.03, 0.02], pace: 20, knows: true },
};

function seeded(a) {
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function run(typist, seed) {
  const rand = seeded(seed);
  const lesson = new Lesson(null, rand);
  if (typist.knows) lesson.knows();
  const lines = [lesson.line(), lesson.line()];
  const pressed = {};
  let now = 0, back = 0, all = 0, last = 0;
  for (let n = 0; n < 400; n++) {
    const line = `${lines[0]} `;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i], key = ch.toLowerCase();
      const fresh = Math.exp(-(pressed[key] ?? 0) / typist.pace);
      const between = (from, to) => to + (from - to) * fresh;
      if (rand() < between(...typist.slips)) { lesson.miss([key]); now += 500; }
      now += between(typist.slow, typist.quick) * (0.6 + 0.8 * rand()) * (rand() < 0.03 ? 2 : 1);
      const was = lesson.of(key);
      lesson.hit(ch, now, i === 0);
      if (was >= OUT && lesson.of(key) < OUT) back++;
      pressed[key] = (pressed[key] ?? 0) + 1;
    }
    if (!all && lesson.open === LETTERS.length) all = now;
    if (lesson.over) { last = now; break; }
    lesson.grow();
    lines.shift();
    lines.push(lesson.line());
  }
  return { all: all / 60000, end: last / 60000, back, pressed: lesson.pressed };
}

const middle = (xs) => xs.sort((a, b) => a - b)[xs.length >> 1];
for (const [name, typist] of Object.entries(TYPISTS)) {
  const runs = Array.from({ length: 200 }, (_, i) => run(typist, i + 1));
  const done = runs.filter((r) => r.end);
  const say = (f) => (done.length ? middle(done.map(f)).toFixed(1) : "-");
  console.log(`${name}: ${done.length} of ${runs.length} came to the end; all letters open after ${say((r) => r.all)} min, the end after ${say((r) => r.end)} min and ${say((r) => r.pressed)} keys; keys that came back: ${say((r) => r.back)}`);
}
