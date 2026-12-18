<script lang="ts">
  // The progress data, at the foot of the stats: export, import, start Learn over, reset everything, as quiet words
  // in one line. Anything that replaces or erases data asks first, in that same line: the question, then cancel and
  // the act again.
  import { get, post } from "../core/api";
  import type { File, Imported } from "../core/api-types";
  import { app } from "../core/state.svelte";
  import { T } from "../core/texts.svelte";
  import { refreshLearn } from "../modes/learn";
  import { refreshReinforce } from "../modes/reinforce";
  import { toast } from "../ui/messages.svelte";

  // centred under the one sentence of empty stats; otherwise at the right of their foot. Restart Learn only on Learn's
  // stats: it is an action on that mode
  let { center = false, mode }: { center?: boolean; mode: "learn" | "reinforce" } = $props();

  let asking = $state<"learn" | "all" | "import" | null>(null);
  // a backup read and waiting for a yes: an import replaces every round you have
  let pending: unknown = null;
  // the rounds an import replaces: every kept round, whatever mode it was typed in, so counted from the export
  let mine = $state(0);

  const learnRounds = $derived((app.learn?.history.count ?? 0) > 0);
  const anyRounds = $derived(learnRounds || (app.reinforce?.history.count ?? 0) > 0);

  const act = "ctl rounded-md px-1.5 py-1 font-mono text-[13px] font-medium whitespace-nowrap lowercase";

  // the data changed under the page: every mode's stats again, and a new round from them
  async function refresh() {
    await Promise.all([refreshLearn(), refreshReinforce()]);
    app.replaced++;
  }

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
        asking = "import";
      } else await send(data);
    } catch {
      toast(T.settings.importFail);
    }
  }

  async function send(data: unknown) {
    try {
      const out = await post<Imported>("/api/import", data);
      await refresh();
      toast(T.settings.imported(out.rounds));
    } catch {
      toast(T.settings.importFail);
    }
  }

  async function confirm() {
    if (asking === "import") {
      const data = pending;
      asking = null;
      pending = null;
      await send(data);
      return;
    }
    try {
      await post(asking === "learn" ? "/api/learn/reset" : "/api/reset");
    } catch {
      // nothing was erased: the question goes, and the page says why
      asking = null;
      toast(T.server);
      return;
    }
    asking = null;
    await refresh().catch(() => toast(T.server));
  }
</script>

<div class="flex min-h-8 flex-wrap items-center gap-x-1.5 gap-y-1 text-sub {center ? 'justify-center' : 'justify-end max-md:justify-start'}" role="group" aria-label={T.settings.progress} data-progress>
  {#if asking}
    <span class="mr-3 font-ui text-sm text-ink">{asking === "learn" ? T.settings.confirmLearn : asking === "import" ? T.settings.confirmImport(mine) : T.settings.confirmReset}</span>
    <button
      type="button"
      class="{act}"
      onclick={() => {
        asking = null;
        pending = null;
      }}>{T.settings.cancel}</button
    >
    <button type="button" class="{act} font-semibold text-bad" onclick={confirm}
      >{asking === "learn" ? T.settings.restartLearn : asking === "import" ? T.settings.import : T.settings.reset}</button
    >
  {:else}
    <!-- Export and reset only when there are rounds; import always -->
    {#if anyRounds}<button type="button" class="{act}" onclick={exportFile}>{T.settings.export}</button>{/if}
    <label class="{act} cursor-pointer"
      >{T.settings.import}<input type="file" accept="application/json" class="hidden" onchange={importFile} /></label
    >
    {#if learnRounds && mode === "learn"}<button type="button" class="{act}" onclick={() => (asking = "learn")}>{T.settings.restartLearn}</button>{/if}
    <!-- Reset is grey at rest and red on hover; the confirmation step stays red -->
    {#if anyRounds}<button type="button" class="{act} [--ctl-hover:var(--bad)]" onclick={() => (asking = "all")}>{T.settings.reset}</button>{/if}
  {/if}
</div>
