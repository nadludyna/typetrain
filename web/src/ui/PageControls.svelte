<script lang="ts">
  // The page's own buttons, in the footer's corner beside the GitHub link:
  // language and theme. They concern the whole site, not a mode. A phone has
  // no Escape to open the settings with, so there they get a button too.
  import { app } from "../core/state.svelte";
  import { LANGS, T } from "../core/texts.svelte";
  import { swap } from "./swap";

  const MOON = "M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z";
  const SUN =
    "M12 3v2M12 19v2M5 5l1.4 1.4M17.6 17.6 19 19M3 12h2M19 12h2M5 19l1.4-1.4M17.6 6.4 19 5M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z";
  const SLIDERS = "M4 7h9M17 7h3M15 5v4M4 12h3M11 12h9M9 10v4M4 17h11M19 17h1M17 15v4";
  const GLOBE = "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c2.5 2.5 3.8 5.5 3.8 9s-1.3 6.5-3.8 9M12 3C9.5 5.5 8.2 8.5 8.2 12s1.3 6.5 3.8 9";
  // the language goes round: en, pl, ru, en
  const nextLang = $derived(LANGS[(LANGS.indexOf(app.lang) + 1) % LANGS.length] ?? "en");
  const icon = "grid size-10 place-items-center rounded-[10px] text-dim hover:text-ink";
  import { tip } from "./tip";

  let { settings = false }: { settings?: boolean } = $props();
</script>

<div class="-my-1.5 flex items-center gap-0.5">
  {#if settings}<button type="button" class={icon} aria-label={T.nav.settings} onclick={() => (app.settingsOpen = true)}>
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"
      ><path d={SLIDERS} /></svg
    >
  </button>{/if}
  <button
    type="button"
    class="flex h-10 items-center gap-1.5 rounded-[10px] px-2.5 font-mono text-[13px] font-semibold text-dim uppercase hover:text-ink"
    aria-label="{app.lang} {T.nav.language}"
    use:tip={T.nav.language}
    onclick={() => swap(() => app.setLang(nextLang))}
  >
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d={GLOBE} /></svg>
    {app.lang}
  </button>
  <button
    type="button"
    class={icon}
    aria-label={T.nav.theme}
    use:tip={T.nav.theme}
    onclick={(e) => swap(() => app.setTheme(app.theme === "dark" ? "light" : "dark"), e.currentTarget)}
  >
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"
      ><path d={app.theme === "dark" ? MOON : SUN} /></svg
    >
  </button>
</div>
