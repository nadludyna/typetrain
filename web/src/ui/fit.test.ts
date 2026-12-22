import { expect, it } from "vitest";
import { zoomFor } from "./fit";

const board = { width: 955, height: 316 };

it("scales the board to the room's narrower side", () => {
  expect(zoomFor(board, { width: 600, height: 600 })).toBe(0.628);
  expect(zoomFor(board, { width: 955, height: 200 })).toBe(0.632);
});

it("keeps the board between its largest and its smallest zoom", () => {
  expect(zoomFor(board, { width: 1900, height: 1000 })).toBe(1);
  expect(zoomFor(board, { width: 955, height: 40 })).toBe(0.3);
});

it("takes no zoom from the noise of a measured size", () => {
  expect(zoomFor(board, { width: 954.99996, height: 316 })).toBe(1);
});
