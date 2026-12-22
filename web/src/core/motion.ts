// The easing of every motion of the page: quick out, soft landing, no bounce.
// CSS has it as var(--ease) and Tailwind's ease-out. Only the caret's glide has
// its own, nearly even: with a quick one it would dash and stop at every key.
export const EASE = "cubic-bezier(0.22, 1, 0.36, 1)";

/** reduced says the system asks for no motion: every change is applied at once. */
export const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** ms is a motion's duration: none with reduced motion, so a script's animation ends where it starts. */
export const ms = (duration: number) => (reduced() ? 0 : duration);

/** ease is EASE as a function of time 0..1, for Svelte transitions, which take a function and not a CSS curve. */
export function ease(t: number): number {
  // cubic-bezier(0.22, 1, 0.36, 1): find the curve's parameter for this time by Newton's method, then its progress
  const [x1, y1, x2, y2] = [0.22, 1, 0.36, 1];
  const at = (a: number, b: number, s: number) => 3 * a * s * (1 - s) ** 2 + 3 * b * s * s * (1 - s) + s ** 3;
  let s = t;
  for (let i = 0; i < 8; i++) {
    const slope = 3 * x1 * (1 - s) ** 2 + 6 * (x2 - x1) * s * (1 - s) + 3 * (1 - x2) * s * s;
    if (Math.abs(slope) < 1e-6) break;
    s = Math.min(1, Math.max(0, s - (at(x1, x2, s) - t) / slope));
  }
  return at(y1, y2, s);
}
