// The API: JSON over HTTP to the Go server, or on GitHub Pages to the same Go
// program in a worker of the page (pages.ts). The shapes are api-types.ts.

import { onPagesChange, onPagesNotKept, pagesCall } from "./pages";
import { keep, kept } from "./stored";

declare const __PAGES__: boolean;

export class ApiError extends Error {
  /** status is the answer's; 0 when none came from the server */
  constructor(readonly status: number) {
    super(`HTTP ${status}`);
  }
  /** A try again may work: anything but a 400, the program's own no. Another 4xx comes from what stands before it (a
   * proxy, a deploy under way) and passes. */
  get retryable() {
    return this.status !== 400;
  }
}

/** canRetry: the request failed, and the same one may work later. */
export const canRetry = (err: unknown) => err instanceof ApiError && err.retryable;

/** ANSWER_MS is how long a request waits for its whole answer: past it, it is no connection, and a round's save
 * goes on to its next try instead of saying "saving" for ever. */
export const ANSWER_MS = 15_000;

/** RETRY_MS is how long the page waits before it asks again for what did not come. */
export const RETRY_MS = 3000;

// the server's mark on an answer for which it began a new guest (internal/trainer/http.go)
const NEW_GUEST = "X-New-Guest";
let newGuest = () => {};

/** onNewGuest sets what the page does when an answer says the guest cookie went and a new guest began. */
export function onNewGuest(run: () => void) {
  newGuest = run;
}

/** onChangedElsewhere sets what the page does when the data may have changed in another tab, once this one comes back
 * to the front: on GitHub Pages when another tab did keep a change, which this one's copy then takes in; with a server
 * every time, as only the server knows. */
export function onChangedElsewhere(run: () => void) {
  if (__PAGES__) onPagesChange(run);
  else
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") run();
    });
}

/** onNotKept sets what the page does when the browser, which holds the data on GitHub Pages, refuses to keep it. */
export function onNotKept(run: () => void) {
  if (__PAGES__) onPagesNotKept(run);
}

async function call<T>(method: "GET" | "POST", path: string, body?: unknown): Promise<T> {
  const text = body === undefined ? "" : JSON.stringify(body);
  let status: number;
  let answer: string;
  if (__PAGES__) {
    ({ status, body: answer } = await pagesCall(method, path, text));
  } else {
    const gone = new AbortController();
    const wait = setTimeout(() => gone.abort(), ANSWER_MS);
    let res: Response;
    try {
      res = await fetch(path, {
        method,
        headers: { "Content-Type": "application/json" },
        body: text || undefined,
        signal: gone.signal,
      });
      answer = await res.text();
    } catch {
      throw new ApiError(0);
    } finally {
      clearTimeout(wait);
    }
    status = res.status;
    // after this answer is handled: what it starts asks the server again
    if (res.headers.get(NEW_GUEST)) setTimeout(newGuest);
  }
  if (status < 200 || status >= 300) throw new ApiError(status);
  try {
    return JSON.parse(answer) as T;
  } catch {
    // a 200 that is no JSON is not the server's (a proxy's or a portal's page): as if it had not answered
    throw new ApiError(0);
  }
}

export const get = <T>(path: string) => call<T>("GET", path);

export async function post<T>(path: string, body: unknown = {}): Promise<T> {
  const answer = await call<T>("POST", path, body);
  // after this answer is handled, as with a new guest
  if (!sending && waiting().length) setTimeout(serverBack);
  return answer;
}

let serverBack = () => {};
let again: ReturnType<typeof setTimeout> | undefined;

/** onServerBack sets what sends the waiting rounds again (sendUnsaved). It runs when the server answers another request,
 * and every RETRY_MS while a round waits, as a screen may make no request of its own (Basics). The browser's "online"
 * event is not enough: it is about the network, not the server. */
export function onServerBack(run: () => void) {
  serverBack = run;
}

function sendLater() {
  clearTimeout(again);
  again = setTimeout(() => serverBack(), RETRY_MS);
}

const TRIES = 3;

/** A round's end the server has not got yet. */
interface Unsaved {
  path: string;
  body: { id: string };
}

const UNSAVED = "unsaved"; // kept in the browser, so a reload does not lose them
const saving = new Set<string>(); // the ids of the rounds save is sending now
const erased = new Set<string>(); // of them, the ones whose data was erased meanwhile (dropUnsaved)

/** Erased: the round was not saved, as the data it belongs to was erased while it was sent. */
export class Erased extends Error {}

/** waiting is the rounds to send again, oldest first, without those save is still sending. */
const waiting = () => kept<Unsaved[]>(UNSAVED, []).filter((u) => !saving.has(u.body.id));

/** settle takes a round off the list: the server has it, or turned it down. */
const settle = (id: string) =>
  keep(
    UNSAVED,
    kept<Unsaved[]>(UNSAVED, []).filter((u) => u.body.id !== id),
  );

/**
 * save sends the end of a round, again twice when the server was not reached
 * or failed: the round's id makes a round that got through once kept once.
 * The round is in the browser from before the first try, so closing the page
 * does not lose it, and waits there for sendUnsaved if no try gets through.
 */
export async function save<T>(path: string, body: Unsaved["body"]): Promise<T> {
  keep(UNSAVED, [...kept<Unsaved[]>(UNSAVED, []), { path, body }]);
  saving.add(body.id);
  try {
    for (let i = 1; ; i++) {
      try {
        const answer = await call<T>("POST", path, body);
        settle(body.id);
        return answer;
      } catch (err) {
        if (erased.delete(body.id)) throw new Erased();
        if (!canRetry(err)) settle(body.id);
        else if (i >= TRIES) sendLater();
        if (!canRetry(err) || i >= TRIES) throw err;
        await new Promise((r) => setTimeout(r, 400 * i));
        if (erased.delete(body.id)) throw new Erased();
      }
    }
  } finally {
    saving.delete(body.id);
    erased.delete(body.id);
  }
}

/** Erase is what a reset erases: one mode, or everything. */
export type Erase = "learn" | "practice" | "all";

/** dropUnsaved forgets the waiting rounds of the data that was erased: sent later, they would be back in it. */
export function dropUnsaved(what: Erase) {
  const gone = (u: Unsaved) => what === "all" || u.path.startsWith(`/api/${what}/`);
  const all = kept<Unsaved[]>(UNSAVED, []);
  for (const u of all) if (gone(u) && saving.has(u.body.id)) erased.add(u.body.id);
  keep(
    UNSAVED,
    all.filter((u) => !gone(u)),
  );
}

/** What became of the rounds that waited: how many the server took and how many it turned down. */
interface Sent {
  sent: number;
  refused: number;
}

/**
 * sendUnsaved sends the rounds that did not get through, oldest first. One
 * the server turns down is dropped; once one cannot go now (no answer, the
 * server busy), the rest wait with it for the next time, untried. Asked again
 * while it runs, it is the same run.
 */
export function sendUnsaved(): Promise<Sent> {
  sending ??= sendAll().finally(() => (sending = null));
  return sending;
}

let sending: Promise<Sent> | null = null;

async function sendAll(): Promise<Sent> {
  const out = { sent: 0, refused: 0 };
  for (const u of waiting()) {
    // dropped meanwhile: its data was erased (dropUnsaved)
    if (!waiting().some((w) => w.body.id === u.body.id)) continue;
    try {
      await call("POST", u.path, u.body);
      out.sent++;
    } catch (err) {
      if (canRetry(err)) {
        sendLater();
        break;
      }
      out.refused++;
    }
    settle(u.body.id);
  }
  return out;
}

/** roundId is a new random id for a round, the same in every try. */
export const roundId = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
