import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { app } from "../core/state.svelte";
import { dismiss, dropSeen, toast, toasts } from "./messages.svelte";

const shown = () => toasts.map((t) => t.text);

describe("messages", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    app.focus = false;
    toasts.splice(0);
    vi.useRealTimers();
  });

  it("go with the first key after five seconds", () => {
    toast("saved");
    vi.advanceTimersByTime(4900);
    dropSeen();
    expect(shown()).toEqual(["saved"]);
    vi.advanceTimersByTime(200);
    dropSeen();
    expect(shown()).toEqual([]);
  });

  it("stay while a round is typed, and five seconds after its last key", () => {
    app.focus = true;
    toast("new session");
    for (let i = 0; i < 20; i++) {
      vi.advanceTimersByTime(1000);
      dropSeen();
    }
    app.focus = false;
    vi.advanceTimersByTime(1000);
    dropSeen();
    expect(shown()).toEqual(["new session"]);
    vi.advanceTimersByTime(4000);
    dropSeen();
    expect(shown()).toEqual([]);
  });

  it("are dismissed when they are no longer true", () => {
    toast("caps lock");
    toast("saved");
    dismiss("caps lock");
    expect(shown()).toEqual(["saved"]);
  });
});
