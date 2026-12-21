// GitHub Pages: there is no server, so the Go program runs in the page as
// WebAssembly (cmd/typetrain/main_wasm.go) and answers the API through
// goApi. Its data lives in the page's memory: after every change it is
// exported to the browser's IndexedDB and imported again on the next visit,
// and by every other tab of the site before it next answers.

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
  put(file: string, rev: number): Promise<void>;
}

/** Lock runs one call at a time across every tab of the browser. */
export type Lock = <T>(run: () => Promise<T>) => Promise<T>;

/** tab is one page's way to the Go program in it. Every tab runs its own program with its own copy of the data and
 * keeps the whole of it, so before a call it takes in what another tab kept since it last looked: kept over a newer
 * copy, its own would lose that tab's rounds. It says whether it took in any, for the page to show it. */
export function tab(go: Go, store: Store, lock: Lock) {
  let seen = -1; // the store's count this tab's copy came from; none yet, so the first call takes in what is kept
  async function catchUp(): Promise<boolean> {
    const rev = await store.rev();
    if (rev === seen) return false;
    const file = await store.file();
    if (file && go("POST", "/api/import", file).status !== 200) throw new Error("the kept data did not go in");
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
            await store.put(file.body, seen + 1);
            seen++;
          }
        }
        return answer;
      }),
    /** caughtUp takes in what another tab kept, and says whether there was any. */
    caughtUp: () => lock(() => catchUp().catch(() => false)),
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
    if (!db) return;
    await new Promise<void>((resolve) => {
      const t = db.transaction(STORE, "readwrite");
      t.objectStore(STORE).put(file, KEY);
      t.objectStore(STORE).put(rev, REV);
      t.oncomplete = t.onerror = t.onabort = () => resolve();
    });
  },
};

// a browser without Web Locks has no other tab to wait for that it can know of
const locked: Lock = (run) => (navigator.locks ? navigator.locks.request("typetrain-data", run) : run());

let ready: Promise<ReturnType<typeof tab>> | null = null;

function start(): Promise<ReturnType<typeof tab>> {
  ready ??= (async () => {
    await new Promise<void>((resolve, reject) => {
      const s = document.createElement("script");
      s.src = `${import.meta.env.BASE_URL}wasm_exec.js`;
      s.onload = () => resolve();
      s.onerror = () => reject(new Error("wasm_exec.js did not load"));
      document.head.append(s);
    });
    const go = new window.Go();
    const loaded = new Promise((r) => addEventListener("go-ready", r, { once: true }));
    const wasm = await WebAssembly.instantiateStreaming(fetch(`${import.meta.env.BASE_URL}app.wasm`), go.importObject);
    go.run(wasm.instance);
    await loaded;
    const page = tab(
      (method, path, body) => window.goApi?.(method, path, body) ?? { status: 0, body: "" },
      indexed,
      locked,
    );
    // back to a tab another one changed the data in: it shows what is kept now
    document.addEventListener("visibilitychange", async () => {
      if (document.visibilityState === "visible" && (await page.caughtUp())) changed();
    });
    return page;
  })();
  return ready;
}

let changed = () => {};

/** onPagesChange sets what the page does when it has taken in data another tab kept. */
export function onPagesChange(run: () => void) {
  changed = run;
}

export async function pagesCall(method: string, path: string, body: string): Promise<Answer> {
  return (await start()).call(method, path, body);
}
