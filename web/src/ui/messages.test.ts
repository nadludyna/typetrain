import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { app } from "../core/state.svelte";
import { T } from "../core/texts";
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

  it("are shown one at a time: the one before comes back for its own five seconds", () => {
    toast("new session");
    vi.advanceTimersByTime(3000);
    toast("caps lock");
    vi.advanceTimersByTime(5000);
    dropSeen();
    expect(shown()).toEqual(["new session"]);
    vi.advanceTimersByTime(4900);
    dropSeen();
    expect(shown()).toEqual(["new session"]);
    vi.advanceTimersByTime(200);
    dropSeen();
    expect(shown()).toEqual([]);
  });

  it("says one thing at a time about the server: a round that waits, then that it was saved", () => {
    toast(T.server);
    toast(T.save.failed);
    expect(shown()).toEqual([T.save.failed]);
    toast(T.server); // the next text does not come either: the round that waits says more
    expect(shown()).toEqual([T.save.failed]);
    toast(T.save.done);
    expect(shown()).toEqual([T.save.done]);
    toast(T.server);
    expect(shown()).toEqual([T.server]);
  });

  it("leaves a message about something else in place", () => {
    toast(T.warn.caps);
    toast(T.server);
    expect(shown()).toEqual([T.warn.caps, T.server]);
  });
});
