// The one easing every motion of the page uses (DESIGN.md, Motion): quick out,
// soft landing, no bounce. CSS has it as var(--ease) and Tailwind's ease-out.
export const EASE = "cubic-bezier(0.22, 1, 0.36, 1)";

/** reduced says the system asks for no motion: every change is applied at once (DESIGN.md, Motion). */
export const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** ms is a motion's duration: none with reduced motion, so a script's animation ends where it starts. */
export const ms = (duration: number) => (reduced() ? 0 : duration);
