<script module lang="ts">
  import { app } from "../core/state.svelte";
  import { LANGS } from "../core/texts.svelte";
  import { swap } from "./swap";

  // what the clicks so far ask for: the page follows them at its own pace (ui/swap.ts), so a click counts from here
  let lang = app.lang;
  let theme = app.theme;
  function nextLang() {
    lang = LANGS[(LANGS.indexOf(lang) + 1) % LANGS.length] ?? "en";
    swap("lang", () => app.setLang(lang));
  }
  function nextTheme() {
    theme = theme === "dark" ? "light" : "dark";
    swap("theme", () => app.setTheme(theme));
  }

  const MOON = "M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z";
  const SUN =
    "M12 3v2M12 19v2M5 5l1.4 1.4M17.6 17.6 19 19M3 12h2M19 12h2M5 19l1.4-1.4M17.6 6.4 19 5M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z";
</script>

<script lang="ts">
  // One control of the whole site: its theme or its language. It shows the one in use; a click takes the next.
  import { T } from "../core/texts.svelte";
  import { tip } from "./tip";

  let { of }: { of: "theme" | "lang" } = $props();

  const hint = $derived(of === "theme" ? T.nav.theme : T.nav.language);
</script>

<button type="button" class="icon-button ctl" aria-label={of === "lang" ? `${app.lang} ${hint}` : hint} use:tip={hint} onclick={of === "theme" ? nextTheme : nextLang}>
  {#if of === "lang"}
    <!-- small letters stand low in their line: raised to the middle, where the icon beside them is -->
    <span class="-translate-y-[0.06em] font-mono text-[15px] leading-none font-medium lowercase" aria-hidden="true">{app.lang}</span>
  {:else}
    <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"
      ><path d={app.theme === "dark" ? MOON : SUN} /></svg
    >
  {/if}
</button>
