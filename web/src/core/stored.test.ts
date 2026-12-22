import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { keep, kept, keptOneOf } from "./stored";

// Values an older page may have kept: a screen or a mode this page no longer has.
let items: Map<string, string>;

beforeEach(() => {
  items = new Map();
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => items.get(k) ?? null,
    setItem: (k: string, v: string) => items.set(k, v),
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("keep", () => {
  it("holds a value for the visit when the browser refuses it, until it takes one again", () => {
    const setItem = localStorage.setItem;
    localStorage.setItem = () => {
      throw new DOMException("", "QuotaExceededError");
    };
    items.set("tt.unsaved", "[1]");
    keep("unsaved", [1, 2]);
    expect(kept("unsaved", [])).toEqual([1, 2]);
    localStorage.setItem = setItem;
    keep("unsaved", [3]);
    expect(kept("unsaved", [])).toEqual([3]);
    expect(items.get("tt.unsaved")).toBe("[3]");
  });
});

describe("keptOneOf", () => {
  const screens = ["basics", "learn", "practice"];

  it("is the kept value when it is one of the options", () => {
    items.set("tt.screen", '"learn"');
    expect(keptOneOf("screen", screens, "basics")).toBe("learn");
  });

  it("is the default for an unknown, broken or missing value", () => {
    items.set("tt.screen", '"climb"');
    expect(keptOneOf("screen", screens, "basics")).toBe("basics");
    items.set("tt.screen", "{not json");
    expect(keptOneOf("screen", screens, "basics")).toBe("basics");
    items.delete("tt.screen");
    expect(keptOneOf("screen", screens, "basics")).toBe("basics");
  });
});
