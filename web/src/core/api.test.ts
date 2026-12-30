import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ANSWER_MS, ApiError, dropUnsaved, Erased, get, onServerBack, post, RETRY_MS, save, sendUnsaved } from "./api";

let items: Map<string, string>;

beforeEach(() => {
  items = new Map();
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => items.get(k) ?? null,
    setItem: (k: string, v: string) => items.set(k, v),
  });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const answer = (status: number, body: string) => () => Promise.resolve(new Response(body, { status }));
const unsaved = () => JSON.parse(items.get("tt.unsaved") ?? "[]");

describe("call", () => {
  it("gives up on an answer that never comes, as on no connection: a try again may work", async () => {
    vi.useFakeTimers();
    vi.stubGlobal("fetch", (_: string, init: RequestInit) => {
      return new Promise((_, reject) =>
        init.signal?.addEventListener("abort", () => reject(new DOMException("", "AbortError"))),
      );
    });
    const out = get("/api/learn/stats").catch((err: unknown) => err);
    await vi.advanceTimersByTimeAsync(ANSWER_MS);
    const err = await out;
    expect(err).toBeInstanceOf(ApiError);
    expect(err instanceof ApiError && err.retryable).toBe(true);
  });

  it("takes an answer that is no JSON (a proxy's page) as a failed server, not a crash", async () => {
    vi.stubGlobal("fetch", answer(200, "<html>Bad gateway</html>"));
    const err = await get("/api/learn/stats").catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err instanceof ApiError && err.retryable).toBe(true);
  });

  it("takes too many requests (429) as a wait, not a no", async () => {
    vi.stubGlobal("fetch", answer(429, '{"error":"too many requests: try again in a moment"}'));
    const err = await get("/api/learn/stats").catch((e: unknown) => e);
    expect(err instanceof ApiError && err.retryable).toBe(true);
  });
});

describe("save", () => {
  it("keeps a round the server is too busy for, to send later", async () => {
    vi.useFakeTimers();
    vi.stubGlobal("fetch", answer(429, '{"error":"too many requests"}'));
    const out = save("/api/learn/results", { id: "a" }).catch((e: unknown) => e);
    await vi.advanceTimersByTimeAsync(5000);
    expect(await out).toBeInstanceOf(ApiError);
    expect(unsaved()).toEqual([{ path: "/api/learn/results", body: { id: "a" } }]);
  });

  it("keeps the round from before the first try, so a reload while it saves does not lose it", async () => {
    let done = (_: Response) => {};
    vi.stubGlobal("fetch", () => new Promise<Response>((resolve) => (done = resolve)));
    const out = save("/api/learn/results", { id: "a" });
    expect(unsaved()).toEqual([{ path: "/api/learn/results", body: { id: "a" } }]);
    done(new Response("{}"));
    await out;
    expect(unsaved()).toEqual([]);
  });

  it("lets go of a round only when the program itself turns it down (400), not on a proxy's 404", async () => {
    vi.useFakeTimers();
    for (const [status, waits] of [
      [400, 0],
      [404, 1],
    ] as const) {
      vi.stubGlobal("fetch", answer(status, "{}"));
      const out = save("/api/learn/results", { id: "a" }).catch((e: unknown) => e);
      await vi.advanceTimersByTimeAsync(5000);
      expect(await out).toBeInstanceOf(ApiError);
      expect(unsaved(), `${status}`).toHaveLength(waits);
    }
  });
});

describe("dropUnsaved", () => {
  it("drops the waiting rounds of the mode that was erased, or of all of them", () => {
    const waiting = ["learn", "practice"].map((mode) => ({ path: `/api/${mode}/results`, body: { id: mode } }));
    items.set("tt.unsaved", JSON.stringify(waiting));
    dropUnsaved("learn");
    expect(unsaved()).toEqual([waiting[1]]);
    items.set("tt.unsaved", JSON.stringify(waiting));
    dropUnsaved("practice");
    expect(unsaved()).toEqual([waiting[0]]);
    dropUnsaved("all");
    expect(unsaved()).toEqual([]);
  });

  it("stops a round that is tried again, and says that it was erased", async () => {
    vi.useFakeTimers();
    const send = vi.fn(answer(500, "{}"));
    vi.stubGlobal("fetch", send);
    const out = save("/api/learn/results", { id: "a" }).catch((e: unknown) => e);
    await vi.advanceTimersByTimeAsync(100); // the first try has failed, and the second is to come
    dropUnsaved("all");
    await vi.advanceTimersByTimeAsync(5000);
    expect(await out).toBeInstanceOf(Erased);
    expect(send).toHaveBeenCalledTimes(1);
    expect(unsaved()).toEqual([]);
  });
});

describe("sendUnsaved", () => {
  it("stops at the first round the server cannot take now and keeps the rest, in order", async () => {
    items.set("tt.unsaved", JSON.stringify([1, 2, 3].map((n) => ({ path: "/api/learn/results", body: { id: n } }))));
    let calls = 0;
    vi.stubGlobal("fetch", () => {
      calls++;
      return calls === 1
        ? Promise.resolve(new Response("{}", { status: 200 }))
        : Promise.resolve(new Response("{}", { status: 429 }));
    });
    expect(await sendUnsaved()).toEqual({ sent: 1, refused: 0 });
    expect(calls).toBe(2);
    expect(unsaved().map((u: { body: { id: number } }) => u.body.id)).toEqual([2, 3]);
  });

  it("does not send a round that was dropped while the one before it was on its way", async () => {
    items.set("tt.unsaved", JSON.stringify([1, 2].map((n) => ({ path: "/api/learn/results", body: { id: n } }))));
    let calls = 0;
    vi.stubGlobal("fetch", async () => {
      calls++;
      dropUnsaved("all");
      return new Response("{}", { status: 200 });
    });
    expect(await sendUnsaved()).toEqual({ sent: 1, refused: 0 });
    expect(calls).toBe(1);
  });

  it("keeps a round on a proxy's 404, and drops one the program turns down, which it reports", async () => {
    items.set("tt.unsaved", JSON.stringify([{ path: "/api/learn/results", body: { id: "a" } }]));
    vi.stubGlobal("fetch", answer(404, "<html>"));
    expect(await sendUnsaved()).toEqual({ sent: 0, refused: 0 });
    expect(unsaved()).toHaveLength(1);
    vi.stubGlobal("fetch", answer(400, '{"error":"keys: samples: too many"}'));
    expect(await sendUnsaved()).toEqual({ sent: 0, refused: 1 });
    expect(unsaved()).toEqual([]);
  });

  it("sends a round in the same visit when the browser's storage is blocked", async () => {
    vi.useFakeTimers();
    const blocked = () => {
      throw new DOMException("", "SecurityError");
    };
    vi.stubGlobal("localStorage", { getItem: blocked, setItem: blocked });
    vi.stubGlobal("fetch", answer(500, "{}"));
    const out = save("/api/learn/results", { id: "a" }).catch((e: unknown) => e);
    await vi.advanceTimersByTimeAsync(5000);
    await out;
    vi.stubGlobal("fetch", answer(200, "{}"));
    expect(await sendUnsaved()).toEqual({ sent: 1, refused: 0 });
    expect(await sendUnsaved()).toEqual({ sent: 0, refused: 0 });
  });
});

describe("onServerBack", () => {
  it("runs again and again while a round waits, with no other request to say that the server is back", async () => {
    vi.useFakeTimers();
    const again = vi.fn(() => void sendUnsaved());
    onServerBack(again);
    vi.stubGlobal("fetch", answer(500, "{}"));
    const out = save("/api/learn/results", { id: "a" }).catch((e: unknown) => e);
    await vi.advanceTimersByTimeAsync(1200); // its three tries
    await out;
    await vi.advanceTimersByTimeAsync(2 * RETRY_MS);
    expect(again).toHaveBeenCalledTimes(2);
    expect(unsaved()).toHaveLength(1);
    vi.stubGlobal("fetch", answer(200, "{}"));
    await vi.advanceTimersByTimeAsync(RETRY_MS);
    expect(unsaved()).toEqual([]);
    await vi.advanceTimersByTimeAsync(5 * RETRY_MS);
    expect(again, "nothing waits").toHaveBeenCalledTimes(3);
  });

  it("runs once the server answers a request while a round waits, and not for a round still being saved", async () => {
    vi.useFakeTimers();
    const back = vi.fn();
    onServerBack(back);
    let done = (_: Response) => {};
    vi.stubGlobal("fetch", (path: string) =>
      path.endsWith("/results")
        ? new Promise<Response>((resolve) => (done = resolve))
        : Promise.resolve(new Response("{}")),
    );
    const out = save("/api/learn/results", { id: "a" });
    await post("/api/learn/portion");
    await vi.runAllTimersAsync();
    expect(back, "a round on its way").not.toHaveBeenCalled();
    done(new Response("{}"));
    await out;
    await post("/api/learn/portion");
    await vi.runAllTimersAsync();
    expect(back, "nothing waits").not.toHaveBeenCalled();
    items.set("tt.unsaved", JSON.stringify([{ path: "/api/learn/results", body: { id: "b" } }]));
    await post("/api/learn/portion");
    await vi.runAllTimersAsync();
    expect(back).toHaveBeenCalledOnce();
  });
});
