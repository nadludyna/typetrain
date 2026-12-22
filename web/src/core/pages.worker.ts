// The worker of GitHub Pages: it loads the Go program as WebAssembly and answers the page's calls (pages.ts).

import type { Ask, Tell } from "./pages";
import { indexed, locked, once, type Program, tab } from "./program";

declare const __BUILD__: string;
declare function importScripts(url: string): void; // a worker's own way to load a script

declare global {
  var Go: new () => { importObject: WebAssembly.Imports; run(instance: WebAssembly.Instance): Promise<void> };
  var goApi: Program;
}

const tell = (what: Tell) => postMessage(what);

/** built is the address of a file of the program, which lies beside the page, one folder above this script. The page,
 * its scripts and the program must be of one build, but only the scripts have their content in their names: under a plain
 * name, a browser that opened the last version minutes ago would run that version's program from its cache. So the build
 * is in the address. */
const built = (file: string) => new URL(`../${file}?v=${__BUILD__}`, location.href).href;

/** start loads the program. A load that failed is tried again by the next call, as the page asks again by itself while
 * it has no answer (App.svelte). */
const start = once(async () => {
  importScripts(built("wasm_exec.js"));
  const go = new Go();
  const loaded = new Promise((r) => addEventListener("go-ready", r, { once: true }));
  const wasm = await WebAssembly.instantiateStreaming(fetch(built("app.wasm")), go.importObject);
  go.run(wasm.instance);
  await loaded;
  return tab(goApi, indexed, locked, () => tell("notKept"));
});

addEventListener("message", async ({ data: ask }: MessageEvent<Ask>) => {
  const program = await start().catch(() => null);
  if (ask === "look") {
    if (await program?.caughtUp()) tell("changed");
    return;
  }
  // a program that did not load, or that has stopped, is like a server that does not answer
  const answer = await program?.call(ask.method, ask.path, ask.body).catch(() => null);
  tell({ id: ask.id, answer: answer ?? { status: 0, body: "" } });
});
