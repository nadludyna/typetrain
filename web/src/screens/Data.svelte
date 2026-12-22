<script lang="ts">
  // The progress data: starting over (Reset.svelte), export and import, as quiet words in one line, in the footer's right
  // corner while the stats are open. An import over rounds you have asks first, in a panel over that line: the question,
  // then cancel and import again. The keys are the panel's while it is open, and Esc is a no.
  import { tick } from "svelte";
  import { canRetry, get, post } from "../core/api";
  import type { File, Imported } from "../core/api-types";
  import { layer, Rank } from "../core/route.svelte";
  import { app } from "../core/state.svelte";
  import { T } from "../core/texts.svelte";
  import { refreshAll } from "../modes/refresh";
  import { toast } from "../ui/messages.svelte";
  import Reset from "./Reset.svelte";

  let picker: HTMLInputElement | undefined = $state();
  let opener: HTMLButtonElement | undefined = $state();
  let no: HTMLButtonElement | undefined = $state();
  let asking = $state(false);
  // a backup read and waiting for a yes: an import replaces every round you have
  let pending: unknown = null;
  // the rounds an import replaces: every kept round, whatever mode it was typed in, so counted from the export
  let mine = $state(0);

  const anyRounds = $derived((app.learn?.history.count ?? 0) > 0 || (app.practice?.history.count ?? 0) > 0);

  const act = "ctl rounded-md px-1.5 py-1 text-sm font-medium whitespace-nowrap lowercase";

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
    let data: unknown;
    try {
      data = JSON.parse(await f.text());
    } catch {}
    if (!isBackup(data)) {
      toast(T.settings.importFail);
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
    pending = data;
    asking = true;
    await tick();
    no?.focus();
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
      toast(canRetry(err) ? T.server : T.settings.importFail);
      return;
    }
    // the file is in: stats that do not come say so, not that the import failed
    await refreshAll().catch(() => toast(T.server));
    toast(T.settings.imported(out.rounds));
  }

  /** answer closes the question, and the focus goes back to where it came from. */
  function answer(yes: boolean) {
    const data = pending;
    asking = false;
    pending = null;
    opener?.focus();
    if (yes) void send(data);
  }

  layer(
    Rank.question,
    (e) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      answer(false);
    },
    () => asking,
  );
</script>

<div class="relative flex min-h-8 flex-wrap items-center justify-end gap-x-1.5 text-sub" role="group" aria-label={T.settings.progress} data-progress>
  {#if asking}
    <!-- over the corner of the footer, which has no room for a sentence -->
    <div role="alertdialog" aria-label={T.settings.import} aria-describedby="import-asks" class="pop floating absolute right-0 bottom-[calc(100%+8px)] z-30 flex w-[340px] max-w-[calc(100vw-32px)] flex-wrap justify-end gap-1.5 p-3">
      <span id="import-asks" class="mr-3 font-ui text-sm text-ink">{T.settings.confirmImport(mine)}</span>
      <button bind:this={no} type="button" class="{act}" onclick={() => answer(false)}>{T.settings.cancel}</button>
      <button type="button" class="{act} font-semibold text-bad" onclick={() => answer(true)}>{T.settings.import}</button>
    </div>
  {/if}
  <!-- with no rounds there is nothing to erase or to export -->
  {#if anyRounds}
    <Reset look={act} disabled={asking} />
    <button type="button" class="{act}" onclick={exportFile}>{T.settings.export}</button>
  {/if}
  <!-- a button, as a label takes no focus from the keyboard -->
  <button bind:this={opener} type="button" class="{act}" onclick={() => picker?.click()}>{T.settings.import}</button>
  <input bind:this={picker} type="file" accept="application/json" class="hidden" onchange={importFile} />
</div>
