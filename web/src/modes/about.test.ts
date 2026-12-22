import { afterEach, describe, expect, it } from "vitest";
import { useLang } from "../core/texts.svelte";
import { type About, aboutName } from "./about";

const e: About = {
  char: "e",
  main: "level",
  level: 96,
  ms: null,
  presses: 5,
  slips: [],
  pairs: [],
  goal: null,
  ahead: 0,
  pick: true,
};

describe("aboutName", () => {
  afterEach(() => useLang("en"));

  it("names the level in the word order of the language", () => {
    expect(aboutName(e)).toBe("E. 96% accuracy. 5 presses.");
    useLang("pl");
    expect(aboutName(e)).toBe("E. celność 96%. 5 wciśnięć.");
    useLang("ru");
    expect(aboutName(e)).toBe("E. точность 96%. 5 нажатий.");
  });
});
