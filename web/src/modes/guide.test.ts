import { beforeEach, describe, expect, it, vi } from "vitest";
import { guide } from "./guide.svelte";

describe("the guide", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    guide.again();
  });

  it("says each thing once, the first one not said yet", () => {
    guide.say(["level", "level"], ["tab", "tab"]);
    expect(guide.note).toBe("level");
    guide.stop();
    guide.say(["level", "level"], ["tab", "tab"]);
    expect(guide.note).toBe("tab");
    guide.stop();
    guide.say(["level", "level"], ["tab", "tab"]);
    expect(guide.note).toBe("");
  });

  it("does not talk over itself: what it could not say comes another time", () => {
    guide.say(["level", "level"]);
    guide.say(["back", "back"]);
    expect(guide.note).toBe("level");
    guide.stop();
    guide.say(["back", "back"]);
    expect(guide.note).toBe("back");
  });

  it("stays for five seconds while the typist goes on", () => {
    guide.say(["level", "level"]);
    vi.advanceTimersByTime(4900);
    guide.go();
    expect(guide.note).toBe("level");
    vi.advanceTimersByTime(200);
    guide.go();
    expect(guide.note).toBe("");
  });
});
