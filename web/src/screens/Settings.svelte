<script lang="ts">
  // What concerns every mode, in three groups picked at the top: typing (the
  // caret, the keyboard's colours and hands, the daily goal), the site (its
  // language, its theme, the first visit again) and the progress data
  // (export, import, start Learn over, reset). A mode's own settings are on
  // its screen.
  import { get, post } from "../core/api";
  import type { Snippet } from "svelte";
  import type { File, Imported } from "../core/api-types";
  import { layer, Rank } from "../core/route.svelte";
  import { app, GOALS } from "../core/state.svelte";
  import { LANGS, type Lang, T } from "../core/texts.svelte";
  import { refreshLearn } from "../modes/learn";
  import { refreshReinforce } from "../modes/reinforce";
  import { toast } from "../ui/messages.svelte";
  import { edge } from "../ui/fit";
  import Picker from "../ui/Picker.svelte";
  import { pill } from "../ui/pill";
  import { swap } from "../ui/swap";
  import { wheel } from "../ui/wheel";

  let { close }: { close: () => void } = $props();
  let dialog = $state<HTMLDialogElement>();
  let asking = $state<"learn" | "all" | "import" | null>(null);

  const TABS = [
    { id: "typing", name: () => T.settings.typing, icon: "M6 4h12a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3zM10 16h4" },
    {
      id: "site",
      name: () => T.settings.site,
      icon: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c2.5 2.5 3.8 5.5 3.8 9s-1.3 6.5-3.8 9M12 3C9.5 5.5 8.2 8.5 8.2 12s1.3 6.5 3.8 9",
    },
    { id: "progress", name: () => T.settings.data, icon: "M5 20v-8M12 20V5M19 20v-5" },
  ] as const;
  let tab = $state<(typeof TABS)[number]["id"]>("typing");
  function step(by: 1 | -1) {
    const next = TABS[TABS.findIndex((t) => t.id === tab) + by];
    if (next) tab = next.id;
  }
  // each language under its own name, whatever the page speaks
  const LANG_NAMES: Record<Lang, string> = { en: "English", pl: "Polski", ru: "Русский" };
  interface Choice {
    on: boolean;
    label: string;
    pick: () => void;
  }
  // a backup read and waiting for a yes: an import replaces every round you have
  let pending: unknown = null;
  // the rounds an import replaces: every kept round, whatever mode it was typed in, so counted from the export
  let mine = $state(0);

  // the dialog itself takes the focus, not its first button: a ringed Export looked chosen
  $effect(() => {
    dialog?.showModal();
    dialog?.focus();
  });
  // the page under the dialog takes no keys; Escape closes it (the dialog's own)
  // the arrows go from group to group, unless a picker in the dialog took them for itself
  layer(Rank.settings, (e) => {
    if (e.key === "ArrowLeft") step(-1);
    else if (e.key === "ArrowRight") step(1);
  });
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

  async function exportFile() {
    const file = await get<File>("/api/export");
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
    await post(asking === "learn" ? "/api/learn/reset" : "/api/reset");
    // everything reset: today's clock starts from nothing too
    if (asking === "all") app.forgetGivenUp();
    asking = null;
    await refresh();
    close();
  }

</script>

<!-- a yes before anything that replaces or deletes data, said where it was asked for -->
{#snippet ask()}
  <div class="flex flex-col justify-between gap-3 rounded-xl bg-bad-soft p-4 md:h-full">
    <span>{asking === "learn" ? T.settings.confirmLearn : asking === "import" ? T.settings.confirmImport(mine) : T.settings.confirmReset}</span>
    <div class="flex gap-2">
      <button
        type="button"
        class="btn"
        onclick={() => {
          asking = null;
          pending = null;
        }}>{T.settings.cancel}</button
      >
      <button type="button" class="rounded-lg bg-bad px-3 py-2 text-paper" onclick={confirm}
        >{asking === "learn" ? T.settings.restartLearn : asking === "import" ? T.settings.import : T.settings.reset}</button
      >
    </div>
  </div>
{/snippet}

<dialog
  bind:this={dialog}
  use:edge
  tabindex="-1"
  class="pop m-auto w-[500px] max-w-[calc(100vw-2rem)] rounded-2xl outline-none backdrop:animate-[fade_140ms_var(--ease)_backwards] border border-line bg-surface p-6 text-ink shadow-[var(--rim-glow)] backdrop:bg-[rgb(0_0_0/.6)]"
  onclose={close}
  onclick={outside}
  aria-label={T.settings.title}
>
  <div class="flex flex-col">
    <div class="flex items-center justify-between pb-4">
      <h2 class="text-xl font-semibold">{T.settings.title}</h2>
      <button type="button" class="-mr-2 grid size-9 place-items-center rounded-lg text-dim hover:text-ink" aria-label={T.stats.back} onclick={() => dialog?.close()}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"
          ><path d="M6 6l12 12M18 6 6 18" /></svg
        >
      </button>
    </div>
    <!-- the groups, across the whole width: one is open at a time, each of the same three rows, so the dialog keeps
         its size from one to the next -->
    <div class="relative grid grid-cols-3 gap-1 rounded-xl bg-paper p-1" role="tablist" aria-label={T.settings.title} use:wheel={(by) => step(by === 1 ? -1 : 1)}>
      <span
        use:pill={`${tab} ${app.lang}`}
        class="absolute origin-top-left rounded-lg bg-raised [[data-theme=light]_&]:bg-surface [[data-theme=light]_&]:shadow-[0_1px_3px_rgb(0_0_0/.14)]"
      ></span>
      {#each TABS as t (t.id)}
        {@const on = tab === t.id}
        <button
          type="button"
          role="tab"
          aria-selected={on}
          class="relative flex h-10 items-center justify-center gap-2 rounded-lg text-[15px] font-semibold {on ? 'text-accent-text' : 'text-sub hover:text-ink'}"
          onclick={() => (tab = t.id)}
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"
            ><path d={t.icon} /></svg
          >
          {t.name()}
        </button>
      {/each}
    </div>
    <!-- one row a setting: its name on the left, the choice on the right -->
    {#snippet row(label: string, body: Snippet)}
      <div class="flex h-14 items-center justify-between gap-4 max-md:h-auto max-md:flex-col max-md:items-start max-md:gap-2.5 max-md:py-3">
        <span class="text-sm font-medium text-sub">{label}</span>
        <div class="flex gap-2">{@render body()}</div>
      </div>
    {/snippet}
    <!-- a choice as buttons like every other of the dialog, the chosen ones in the accent; the wheel steps through -->
    {#snippet choice(label: string, options: Choice[], turn?: (by: 1 | -1) => void)}
      <div class="flex gap-2" role="group" aria-label={label} use:wheel={(by) => turn?.(by)}>
        {#each options as o (o.label)}
          <button
            type="button"
            class="btn {o.on ? 'text-accent-text shadow-[inset_0_0_0_1px_var(--color-accent-edge)]' : ''}"
            aria-pressed={o.on}
            onclick={o.pick}>{o.label}</button
          >
        {/each}
      </div>
    {/snippet}
    {#snippet caret()}
      {@render choice(
        T.settings.caret,
        [
          { on: app.glide, label: T.settings.glides, pick: () => app.setGlide(true) },
          { on: !app.glide, label: T.settings.jumps, pick: () => app.setGlide(false) },
        ],
        () => app.setGlide(!app.glide),
      )}
    {/snippet}
    {#snippet board()}
      {@render choice(T.footer.keyboard, [
        { on: app.colors, label: T.keyboard.colors, pick: () => app.toggleColors() },
        { on: app.hands, label: T.keyboard.hands, pick: () => app.toggleHands() },
      ])}
    {/snippet}
    {#snippet goal()}
      <span class="flex h-10 items-center rounded-lg bg-raised px-3">
        <Picker
          label={T.footer.goal}
          value={app.goal}
          pick={(n) => app.setGoal(n)}
          options={GOALS.map((n) => ({ value: n, label: n ? T.footer.goalMin(n) : T.footer.goalOff }))}
        />
      </span>
    {/snippet}
    {#snippet language()}
      {@render choice(
        T.settings.language,
        LANGS.map((l) => ({ on: app.lang === l, label: LANG_NAMES[l], pick: () => swap(() => app.setLang(l)) })),
        (by) => {
          const next = LANGS[LANGS.indexOf(app.lang) + by];
          if (next) swap(() => app.setLang(next));
        },
      )}
    {/snippet}
    {#snippet theme()}
      {@render choice(
        T.settings.theme,
        [
          { on: app.theme === "dark", label: T.settings.dark, pick: () => swap(() => app.setTheme("dark")) },
          { on: app.theme === "light", label: T.settings.light, pick: () => swap(() => app.setTheme("light")) },
        ],
        () => swap(() => app.setTheme(app.theme === "dark" ? "light" : "dark")),
      )}
    {/snippet}
    {#snippet first()}
      <button type="button" class="btn" onclick={() => app.replay("logo")}>{T.settings.replayIntro}</button>
      <button type="button" class="btn" onclick={() => app.replay("guide")}>{T.settings.replayGuide}</button>
    {/snippet}
    {#snippet backup()}
      <button type="button" class="btn" onclick={exportFile}>{T.settings.export}</button>
      <label class="cursor-pointer btn">{T.settings.import}<input type="file" accept="application/json" class="hidden" onchange={importFile} /></label>
    {/snippet}
    {#snippet learn()}
      <button type="button" class="btn" onclick={() => (asking = "learn")}>{T.settings.restartLearn}</button>
    {/snippet}
    {#snippet all()}
      <button type="button" class="btn text-bad" onclick={() => (asking = "all")}>{T.settings.reset}</button>
    {/snippet}
    <div class="pt-3 md:h-[180px]" role="tabpanel" aria-label={TABS.find((t) => t.id === tab)?.name()}>
      {#if tab === "typing"}
        {@render row(T.settings.caret, caret)}
        {@render row(T.footer.keyboard, board)}
        {@render row(T.footer.goal, goal)}
      {:else if tab === "site"}
        {@render row(T.settings.language, language)}
        {@render row(T.settings.theme, theme)}
        {@render row(T.settings.first, first)}
      {:else if asking}
        {@render ask()}
      {:else}
        {@render row(T.settings.backup, backup)}
        {@render row(T.nav.learn, learn)}
        {@render row(T.settings.all, all)}
      {/if}
    </div>
  </div>
</dialog>
