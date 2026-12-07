<script lang="ts">
  // Every choice of the page, as one list, so nothing to set stands among what is read while typing: the accuracy
  // a letter must reach in Learn, Reinforce's kind of round and its difficulty, the keyboard of the mode open;
  // then, set apart by space, the progress data (export, import, start Learn over, reset). The language and the
  // theme are in the footer.
  import { get, post } from "../core/api";
  import type { Snippet } from "svelte";
  import type { File, Imported } from "../core/api-types";
  import { layer, Rank } from "../core/route.svelte";
  import { app, HARDNESS, KINDS, type Kind, keep } from "../core/state.svelte";
  import { T } from "../core/texts.svelte";
  import { refreshLearn, setMastery } from "../modes/learn";
  import { refreshReinforce } from "../modes/reinforce";
  import { toast } from "../ui/messages.svelte";
  import { edge } from "../ui/fit";
  import Picker from "../ui/Picker.svelte";
  import Segmented from "../ui/Segmented.svelte";

  let { close }: { close: () => void } = $props();
  // the mode the settings were opened over: its keyboard is the one shown or hidden here
  const mode = $derived(app.screen === "welcome" ? null : app.screen);
  let dialog = $state<HTMLDialogElement>();
  let asking = $state<"learn" | "all" | "import" | null>(null);

  // a backup read and waiting for a yes: an import replaces every round you have
  let pending: unknown = null;
  // the rounds an import replaces: every kept round, whatever mode it was typed in, so counted from the export
  let mine = $state(0);

  // a segmented control takes up to four options; more take a picker
  const SEGMENTS = 4;
  const masteries = $derived((app.learn?.masteries ?? []).map((m) => ({ value: m, label: `${m}%` })));
  // the difficulties the page has words for, each with the mistake limit the server gives it
  const difficulties = $derived(
    HARDNESS.flatMap((h) => {
      const limit = app.reinforce?.difficulties.find((d) => d.name === h)?.mistakes;
      if (h !== "" && !limit) return [];
      return [{ value: h, label: T.difficulty[h], tip: limit ? T.difficulty.tip.limit(limit) : T.difficulty.tip.none }];
    }),
  );
  // a quiet text button of the progress row
  const act = "rounded-md px-1.5 py-1 font-mono text-[14px] font-medium whitespace-nowrap lowercase";

  // the dialog itself takes the focus, not its first button: a ringed Export looked chosen
  $effect(() => {
    dialog?.showModal();
    dialog?.focus();
  });
  // the page under the dialog takes no keys; Escape closes it (the dialog's own)
  layer(Rank.settings);
  // a click or tap on the dimmed page closes it too: a phone has no Escape
  function outside(e: MouseEvent) {
    const r = dialog?.getBoundingClientRect();
    if (r && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) dialog?.close();
  }

  // the data changed under the page: every mode's stats again, and a new round from them
  async function refresh() {
    await Promise.all([refreshLearn(), refreshReinforce()]);
    app.replaced++;
  }

  function setKind(k: Kind) {
    app.kind.reinforce = k;
    keep("kind", app.kind);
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
    close();
  }
</script>

<!-- one row a setting: its name on the left, the choice on the right -->
{#snippet row(label: string, body: Snippet, keys = "")}
  <div class="flex min-h-12 items-center justify-between gap-4 max-md:flex-col max-md:items-start max-md:gap-2.5 max-md:py-2.5">
    <!-- the keys that do the same from anywhere, as the footer names its own; on the dialog's face a chip sinks in, as the choices do -->
    <span class="flex items-center gap-2 text-[15px] text-sub"
      >{label}{#if keys}<span class="flex gap-1 font-mono max-md:hidden">{#each keys.split(" ") as k (k)}<kbd class="kbd bg-paper!">{k}</kbd>{/each}</span>{/if}</span
    >
    {@render body()}
  </div>
{/snippet}

{#snippet mark()}
  {#if masteries.length <= SEGMENTS}
    <Segmented label={T.letter.mastery} value={app.learn?.mastery ?? 0} pick={setMastery} options={masteries} />
  {:else}
    <Picker label={T.letter.mastery} value={app.learn?.mastery ?? 0} pick={setMastery} options={masteries} />
  {/if}
{/snippet}

{#snippet kind()}
  <Segmented
    label={T.kind.label}
    value={app.kind.reinforce}
    pick={setKind}
    options={KINDS.map((k) => ({ value: k, label: T.kind[k], tip: T.kind.tip[k] }))}
  />
{/snippet}

{#snippet difficulty()}
  <Segmented
    label={T.difficulty.label}
    value={app.difficulty}
    pick={(d) => {
      app.difficulty = d;
      keep("difficulty", d);
    }}
    options={difficulties}
  />
{/snippet}

{#snippet board()}
  {#if mode}
    <Segmented
      label={T.footer.keyboard}
      value={app.keyboard[mode]}
      pick={(on) => {
        if (on !== app.keyboard[mode]) app.toggleKeyboard(mode);
      }}
      options={[
        { value: true, label: T.keyboard.shown },
        { value: false, label: T.keyboard.hidden },
      ]}
    />
  {/if}
{/snippet}

{#snippet progress()}
  <div class="flex flex-wrap justify-end gap-x-1.5 max-md:justify-start max-md:-ml-1.5">
    <button type="button" class="{act} text-sub hover:text-ink" onclick={exportFile}>{T.settings.export}</button>
    <label class="{act} cursor-pointer text-sub hover:text-ink"
      >{T.settings.import}<input type="file" accept="application/json" class="hidden" onchange={importFile} /></label
    >
    <button type="button" class="{act} text-sub hover:text-ink" onclick={() => (asking = "learn")}>{T.settings.restartLearn}</button>
    <button type="button" class="{act} text-bad" onclick={() => (asking = "all")}>{T.settings.reset}</button>
  </div>
{/snippet}

<!-- a yes before anything that replaces or deletes data, said where it was asked for -->
{#snippet ask()}
  <div class="flex flex-col justify-between gap-3 md:h-full">
    <span class="text-[15px] leading-snug">{asking === "learn" ? T.settings.confirmLearn : asking === "import" ? T.settings.confirmImport(mine) : T.settings.confirmReset}</span>
    <div class="-ml-1.5 flex gap-1.5">
      <button
        type="button"
        class="{act} text-sub hover:text-ink"
        onclick={() => {
          asking = null;
          pending = null;
        }}>{T.settings.cancel}</button
      >
      <button type="button" class="{act} font-semibold text-bad" onclick={confirm}
        >{asking === "learn" ? T.settings.restartLearn : asking === "import" ? T.settings.import : T.settings.reset}</button
      >
    </div>
  </div>
{/snippet}

<dialog
  bind:this={dialog}
  use:edge
  tabindex="-1"
  class="pop m-auto w-[520px] max-w-[calc(100vw-2rem)] rounded-2xl bg-surface px-8 pt-6 pb-7 text-ink outline-none backdrop:animate-[fade_140ms_var(--ease)_backwards] backdrop:bg-[rgb(14_14_16/.72)] max-md:px-5 [[data-theme=light]_&]:backdrop:bg-[rgb(246_245_241/.72)]"
  onclose={close}
  onclick={outside}
  aria-label={T.settings.title}
>
  <div class="flex items-center justify-between pb-2">
    <h2 class="text-xl font-semibold">{T.settings.title}</h2>
    <button type="button" class="-mr-2 grid size-9 place-items-center rounded-lg text-faint hover:text-sub" aria-label={T.stats.back} onclick={() => dialog?.close()}>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"
        ><path d="M6 6l12 12M18 6 6 18" /></svg
      >
    </button>
  </div>
  <div class="flex flex-col gap-1">
    {#if masteries.length}{@render row(T.letter.mastery, mark)}{/if}
    {@render row(`${T.nav.reinforce} · ${T.kind.label}`, kind)}
    {@render row(`${T.nav.reinforce} · ${T.difficulty.label}`, difficulty)}
    {#if mode}{@render row(T.footer.keyboard, board, "alt k")}{/if}
  </div>
  <!-- the progress data, set apart by space: of one height with a question in its place, so the dialog keeps its size -->
  <div class="mt-3 flex flex-col justify-end md:h-[84px]">
    {#if asking}
      {@render ask()}
    {:else}
      {@render row(T.settings.progress, progress)}
    {/if}
  </div>
</dialog>
