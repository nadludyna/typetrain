<script module lang="ts">
  import { app } from "../core/state.svelte";
  import { LANGS } from "../core/texts.svelte";
  import { swap } from "./swap";

  // what the clicks so far ask for: the page follows them at its own pace (ui/swap.ts), so a click counts from here
  let theme = app.theme;
  const NAMES = { en: "English", pl: "Polski", ru: "Русский" };
  const toLang = (id: (typeof LANGS)[number]) => swap("lang", () => app.setLang(id));
  function nextTheme() {
    theme = theme === "dark" ? "light" : "dark";
    swap("theme", () => app.setTheme(theme));
  }

  const MOON = "M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z";
  const SUN =
    "M12 3v2M12 19v2M5 5l1.4 1.4M17.6 17.6 19 19M3 12h2M19 12h2M5 19l1.4-1.4M17.6 6.4 19 5M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z";
</script>

<script lang="ts">
  // One control of the whole site: its languages, all in sight, or the theme a click turns on.
  import { T } from "../core/texts.svelte";
  import { tip } from "./tip";

  let { of }: { of: "theme" | "lang" } = $props();

  const to = $derived(app.theme === "dark" ? T.nav.toLight : T.nav.toDark);
  const KEY = "flex h-[30px] items-center gap-2 rounded-lg px-2 text-[14px] leading-none font-medium whitespace-nowrap lowercase";
</script>

{#if of === "lang"}
  <div class="flex items-center" role="group" aria-label={T.nav.language}>
    {#each LANGS as id (id)}
      <button type="button" class="hue {KEY} font-mono {app.lang === id ? 'chosen' : 'ctl text-faint'}" aria-label="{id} {NAMES[id]}" lang={id} aria-pressed={app.lang === id} onclick={() => toLang(id)}>{id}</button>
    {/each}
  </div>
{:else}
  <!-- a key from the other side: in the colours the page takes when it is pressed -->
  <button type="button" class="other" aria-label={to} use:tip={to} onclick={nextTheme}>
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"
      ><path d={app.theme === "dark" ? SUN : MOON} /></svg
    >
  </button>
{/if}

<style>
  .other {
    display: grid;
    width: 28px;
    height: 22px;
    margin: 0 8px 0 6px;
    place-items: center;
    border-radius: 6px;
    background: var(--other-key);
    box-shadow: 0 2px 0 var(--other-side);
    color: var(--other-ink);
    translate: 0 -1px;
    transition: translate 120ms var(--ease);
  }
  .other:hover {
    translate: 0 -2px;
  }
  .other:active {
    translate: 0 1px;
  }
</style>
