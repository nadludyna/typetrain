import { describe, expect, it, vi } from "vitest";
import { type Lock, once, type Program, type Store, tab } from "./program";

/** program is a Go program in one tab, as far as keeping matters: its rounds, all of them or the last one exported, and
 * imported; while refuse is set, it turns an import and an export down. */
function program() {
  let rounds: string[] = [];
  const go: Program = (method, path, body) => {
    if (p.refuse && path.startsWith("/api/export")) return { status: 500, body: "{}" };
    if (path === "/api/export") return { status: 200, body: JSON.stringify(rounds) };
    if (path === "/api/export?last=1") return { status: 200, body: JSON.stringify(rounds.slice(-1)) };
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
      put: async (f, r, rounds) => {
        await new Promise((resolve) => setTimeout(resolve, 5));
        const kept = rounds !== "all" && file ? JSON.parse(file) : [];
        file = JSON.stringify([...kept, ...(rounds === "none" ? [] : JSON.parse(f))]);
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

const open = (b: ReturnType<typeof browser>, p = program(), notKept = () => {}) => tab(p.go, b.store, b.lock, notKept);
const history = async (t: ReturnType<typeof open>) => JSON.parse((await t.call("GET", "/api/learn/stats", "")).body);

describe("tab", () => {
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

  it("writes only the new round at a round's end, none after a step, and everything after a reset", async () => {
    const b = browser();
    const put = vi.spyOn(b.store, "put");
    const t = open(b);
    await t.call("POST", "/api/learn/results", "one");
    await t.call("POST", "/api/learn/results", "two");
    expect(put).toHaveBeenLastCalledWith('["two"]', 2, "new");
    await t.call("POST", "/api/practice/step", "");
    expect(put).toHaveBeenLastCalledWith('["two"]', 3, "none");
    expect(await history(open(b))).toEqual(["one", "two"]);
    await t.call("POST", "/api/learn/reset", "");
    expect(put).toHaveBeenLastCalledWith('["one","two"]', 4, "all");
  });

  it("goes on with its own copy when the browser refuses to keep it, and says so once", async () => {
    const b = browser();
    const notKept = vi.fn();
    const t = open(b, program(), notKept);
    await t.call("POST", "/api/learn/results", "one");
    const { put } = b.store;
    b.store.put = async () => {
      throw new DOMException("", "QuotaExceededError");
    };
    expect((await t.call("POST", "/api/learn/results", "two")).status).toBe(200);
    expect(await history(t)).toEqual(["one", "two"]);
    await t.call("POST", "/api/learn/results", "three");
    expect(notKept).toHaveBeenCalledOnce();
    b.store.put = put; // room again: the next change keeps them all
    await t.call("POST", "/api/learn/results", "four");
    expect(await history(open(b))).toEqual(["one", "two", "three", "four"]);
  });

  it("keeps a round whose export failed with the next one", async () => {
    const b = browser();
    const p = program();
    const t = open(b, p);
    await history(t);
    p.refuse = true;
    expect((await t.call("POST", "/api/learn/results", "one")).status).toBe(200);
    expect(await b.store.file()).toBeNull();
    p.refuse = false;
    await t.call("POST", "/api/learn/results", "two");
    expect(await history(open(b))).toEqual(["one", "two"]);
  });

  it("takes in a round finished while the clock was ahead as finished now", async () => {
    const b = browser();
    const past = '{"id":"a","finishedAt":"2026-01-02T03:04:05.123456789Z"}';
    const ahead = `{"id":"b","finishedAt":"${new Date(Date.now() + 3_600_000).toISOString()}"}`;
    await b.store.put(`[${past},${ahead}]`, 1, "all");
    const [first, second] = await history(open(b));
    expect(first).toEqual(JSON.parse(past));
    expect(Date.parse(second.finishedAt)).toBeLessThanOrEqual(Date.now());
    expect(Date.parse(second.finishedAt)).toBeGreaterThan(Date.now() - 60_000);
  });
});

describe("once", () => {
  it("makes one thing for all who ask, and makes it again after a failure", async () => {
    let made = 0;
    const get = once(async () => {
      if (++made === 1) throw new Error("app.wasm did not load");
      return made;
    });
    await expect(Promise.all([get(), get()])).rejects.toThrow();
    expect(made).toBe(1);
    expect(await Promise.all([get(), get()])).toEqual([2, 2]);
  });
});
