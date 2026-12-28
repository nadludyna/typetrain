<script lang="ts">
  // The progress data: a button of the header beside the one of the stats, while they are open, and the panel it opens
  // under it: export and import. An import over rounds you have asks first, in the same panel, with the focus on the
  // cancel. Erasing the data is in the footer (ui/Reset.svelte).
  import { canRetry, get, post } from "../core/api";
  import type { File, Imported } from "../core/api-types";
  import { app } from "../core/state.svelte";
  import { T } from "../core/texts.svelte";
  import { refreshAll, refreshStats } from "../modes/refresh";
  import { dismiss, toast } from "./messages.svelte";
  import { once } from "./once";
  import { Panel, PANEL, ROW } from "./panel.svelte";
  import { tip } from "./tip";

  // a backup read and waiting for a yes: an import replaces every round you have
  let backup: unknown = null;

  /** what the panel shows: all that can be done with the data, or the import's question */
  const panel = new Panel<"all" | "import">(() => (backup = null));
  let picker = $state<HTMLInputElement>();

  // with no rounds there is nothing to export
  const rounds = $derived((app.learn?.history.count ?? 0) + (app.practice?.history.count ?? 0));

  async function exportFile() {
    panel.close();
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
    panel.close();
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
      await refreshStats(); // another window may have brought rounds since: none is replaced unasked
    } catch {
      toast(T.server);
      return;
    }
    if (!rounds) {
      await send(data);
      return;
    }
    backup = data;
    panel.view = "import";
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
    panel.close();
    void send(data);
  }

  const hint = $derived([...(rounds ? [T.data.export] : []), T.data.import].join(", ").toLowerCase());
</script>

<!-- its panel hangs from the header's right end (ui/Header.svelte), so it is as wide as it needs in a narrow window too -->
<div bind:this={panel.root} data-progress>
  <button bind:this={panel.opener} type="button" class="tab flex max-[60.5rem]:w-9 max-[60.5rem]:px-0 max-sm:h-9 {panel.view ? 'on' : ''}" aria-label={T.data.progress} aria-expanded={panel.view !== ""} aria-controls="progress" use:tip={panel.view ? undefined : hint} onclick={once(() => panel.toggle("all"))}>
    <span class="max-[60.5rem]:hidden" aria-hidden="true">{T.data.progress}</span>
    <!-- under 60.5rem, where the Russian words of all three buttons do not fit beside the modes: a file, and its two ways,
         out of the browser and back in -->
    <svg class="hidden max-[60.5rem]:block" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"
      ><path d="M14 2.5H6A2 2 0 0 0 4 4.5v15a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8.5zM14 2.5V8.5h6M9.3 11.5v6m-2-2 2 2 2-2M14.7 17.5v-6m-2 2 2-2 2 2" />
    </svg
    >
  </button>
  <input bind:this={picker} type="file" accept="application/json" class="hidden" onchange={importFile} />
  <!-- closed, or about to show something else, and still on the screen for a moment, the panel takes no click -->
  {#if panel.shown() === "all"}
    <div id="progress" class="{PANEL} right-0 top-[calc(100%+10px)] w-[200px]" role="group" aria-label={T.data.progress} inert={panel.view !== "all"}>
      {#if rounds}<button type="button" class={ROW} onclick={exportFile}>{T.data.export}</button>{/if}
      <button type="button" class={ROW} onclick={() => picker?.click()}>{T.data.import}</button>
    </div>
  {:else if panel.shown() === "import"}
    <div id="progress" class="{PANEL} right-0 top-[calc(100%+10px)] w-[340px]" role="alertdialog" aria-label={T.data.import} aria-describedby="import-asks" inert={panel.view !== "import"}>
      <p id="import-asks" class="px-3 py-1.5 text-pretty">{T.data.confirmImport(rounds)}</p>
      <div class="flex justify-end">
        <button bind:this={panel.no} type="button" class={ROW} onclick={() => panel.close()}>{T.data.cancel}</button>
        <button type="button" class="{ROW} font-semibold text-bad" onclick={replace}>{T.data.replace}</button>
      </div>
    </div>
  {/if}
</div>
