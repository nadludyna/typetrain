<script lang="ts">
  // The export and the import of the progress: two buttons of the footer, which do it at once. Only an import over rounds
  // you have asks first, in a panel over the buttons, with the focus on the cancel. The reset stands beside them
  // (ui/Reset.svelte).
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

  const panel = new Panel<"import">(() => (backup = null));
  let picker = $state<HTMLInputElement>();

  // with no rounds there is nothing to export
  const rounds = $derived((app.learn?.history.count ?? 0) + (app.practice?.history.count ?? 0));

  async function exportFile() {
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

  // onto a line and off it: down into a file, up out of one
  const SAVE = "M12 4v11M7.5 10.5 12 15l4.5-4.5M5 19.5h14";
  const LOAD = "M12 15V4M7.5 8.5 12 4l4.5 4.5M5 19.5h14";
</script>

<div bind:this={panel.root} class="contents" data-progress>
  {@render key(T.data.export, SAVE, exportFile, !rounds)}
  {@render key(T.data.import, LOAD, () => picker?.click(), false, (el) => { panel.opener = el; })}
  <input bind:this={picker} type="file" accept="application/json" class="hidden" onchange={importFile} />
  <!-- closed and still on the screen for a moment, the panel takes no click -->
  {#if panel.shown()}
    <div class="{PANEL} bottom-[calc(50%+26px)] left-0 w-[340px]" role="alertdialog" aria-label={T.data.import} aria-describedby="import-asks" inert={!panel.view}>
      <p id="import-asks" class="px-3 py-1.5 text-pretty">{T.data.confirmImport(rounds)}</p>
      <div class="flex justify-end">
        <button bind:this={panel.no} type="button" class={ROW} onclick={() => panel.close()}>{T.data.cancel}</button>
        <button type="button" class="{ROW} font-semibold text-bad" onclick={replace}>{T.data.replace}</button>
      </div>
    </div>
  {/if}
</div>

{#snippet key(name: string, sign: string, act: () => void, off = false, opens?: (el: HTMLButtonElement) => void)}
  <button type="button" class="tab quiet flex gap-2" aria-label={name} disabled={off} use:tip={name} onclick={once(act)} {@attach opens}>
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d={sign} /></svg>
    <span class="max-md:hidden" aria-hidden="true">{name}</span>
  </button>
{/snippet}
