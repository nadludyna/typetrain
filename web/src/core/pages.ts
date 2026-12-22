// GitHub Pages: there is no server, so the Go program runs in the browser, in a worker (pages.worker.ts), and answers the
// API from there. Reading or keeping a long history takes it hundreds of milliseconds, and the page goes on meanwhile.

import type { Answer } from "./program";

/** Ask is what the page sends its worker: a call of the API under a number, or "look": take in what another tab kept. */
export type Ask = { id: number; method: string; path: string; body: string } | "look";

/** Tell is what the worker sends back: the answer to a call, or that data another tab kept was taken in, or that the
 * browser refuses to keep the data. */
export type Tell = { id: number; answer: Answer } | "changed" | "notKept";

let changed = () => {};
let notKept = () => {};

/** onPagesChange sets what the page does when it has taken in data another tab kept. */
export function onPagesChange(run: () => void) {
  changed = run;
}

/** onPagesNotKept sets what the page does when the browser refuses to keep the data. */
export function onPagesNotKept(run: () => void) {
  notKept = run;
}

let worker: Worker | null = null;
let calls = 0;
const waiting = new Map<number, (answer: Answer) => void>();

function start(): Worker {
  const w = new Worker(new URL("./pages.worker.ts", import.meta.url));
  w.onmessage = ({ data: told }: MessageEvent<Tell>) => {
    if (told === "changed") changed();
    else if (told === "notKept") notKept();
    else {
      waiting.get(told.id)?.(told.answer);
      waiting.delete(told.id);
    }
  };
  // its script did not load: as a server that does not answer, and the next call starts another
  w.onerror = () => {
    w.terminate();
    worker = null;
    for (const answer of waiting.values()) answer({ status: 0, body: "" });
    waiting.clear();
  };
  // back to a tab another one changed the data in: it shows what is kept now
  document.onvisibilitychange = () => {
    if (document.visibilityState === "visible") w.postMessage("look" satisfies Ask);
  };
  return w;
}

export function pagesCall(method: string, path: string, body: string): Promise<Answer> {
  return new Promise((resolve) => {
    const id = ++calls;
    waiting.set(id, resolve);
    worker ??= start();
    worker.postMessage({ id, method, path, body } satisfies Ask);
  });
}
