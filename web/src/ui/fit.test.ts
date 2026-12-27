import { expect, it } from "vitest";
import { zoomFor } from "./fit";

const board = { width: 940, height: 316 };
const PITCH = 80; // the screen's pixels from a key to the next one

it("scales the board to the room's narrower side, by whole pixels of a key", () => {
  expect(zoomFor(board, { width: 600, height: 600 }, PITCH)).toBe(51 / 80);
  expect(zoomFor(board, { width: 940, height: 200 }, PITCH)).toBe(50 / 80);
  expect(zoomFor(board, { width: 940, height: 200 }, 2 * PITCH)).toBe(101 / 160);
});

it("keeps the board between its largest and its smallest zoom", () => {
  expect(zoomFor(board, { width: 1900, height: 1000 }, PITCH)).toBe(1);
  expect(zoomFor(board, { width: 940, height: 40 }, PITCH)).toBe(0.275);
});

it("takes no zoom from the noise of a measured size", () => {
  expect(zoomFor(board, { width: 939.99996, height: 316 }, PITCH)).toBe(1);
});
