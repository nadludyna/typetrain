// GitHub Pages: there is no server, so the Go program runs in the page as
// WebAssembly (cmd/typetrain/main_wasm.go) and answers the API through
// goApi. Its data lives in the page's memory: after every change it is
// exported to the browser's IndexedDB and imported again on the next visit,
// and by every other tab of the site before it next answers.

declare const __BUILD__: string;

type Answer = { status: number; body: string };

declare global {
  interface Window {
    Go: new () => { importObject: WebAssembly.Imports; run(instance: WebAssembly.Instance): Promise<void> };
    goApi?: Go;
  }
}

/** Go is the program in the page, as goApi answers. */
export type Go = (method: string, path: string, body: string) => Answer;

/** Store is where the Go program's data waits between visits: the file it last exported, and how many times one was
 * kept, so a tab sees that another kept one since. */
export interface Store {
  rev(): Promise<number>;
  file(): Promise<string | null>;
  /** put fails when the browser refuses to keep the file: no room left, or storage blocked. */
  put(file: string, rev: number): Promise<void>;
}

/** Lock runs one call at a time across every tab of the browser. */
export type Lock = <T>(run: () => Promise<T>) => Promise<T>;

/** tab is one page's way to the Go program in it. Every tab runs its own program with its own copy of the data and
 * keeps the whole of it, so before a call it takes in what another tab kept since it last looked: kept over a newer
 * copy, its own would lose that tab's rounds. It says whether it took in any, for the page to show it. notKept runs
 * the first time the browser refuses to keep a change: the copy in the page is then the only one. */
export function tab(go: Go, store: Store, lock: Lock, notKept: () => void) {
  let seen = -1; // the store's count this tab's copy came from; none yet, so the first call takes in what is kept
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
        if (method === "POST" && answer.status === 200 && !path.endsWith("/portion")) {
          const file = go("GET", "/api/export", "");
          if (file.status === 200) {
            try {
              await store.put(file.body, seen + 1);
              seen++;
            } catch {
              // the count stays, so the older file is not taken in over this copy, which the next change keeps whole
              if (!told) notKept();
              told = true;
            }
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

// A new name when the export format breaks: a kept file that fails to import would leave every call unanswered.
const DB = "typetrain";
const STORE = "progress";
const KEY = "file";

function idb(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    try {
      const open = indexedDB.open(DB, 1);
      open.onupgradeneeded = () => open.result.createObjectStore(STORE);
      open.onsuccess = () => resolve(open.result);
      open.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

const REV = "rev";

/** read is one value of the store, null when there is none or no store. */
async function read(key: string): Promise<unknown> {
  const db = await idb();
  if (!db) return null;
  return new Promise((resolve) => {
    const req = db.transaction(STORE).objectStore(STORE).get(key);
    req.onsuccess = () => resolve(req.result ?? null);
    req.onerror = () => resolve(null);
  });
}

const indexed: Store = {
  rev: async () => {
    const rev = await read(REV);
    return typeof rev === "number" ? rev : 0; // a file kept before the count: 0, which a new tab has not seen
  },
  file: async () => {
    const file = await read(KEY);
    return typeof file === "string" ? file : null;
  },
  // the file and its count in one transaction, done before the lock lets another tab read them
  async put(file, rev) {
    const db = await idb();
    if (!db) throw new Error("no store");
    await new Promise<void>((resolve, reject) => {
      const t = db.transaction(STORE, "readwrite");
      t.objectStore(STORE).put(file, KEY);
      t.objectStore(STORE).put(rev, REV);
      t.oncomplete = () => resolve();
      t.onerror = t.onabort = () => reject(t.error);
    });
  },
};

// a browser without Web Locks has no other tab to wait for that it can know of
const locked: Lock = (run) => (navigator.locks ? navigator.locks.request("typetrain-data", run) : run());

/** built is the address of a file of the program. The page, its script and the program must be of one build, but only the
 * script has its content in its name: under a plain name, a browser that opened the last version minutes ago would run
 * that version's program from its cache. So the build is in the address. */
const built = (file: string) => `${import.meta.env.BASE_URL}${file}?v=${__BUILD__}`;

/** start loads the program into the page. A load that failed is tried again by the next call, as the page asks again by
 * itself while it has no answer (App.svelte). */
const start = once(async () => {
  await new Promise<void>((resolve, reject) => {
    const s = document.createElement("script");
    s.src = built("wasm_exec.js");
    s.onload = () => resolve();
    s.onerror = () => reject(new Error("wasm_exec.js did not load"));
    document.head.append(s);
  });
  const go = new window.Go();
  const loaded = new Promise((r) => addEventListener("go-ready", r, { once: true }));
  const wasm = await WebAssembly.instantiateStreaming(fetch(built("app.wasm")), go.importObject);
  go.run(wasm.instance);
  await loaded;
  const page = tab(
    (method, path, body) => window.goApi?.(method, path, body) ?? { status: 0, body: "" },
    indexed,
    locked,
    () => notKept(),
  );
  // back to a tab another one changed the data in: it shows what is kept now
  document.addEventListener("visibilitychange", async () => {
    if (document.visibilityState === "visible" && (await page.caughtUp())) changed();
  });
  return page;
});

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

export async function pagesCall(method: string, path: string, body: string): Promise<Answer> {
  let page: ReturnType<typeof tab>;
  try {
    page = await start();
  } catch {
    return { status: 0, body: "" }; // the program did not load: as a server that does not answer
  }
  return page.call(method, path, body);
}
