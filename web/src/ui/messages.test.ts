import { beforeEach, describe, expect, it } from "vitest";
import { T } from "../core/texts.svelte";
import { toast, toasts } from "./messages.svelte";

const shown = () => toasts.map((t) => t.text);

beforeEach(() => {
  toasts.length = 0;
});

describe("toast", () => {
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
