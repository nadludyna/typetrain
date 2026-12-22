import { expect, it } from "vitest";

// macOS and Windows find a file whatever the case of its name, and the bundler looks for a path as it is written before it
// adds .ts: there "./board.svelte" is Board.svelte, not board.svelte.ts, and the page does not build
it("no two modules have names that differ only by case or by .ts at the end", () => {
  const names = Object.keys(import.meta.glob("./**/*.{ts,svelte}")).map((f) => f.replace(/\.ts$/, "").toLowerCase());
  expect(names.length).toBeGreaterThan(50);
  expect(names.filter((name, i) => names.indexOf(name) !== i)).toEqual([]);
});
