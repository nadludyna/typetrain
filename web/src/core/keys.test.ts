import { describe, expect, it } from "vitest";
import qwerty from "../../../data/qwerty.json";
import type { Key } from "./api-types";
import { homeKey, letterOf } from "./keys";

const rows: Key[][] = qwerty.rows;

describe("homeKey", () => {
  it("is the home-row key of the finger that types a letter, for every finger", () => {
    expect(homeKey(rows, "c")).toBe("d"); // left middle
    expect(homeKey(rows, "q")).toBe("a"); // left pinky
    expect(homeKey(rows, "o")).toBe("l"); // right ring
    expect(homeKey(rows, "p")).toBe(";"); // right pinky
  });
  it("is the bumped key for an index finger, though it has two on the home row", () => {
    expect(homeKey(rows, "t")).toBe("f");
    expect(homeKey(rows, "n")).toBe("j");
  });
});

describe("letterOf", () => {
  const press = (key: string, code: string, altGr = false) =>
    letterOf({ key, code, ctrlKey: altGr, altKey: altGr, getModifierState: (m: string) => altGr && m === "AltGraph" });
  it("is a Latin layout's own letter, whichever key gives it", () => {
    expect(press("a", "KeyA")).toBe("a");
    expect(press("z", "KeyY")).toBe("z"); // German: z where QWERTY has y
    expect(press(" ", "Space")).toBe(" ");
  });
  it("is the key's Latin letter on a layout of another script, a capital kept a capital", () => {
    expect(press("ф", "KeyA")).toBe("a");
    expect(press("Ф", "KeyA")).toBe("A");
    expect(press("ς", "KeyW")).toBe("w"); // Greek
  });
  it("is left as it is where the key has no Latin letter, or AltGr gives the letter", () => {
    expect(press("ж", "Semicolon")).toBe("ж");
    expect(press("ą", "KeyA", true)).toBe("ą");
    expect(press("é", "Digit2")).toBe("é"); // French: é on its own key
  });
  it("is the letter key's Latin letter where a layout of another script puts a sign on it", () => {
    press("α", "KeyA"); // Greek: its letters say the layout is another script's
    expect(press(";", "KeyQ")).toBe("q");
    press("ש", "KeyA"); // Hebrew
    expect(press("/", "KeyQ")).toBe("q");
    expect(press("'", "KeyW")).toBe("w");
  });
  it("leaves a sign on a letter key as it is on a Latin layout: AZERTY's comma is no m", () => {
    press("a", "KeyQ"); // AZERTY
    expect(press(",", "KeyM")).toBe(",");
    press("ф", "KeyA");
    press("q", "KeyQ"); // back on a Latin layout
    expect(press(",", "KeyM")).toBe(",");
  });
});
