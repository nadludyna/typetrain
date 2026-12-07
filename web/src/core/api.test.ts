import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ANSWER_MS, ApiError, get, save, sendUnsaved } from "./api";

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
    expect(await sendUnsaved()).toBe(1);
    expect(calls).toBe(2);
    expect(unsaved().map((u: { body: { id: number } }) => u.body.id)).toEqual([2, 3]);
  });
});
