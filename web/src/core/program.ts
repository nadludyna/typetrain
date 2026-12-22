// The Go program on GitHub Pages, as its worker holds it (pages.worker.ts): its data lives in the worker's memory. Every
// change is exported to the browser's IndexedDB, and all of it is imported again on the next visit, and by every other
// tab of the site before it next answers.

export type Answer = { status: number; body: string };

/** Program answers a call of the API, as goApi does (cmd/typetrain/main_wasm.go). */
export type Program = (method: string, path: string, body: string) => Answer;

/** Store is where the Go program's data waits between visits, and how many times a change of it was kept, so a tab sees
 * that another kept one since. */
export interface Store {
  rev(): Promise<number>;
  /** file is all of it, as the program imports it; null when there is none. */
  file(): Promise<string | null>;
  /** put keeps an exported file. `rounds` says which of its rounds: all, in place of those there are; the new one, beside
   * them; none, as only the progress changed. It fails when the browser refuses: no room left, or storage blocked. */
  put(file: string, rev: number, rounds: Rounds): Promise<void>;
}
type Rounds = "all" | "new" | "none";

/** What a change does to the rounds, by the end of its address; any other (a reset, an import) may change them all. */
const CHANGES: Record<string, Rounds> = { results: "new", step: "none" };

/** Lock runs one call at a time across every tab of the browser. */
export type Lock = <T>(run: () => Promise<T>) => Promise<T>;

/** tab is one page's way to its Go program. Every tab runs its own program with its own copy of the data and
 * keeps its changes over it, so before a call it takes in what another tab kept since it last looked: kept over a newer
 * copy, its own would lose that tab's rounds. It says whether it took in any, for the page to show it. notKept runs
 * the first time the browser refuses to keep a change: the copy in memory is then the only one. */
export function tab(go: Program, store: Store, lock: Lock, notKept: () => void) {
  let seen = -1; // the store's count this tab's copy came from; none yet, so the first call takes in what is kept
  let behind = false; // a change was not kept: the next one is kept with all before it
  let told = false;
  async function catchUp(): Promise<boolean> {
    const rev = await store.rev();
    if (rev === seen) return false;
    const file = await store.file();
    if (file && go("POST", "/api/import", notAhead(file)).status !== 200)
      throw new Error("the kept data did not go in");
    seen = rev;
    return true;
  }
  return {
    call: (method: string, path: string, body: string): Promise<Answer> =>
      lock(async () => {
        try {
          await catchUp();
        } catch {
          return { status: 0, body: "" }; // as if there were no answer: its own copy, behind, is not kept over
        }
        const answer = go(method, path, body);
        // A portion changes nothing kept: only a round's end, a step, a reset or an import do.
        const changed = path.slice(path.lastIndexOf("/") + 1);
        if (method === "POST" && answer.status === 200 && changed !== "portion") {
          // a round's end writes one round, so it takes as long after a thousand rounds as after ten
          const rounds = behind ? "all" : (CHANGES[changed] ?? "all");
          behind = true; // until this change is kept
          try {
            const file = go("GET", `/api/export${rounds === "all" ? "" : "?last=1"}`, "");
            if (file.status !== 200) throw new Error("no export");
            await store.put(file.body, seen + 1, rounds);
            seen++;
            behind = false;
          } catch {
            // the count stays, so what is kept, now older, is not taken in over this copy
            if (!told) notKept();
            told = true;
          }
        }
        return answer;
      }),
    /** caughtUp takes in what another tab kept, and says whether there was any. */
    caughtUp: () => lock(() => catchUp().catch(() => false)),
  };
}

/** notAhead is a kept file with every round finished by now: the program takes in no round from the future, and one typed
 * while the computer's clock was ahead would keep the whole file out once the clock is right. */
function notAhead(file: string): string {
  const now = new Date();
  return file.replace(/"finishedAt":"([^"]+)"/g, (kept, at) =>
    Date.parse(at) > now.getTime() ? `"finishedAt":"${now.toISOString()}"` : kept,
  );
}

/** once makes a thing for the first who asks and gives the same one to all; after a failure it is made again. */
export function once<T>(make: () => Promise<T>): () => Promise<T> {
  let made: Promise<T> | null = null;
  return () => {
    made ??= make().catch((err: unknown) => {
      made = null;
      throw err;
    });
    return made;
  };
}

// A new name when what is kept changes its form: data that fails to go in would leave every call unanswered
const DB = "typetrain-rounds";
const ROUNDS = "rounds"; // every round by itself, in the order they were typed
const KEPT = "kept"; // the progress and the count of changes, under their names

/** open is a connection to the browser's store; null where it has none to give. */
function open(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    try {
      const open = indexedDB.open(DB, 1);
      open.onupgradeneeded = () => {
        open.result.createObjectStore(ROUNDS, { autoIncrement: true });
        open.result.createObjectStore(KEPT);
      };
      open.onsuccess = () => resolve(open.result);
      open.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

/** within runs one transaction: `ask` makes its requests and gives the way to read their results once it is done. */
async function within<T>(mode: IDBTransactionMode, ask: (of: (store: string) => IDBObjectStore) => () => T) {
  const db = await open();
  if (!db) return null;
  try {
    const t = db.transaction([ROUNDS, KEPT], mode);
    const results = ask((store) => t.objectStore(store));
    await new Promise<void>((resolve, reject) => {
      t.oncomplete = () => resolve();
      t.onabort = () => reject(t.error);
    });
    return results();
  } finally {
    db.close();
  }
}

export const indexed: Store = {
  async rev() {
    const rev = await within("readonly", (of) => {
      const rev = of(KEPT).get("rev");
      return () => rev.result as number | undefined;
    });
    return rev ?? 0;
  },
  file: () =>
    within("readonly", (of) => {
      const progress = of(KEPT).get("progress");
      const rounds = of(ROUNDS).getAll();
      return () => progress.result && `{"progress":${progress.result},"rounds":[${rounds.result.join(",")}]}`;
    }),
  async put(file, rev, which) {
    const { progress, rounds } = JSON.parse(file) as { progress: unknown; rounds: unknown[] };
    const done = await within("readwrite", (of) => {
      if (which === "all") of(ROUNDS).clear();
      if (which !== "none") for (const round of rounds) of(ROUNDS).add(JSON.stringify(round));
      of(KEPT).put(JSON.stringify(progress), "progress");
      of(KEPT).put(rev, "rev");
      return () => true;
    });
    if (!done) throw new Error("no store");
  },
};

// a browser without Web Locks has no other tab to wait for that it can know of
export const locked: Lock = (run) => (navigator.locks ? navigator.locks.request("typetrain-data", run) : run());
