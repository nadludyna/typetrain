<script lang="ts">
  // The progress data: a button on the strip, in the place of the keyboard's while the stats are open, and the panel it
  // opens over the board: export, import and starting over. An import over rounds you have and starting over ask first, in
  // the same panel: the focus is on the answer that changes nothing, and a click on another one is the yes. Esc, a click
  // elsewhere or a key typed outside the panel closes it. It changes twice a second at most, so a button hammered does
  // not make a large area flash.
  import { canRetry, dropUnsaved, get, post } from "../core/api";
  import type { File, Imported } from "../core/api-types";
  import { deliver, layer, Rank } from "../core/route.svelte";
  import { app } from "../core/state.svelte";
  import { T } from "../core/texts.svelte";
  import { refreshAll } from "../modes/refresh";
  import { settled, VIEW_MS } from "../typing/boardState.svelte";
  import { dismiss, toast } from "./messages.svelte";
  import { once } from "./once";
  import { tip } from "./tip";

  /** what the panel shows: all that can be done with the data, or one of its two questions */
  let view = $state<"" | "all" | "import" | "reset">("");
  const shown = settled(() => view, VIEW_MS);
  let root = $state<HTMLElement>();
  let opener = $state<HTMLButtonElement>();
  let picker = $state<HTMLInputElement>();
  let no = $state<HTMLButtonElement>(); // a question's cancel
  $effect(() => no?.focus());

  // with no rounds there is nothing to export or to erase
  const learnRounds = $derived((app.learn?.history.count ?? 0) > 0);
  const anyRounds = $derived(learnRounds || (app.practice?.history.count ?? 0) > 0);

  // a backup read and waiting for a yes: an import replaces every round you have
  let backup: unknown = null;
  // the rounds it replaces: every kept round, whatever mode it was typed in, so counted from the export
  let mine = $state(0);

  /** close puts the panel away. The keyboard's focus goes back to the button that opened it. */
  function close() {
    const walked = root?.contains(document.activeElement) && document.activeElement?.matches(":focus-visible");
    view = "";
    backup = null;
    if (walked) opener?.focus();
  }

  layer(
    Rank.question,
    (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        close();
      } else if (!root?.contains(document.activeElement) && !["Tab", "Shift", "Control", "Alt", "Meta"].includes(e.key)) {
        close();
        deliver(e);
      }
    },
    () => view !== "",
  );

  async function exportFile() {
    close();
    let file: File;
    try {
      file = await get<File>("/api/export");
    } catch {
      toast(T.server);
      return;
    }
    const url = URL.createObjectURL(new Blob([JSON.stringify(file)], { type: "application/json" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: `typetrain-${new Date().toISOString().slice(0, 10)}.json` });
    a.click();
    URL.revokeObjectURL(url);
  }

  async function importFile(e: Event) {
    const input = e.currentTarget;
    if (!(input instanceof HTMLInputElement)) return;
    const f = input.files?.[0];
    input.value = ""; // the same file can be picked again after a cancel
    if (!f) return;
    close();
    dismiss(T.data.importFail);
    let data: unknown;
    try {
      data = JSON.parse(await f.text());
    } catch {}
    if (!isBackup(data)) {
      toast(T.data.importFail);
      return;
    }
    try {
      mine = (await get<File>("/api/export")).rounds.length;
    } catch {
      toast(T.server);
      return;
    }
    if (!mine) {
      await send(data);
      return;
    }
    backup = data;
    view = "import";
  }

  /** isBackup: every export holds a progress and a list of rounds. Another program's file may hold one of them, and
   * taken for a backup it would replace every round with nothing. */
  const isBackup = (data: unknown) =>
    typeof data === "object" && data !== null &&
    "progress" in data && typeof data.progress === "object" && data.progress !== null &&
    "rounds" in data && Array.isArray(data.rounds);

  async function send(data: unknown) {
    let out: Imported;
    try {
      out = await post<Imported>("/api/import", data);
    } catch (err) {
      toast(canRetry(err) ? T.server : T.data.importFail);
      return;
    }
    // the file is in: stats that do not come say so, not that the import failed
    await refreshAll().catch(() => toast(T.server));
    toast(T.data.imported(out.rounds));
  }

  function replace() {
    const data = backup;
    close();
    void send(data);
  }

  async function erase(what: "learn" | "all") {
    close();
    try {
      await post(what === "learn" ? "/api/learn/reset" : "/api/reset");
    } catch {
      // nothing was erased: the page says why
      toast(T.server);
      return;
    }
    dropUnsaved(what);
    dismiss(T.save.failed);
    await refreshAll(what).catch(() => toast(T.server));
  }

  const hint = $derived([...(anyRounds ? [T.data.export] : []), T.data.import, ...(anyRounds ? [T.data.startOver] : [])].join(", ").toLowerCase());
  const PANEL = "pop floating absolute right-0 bottom-[calc(100%+10px)] z-30 flex max-w-[calc(100vw-32px)] flex-col p-1.5";
  const ROW = "ctl rounded-lg px-3 py-1.5 text-left lowercase";
</script>

<svelte:window
  onpointerdown={(e) => {
    if (view && e.target instanceof Node && !root?.contains(e.target)) close();
  }}
/>

<div bind:this={root} class="relative" data-progress>
  <button bind:this={opener} type="button" class="icon-button {view ? 'text-ink' : ''}" aria-label={T.data.progress} aria-expanded={view !== ""} aria-controls="progress" use:tip={view ? undefined : hint} onclick={once(() => (view ? close() : (view = "all")))}>
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" aria-hidden="true"
      ><path d="M5.5 12h.01M12 12h.01M18.5 12h.01" /></svg
    >
  </button>
  <input bind:this={picker} type="file" accept="application/json" class="hidden" onchange={importFile} />
  <!-- closed, or about to show something else, and still on the screen for a moment, the panel takes no click -->
  {#if shown() === "all"}
    <div id="progress" class="{PANEL} w-[200px]" role="group" aria-label={T.data.progress} inert={view !== "all"}>
      {#if anyRounds}<button type="button" class={ROW} onclick={exportFile}>{T.data.export}</button>{/if}
      <button type="button" class={ROW} onclick={() => picker?.click()}>{T.data.import}</button>
      {#if anyRounds}<button type="button" class={ROW} onclick={() => (view = "reset")}>{T.data.startOver}</button>{/if}
    </div>
  {:else if shown() === "import"}
    <div id="progress" class="{PANEL} w-[340px]" role="alertdialog" aria-label={T.data.import} aria-describedby="import-asks" inert={view !== "import"}>
      <p id="import-asks" class="px-3 py-1.5 text-pretty">{T.data.confirmImport(mine)}</p>
      <div class="flex justify-end">
        {@render cancel()}
        <button type="button" class="{ROW} font-semibold text-bad" onclick={replace}>{T.data.replace}</button>
      </div>
    </div>
  {:else if shown() === "reset"}
    <div id="progress" class="{PANEL} w-[400px]" role="dialog" aria-label={T.data.startOver} inert={view !== "reset"}>
      {#if learnRounds}{@render way(T.data.restartLearn, T.data.confirmLearn, "learn")}{/if}
      {@render way(T.data.reset, T.data.confirmReset, "all")}
      <div class="flex justify-end">{@render cancel()}</div>
    </div>
  {/if}
</div>

{#snippet cancel()}<button bind:this={no} type="button" class={ROW} onclick={close}>{T.data.cancel}</button>{/snippet}

{#snippet way(name: string, erases: string, what: "learn" | "all")}
  <button type="button" class="flex flex-col gap-0.5 rounded-lg px-3 py-2 text-left hover:bg-bad-soft" aria-describedby="erases-{what}" aria-label={name} onclick={() => erase(what)}>
    <span class="font-semibold text-bad lowercase">{name}</span>
    <span id="erases-{what}" class="text-pretty text-sub">{erases}</span>
  </button>
{/snippet}
