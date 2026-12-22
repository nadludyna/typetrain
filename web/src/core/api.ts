// The API: JSON over HTTP to the Go server, or on GitHub Pages to the same Go
// program running in the page (pages.ts). The shapes are api-types.ts.

import { onPagesChange, pagesCall } from "./pages";
import { keep, kept } from "./stored";

declare const __PAGES__: boolean;

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
  /** A try again may work: no answer, the server busy (408, 429) or failed (5xx); never another 4xx. */
  get retryable() {
    return this.status === 0 || this.status === 408 || this.status === 429 || this.status >= 500;
  }
}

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

/** onChangedElsewhere sets what the page does when the data changed in another tab: on GitHub Pages each tab keeps
 * its own copy and takes in another's when it comes back to the front; a server holds one copy for every tab. */
export function onChangedElsewhere(run: () => void) {
  if (__PAGES__) onPagesChange(run);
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
      throw new ApiError(0, "no connection");
    } finally {
      clearTimeout(wait);
    }
    status = res.status;
    // after this answer is handled: what it starts asks the server again
    if (res.headers.get(NEW_GUEST)) setTimeout(newGuest);
  }
  if (status < 200 || status >= 300) {
    let message = `HTTP ${status}`;
    try {
      message = JSON.parse(answer).error ?? message;
    } catch {}
    throw new ApiError(status, message);
  }
  try {
    return JSON.parse(answer) as T;
  } catch {
    // a 200 that is no JSON is not the server's (a proxy's or a portal's page): as if it had not answered
    throw new ApiError(0, "no answer from the server");
  }
}

export const get = <T>(path: string) => call<T>("GET", path);
export const post = <T>(path: string, body: unknown = {}) => call<T>("POST", path, body);

const TRIES = 3;

/** A round's end the server has not got yet: sent again by sendUnsaved. */
interface Unsaved {
  path: string;
  body: unknown;
}

const UNSAVED = "unsaved"; // kept in the browser, so a reload does not lose them

/**
 * save sends the end of a round, again twice when the server was not reached
 * or failed: the round's id makes a round that got through once kept once.
 * If it still does not get through, the round waits in the browser for
 * sendUnsaved.
 */
export async function save<T>(path: string, body: unknown): Promise<T> {
  for (let i = 1; ; i++) {
    try {
      return await post<T>(path, body);
    } catch (err) {
      if (!(err instanceof ApiError) || !err.retryable) throw err;
      if (i >= TRIES) {
        keep(UNSAVED, [...kept<Unsaved[]>(UNSAVED, []), { path, body }]);
        throw err;
      }
      await new Promise((r) => setTimeout(r, 400 * i));
    }
  }
}

/**
 * sendUnsaved sends the rounds that did not get through, oldest first, and
 * says how many got through now. One the server turns down (4xx) is dropped;
 * once one cannot go now (no answer, the server busy), the rest wait with it
 * for the next time, untried. Asked again while it runs, it is the same run.
 */
export function sendUnsaved(): Promise<number> {
  sending ??= sendAll().finally(() => (sending = null));
  return sending;
}

let sending: Promise<number> | null = null;

async function sendAll(): Promise<number> {
  const waiting = kept<Unsaved[]>(UNSAVED, []);
  if (!waiting.length) return 0;
  const left: Unsaved[] = [];
  let sent = 0;
  for (const u of waiting) {
    if (left.length) {
      left.push(u);
      continue;
    }
    try {
      await post(u.path, u.body);
      sent++;
    } catch (err) {
      if (err instanceof ApiError && err.retryable) left.push(u);
    }
  }
  // a round that failed meanwhile was added after these
  keep(UNSAVED, [...left, ...kept<Unsaved[]>(UNSAVED, []).slice(waiting.length)]);
  return sent;
}

/** roundId is a new random id for a round, the same in every try. */
export const roundId = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
