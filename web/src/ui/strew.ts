// The backdrop's things and where they lie: keys of several sizes, plus signs and dots, strewn the way things
// fall over a field as big as a full-HD window, thicker in a few patches and thin between them. The field covers
// the window whole, as a picture set to cover does, so the same things lie in the same places at any size. The
// page's own parts are measured, and a thing that would touch one is left out: nothing lies under the text.

type Kind = "key" | "plus" | "dot";

export interface Thing {
  x: number;
  y: number;
  kind: Kind;
  /** how much bigger than a plain key or mark it is drawn */
  size: number;
  label: string;
  /** a key's width before size, px: a letter's, or a wide one's (tab, shift) */
  width: number;
  /** how far from its middle it reaches, px in the field */
  reach: number;
  opacity: number;
  tilt: number;
}

export const FIELD = { width: 1920, height: 1080 };
export const KEY_HEIGHT = 36;

const LETTERS = [
  "Q",
  "W",
  "E",
  "R",
  "T",
  "Y",
  "A",
  "S",
  "D",
  "F",
  "J",
  "K",
  "Z",
  "X",
  "N",
  "M",
  "~",
  "?",
  "%",
  "&",
  "@",
  "#",
  "!",
  ";",
  "7",
  "3",
];
const WIDE = ["tab", "ctrl", "alt", "shift", "enter", "caps", "esc", "fn"];
// a key's sizes and how often each falls: mostly small and plain ones, a few big
const SIZES: [size: number, upTo: number][] = [
  [0.7, 0.3],
  [1, 0.7],
  [1.35, 0.92],
  [1.8, 1],
];
const KEYS = 0.58; // the share of things that are keys; the rest are plus signs and dots, half each
const WIDE_KEYS = 0.3; // the share of keys that are wide ones
const PATCHES = 7;
const THIN = 0.22; // how thick the strewing is between the patches, of 1 in them
const TILT = 56; // degrees, from one side to the other
const OVER_EDGE = 30; // px a thing may lie over the field's left or right edge
const APART = { keys: 26, marks: 12 }; // px left between two keys, and between a mark and anything
const TRIES = 9000;

function seeded(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** strew lays up to count things over the field, the same for the same seed. */
export function strew(seed: number, count: number): Thing[] {
  const r = seeded(seed);
  const pick = (from: string[]) => from[Math.floor(r() * from.length)] ?? "";
  const patches = Array.from({ length: PATCHES }, () => ({
    x: r() * FIELD.width,
    y: r() * FIELD.height,
    size: 160 + r() * 260,
  }));
  const thick = (x: number, y: number) =>
    Math.min(1, THIN + patches.reduce((sum, p) => sum + Math.exp(-((x - p.x) ** 2 + (y - p.y) ** 2) / p.size ** 2), 0));
  const out: Thing[] = [];
  for (let tries = 0; tries < TRIES && out.length < count; tries++) {
    const x = -OVER_EDGE + r() * (FIELD.width + 2 * OVER_EDGE);
    const y = r() * FIELD.height;
    if (r() > thick(x, y)) continue;
    const kind: Kind = r() < KEYS ? "key" : r() < 0.5 ? "plus" : "dot";
    const tier = r();
    const size = kind === "key" ? (SIZES.find(([, upTo]) => tier < upTo)?.[0] ?? 1) : 1 + r() * 1.2;
    const wide = kind === "key" && r() < WIDE_KEYS;
    const label = kind === "key" ? pick(wide ? WIDE : LETTERS) : "";
    const width = wide ? 44 + label.length * 5 : KEY_HEIGHT;
    const reach = kind === "key" ? (Math.hypot(width, KEY_HEIGHT) / 2) * size : 9;
    const apart = (t: Thing) => (kind === "key" && t.kind === "key" ? APART.keys : APART.marks);
    if (!out.every((t) => Math.hypot(t.x - x, t.y - y) > t.reach + reach + apart(t))) continue;
    // the bigger a key, the nearer it lies and the fainter it is drawn, like something out of focus
    const opacity = kind === "key" ? 0.3 - size * 0.08 + r() * 0.06 : 0.16 + r() * 0.14;
    out.push({ x, y, kind, size, label, width, reach, opacity, tilt: (r() - 0.5) * TILT });
  }
  return out;
}

export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** covers says whether a thing would touch one of the boxes, in a window the field covers whole. pad: px kept clear round a box. */
export function covers(thing: Thing, boxes: Box[], window: { width: number; height: number }, pad: number): boolean {
  const scale = Math.max(window.width / FIELD.width, window.height / FIELD.height);
  const x = (window.width - FIELD.width * scale) / 2 + thing.x * scale;
  const y = (window.height - FIELD.height * scale) / 2 + thing.y * scale;
  const reach = thing.reach * scale + pad;
  return boxes.some((b) => x + reach > b.left && x - reach < b.right && y + reach > b.top && y - reach < b.bottom);
}

// what stands on the page: the screen's frame, the logo, the modes, the footer
const SOLID = "[data-frame], [data-logo], header nav, footer";
const CLEAR = 12; // px kept clear round each of them

/** keepClear hides the things that would touch the page's own parts, again whenever one of them or the window
 * changes size. The node's children stand for things, in order. */
export function keepClear(node: SVGSVGElement, things: Thing[]) {
  const update = () => {
    const solid = [...document.querySelectorAll(SOLID)];
    for (const el of solid) watch.observe(el);
    const boxes = solid.map((el) => el.getBoundingClientRect()).filter((b) => b.width > 0);
    const window = { width: innerWidth, height: innerHeight };
    things.forEach((thing, i) => {
      const drawn = node.children[i];
      if (drawn instanceof SVGElement) drawn.style.display = covers(thing, boxes, window, CLEAR) ? "none" : "";
    });
  };
  const watch = new ResizeObserver(update);
  addEventListener("resize", update);
  update();
  return {
    destroy() {
      watch.disconnect();
      removeEventListener("resize", update);
    },
  };
}
