import { describe, expect, it } from "vitest";
import { type Go, type Lock, type Store, tab } from "./pages";

/** program is a Go program in one tab, as far as keeping matters: rounds kept, the whole of them exported and
 * imported; while refuse is set, it turns an import down. */
function program() {
  let rounds: string[] = [];
  const go: Go = (method, path, body) => {
    if (path === "/api/export") return { status: 200, body: JSON.stringify(rounds) };
    if (path === "/api/import") {
      if (p.refuse) return { status: 429, body: "{}" };
      rounds = JSON.parse(body);
    } else if (path.endsWith("/results")) rounds = [...rounds, body];
    else if (method === "GET") return { status: 200, body: JSON.stringify(rounds) };
    return { status: 200, body: "{}" };
  };
  const p = { refuse: false, go };
  return p;
}

/** browser is one browser's store and lock, shared by its tabs; a write to the store takes a while. */
function browser(): { store: Store; lock: Lock } {
  let file: string | null = null;
  let rev = 0;
  let last: Promise<unknown> = Promise.resolve();
  return {
    store: {
      rev: async () => rev,
      file: async () => file,
      put: async (f, r) => {
        await new Promise((resolve) => setTimeout(resolve, 5));
        file = f;
        rev = r;
      },
    },
    lock: (run) => {
      const turn = last.then(run, run);
      last = turn.catch(() => {});
      return turn;
    },
  };
}

const open = (b: ReturnType<typeof browser>, p = program()) => tab(p.go, b.store, b.lock);
const history = async (t: ReturnType<typeof open>) => JSON.parse((await t.call("GET", "/api/learn/stats", "")).body);

describe("pages", () => {
  it("keeps the rounds of two tabs open at once", async () => {
    const b = browser();
    const first = open(b);
    const second = open(b);
    await history(first); // both tabs open before either has typed
    await history(second);
    await first.call("POST", "/api/learn/results", "one");
    await second.call("POST", "/api/learn/results", "two");
    expect(await history(open(b)), "a tab opened after").toEqual(["one", "two"]);
    await first.call("POST", "/api/learn/results", "three");
    expect(await history(open(b)), "a tab opened after").toEqual(["one", "two", "three"]);
    expect(await history(second), "the other tab, when it next asks").toEqual(["one", "two", "three"]);
  });

  it("keeps both of two rounds that end at once in two tabs", async () => {
    const b = browser();
    const first = open(b);
    const second = open(b);
    await Promise.all([history(first), history(second)]);
    await Promise.all([
      first.call("POST", "/api/learn/results", "one"),
      second.call("POST", "/api/learn/results", "two"),
    ]);
    expect(await history(open(b))).toEqual(["one", "two"]);
  });

  it("says a tab took in another's data once, when it did", async () => {
    const b = browser();
    const first = open(b);
    const second = open(b);
    await Promise.all([history(first), history(second)]);
    expect(await second.caughtUp()).toBe(false);
    await first.call("POST", "/api/learn/results", "one");
    expect(await first.caughtUp(), "the tab that kept it").toBe(false);
    expect(await second.caughtUp()).toBe(true);
    expect(await second.caughtUp()).toBe(false);
  });

  it("does not keep a tab's copy over a newer one it could not take in", async () => {
    const b = browser();
    const first = open(b);
    const p = program();
    const second = open(b, p);
    await Promise.all([history(first), history(second)]);
    await first.call("POST", "/api/learn/results", "one");
    p.refuse = true;
    expect((await second.call("POST", "/api/learn/results", "two")).status).toBe(0);
    expect(await b.store.file()).toBe('["one"]');
    p.refuse = false;
    await second.call("POST", "/api/learn/results", "two"); // sent again, as an unsaved round is
    expect(await b.store.file()).toBe('["one","two"]');
  });

  it("keeps a round's end, not a portion", async () => {
    const b = browser();
    const t = open(b);
    await t.call("POST", "/api/learn/portion", "");
    expect(await b.store.file()).toBeNull();
    await t.call("POST", "/api/learn/results", "one");
    expect(await b.store.file()).toBe('["one"]');
  });
});
