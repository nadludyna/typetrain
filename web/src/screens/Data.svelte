<script lang="ts">
  // The progress data: export and import, as quiet words in one line, in the footer's corner while the stats are open,
  // or under the empty stats' one sentence. An import over rounds you have asks first, in that same line: the
  // question, then cancel and the act again. Starting over is in the header, at hand on every screen (ui/Reset.svelte).
  import { get, post } from "../core/api";
  import type { File, Imported } from "../core/api-types";
  import { app } from "../core/state.svelte";
  import { T } from "../core/texts.svelte";
  import { refreshAll } from "../modes/refresh";
  import { toast } from "../ui/messages.svelte";

  // under the one sentence of empty stats, on its left edge; otherwise in the footer's right corner
  let { start = false }: { start?: boolean } = $props();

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
    try {
      const data: unknown = JSON.parse(await f.text());
      // every export holds a progress: a file without one is no backup, and is not worth a question
      if (typeof data !== "object" || data === null || !("progress" in data) || typeof data.progress !== "object" || data.progress === null)
        throw new Error("not a backup");
      mine = (await get<File>("/api/export")).rounds.length;
      if (mine > 0) {
        pending = data;
        asking = true;
      } else await send(data);
    } catch {
      toast(T.settings.importFail);
    }
  }

  async function send(data: unknown) {
    try {
      const out = await post<Imported>("/api/import", data);
      await refreshAll();
      toast(T.settings.imported(out.rounds));
    } catch {
      toast(T.settings.importFail);
    }
  }

  async function confirm() {
    const data = pending;
    asking = false;
    pending = null;
    await send(data);
  }
</script>

<div class="relative flex min-h-8 items-center gap-x-1.5 gap-y-1 text-sub {start ? '-ml-1.5 flex-wrap justify-start' : 'justify-end'}" role="group" aria-label={T.settings.progress} data-progress>
  {#if asking && !start}
    <!-- over the footer's corner, which has no room for a sentence -->
    <div class="pop floating absolute right-0 bottom-[calc(100%+8px)] z-30 flex w-[340px] max-w-[calc(100vw-32px)] flex-wrap justify-end gap-1.5 p-3">{@render question()}</div>
  {/if}
  {#if asking && start}{@render question()}
  {:else}
    <!-- Export only when there are rounds; import always -->
    {#if anyRounds}<button type="button" class="{act}" onclick={exportFile}>{T.settings.export}</button>{/if}
    <label class="{act} cursor-pointer"
      >{T.settings.import}<input type="file" accept="application/json" class="hidden" onchange={importFile} /></label
    >
  {/if}
</div>

{#snippet question()}
    <span class="mr-3 font-ui text-sm text-ink">{T.settings.confirmImport(mine)}</span>
    <button
      type="button"
      class="{act}"
      onclick={() => {
        asking = false;
        pending = null;
      }}>{T.settings.cancel}</button
    >
    <button type="button" class="{act} font-semibold text-bad" onclick={confirm}>{T.settings.import}</button>
{/snippet}
