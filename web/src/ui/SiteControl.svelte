<script module lang="ts">
  import { app } from "../core/state.svelte";
  import { LANGS } from "../core/texts.svelte";
  import { swap } from "./swap";

  /** SITE is the controls of the whole site, in the order they stand in. */
  export const SITE = ["theme", "lang", "guide"] as const;

  // what the clicks so far ask for: the page follows them at its own pace (ui/swap.ts), so a click counts from here
  let lang = app.lang;
  let theme = app.theme;
  function nextLang() {
    lang = LANGS[(LANGS.indexOf(lang) + 1) % LANGS.length] ?? "en";
    swap(() => app.setLang(lang));
  }
  function nextTheme(from: HTMLElement) {
    theme = theme === "dark" ? "light" : "dark";
    swap(() => app.setTheme(theme), from);
  }

  const MOON = "M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z";
  const SUN =
    "M12 3v2M12 19v2M5 5l1.4 1.4M17.6 17.6 19 19M3 12h2M19 12h2M5 19l1.4-1.4M17.6 6.4 19 5M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z";
  const QUESTION = "M7.2 8.2a4.9 4.9 0 0 1 9.7 1c0 3.3-4.9 4-4.9 7M12 20.6v.01";
</script>

<script lang="ts">
  // One control of the whole site: the theme, the language or how the site teaches. It is a key on a blank plate of the
  // board, or an icon in the header while the board is hidden or too small for it (typing/Board.svelte).
  import type { MouseEventHandler } from "svelte/elements";
  import { T } from "../core/texts.svelte";
  import KeyButton from "./KeyButton.svelte";
  import { once } from "./once";
  import { tip } from "./tip";

  let { of, key = false, guide }: {
    of: (typeof SITE)[number];
    /** a key of the board, not an icon */
    key?: boolean;
    /** the guide is on the screen */
    guide: boolean;
  } = $props();

  const hint = $derived({ theme: T.nav.theme, lang: T.nav.language, guide: T.guide.open }[of]);
  const name = $derived(of === "lang" ? `${app.lang} ${hint}` : hint);
  const on = $derived(of === "guide" ? guide : undefined);
  const openGuide = once(() => app.toggle("guide"));
  const act: MouseEventHandler<HTMLButtonElement> = (e) => {
    if (of === "theme") nextTheme(e.currentTarget);
    else if (of === "lang") nextLang();
    else openGuide(e);
  };
</script>

{#snippet sign()}
  {#if of === "lang"}
    <!-- small letters stand low in their line: raised to the middle of the key, where the icons beside them are -->
    <span class="-translate-y-[0.06em] font-mono text-[15px] leading-none font-medium lowercase" aria-hidden="true">{app.lang}</span>
  {:else}
    <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"
      ><path d={of === "guide" ? QUESTION : app.theme === "dark" ? MOON : SUN} /></svg
    >
  {/if}
{/snippet}

{#if key}
  <KeyButton {on} {hint} aria-label={name} data-site={of} onclick={act}>{@render sign()}</KeyButton>
{:else}
  <button type="button" class="icon-button ctl {on ? 'text-ink' : ''}" aria-label={name} aria-pressed={on} data-site={of} use:tip={hint} onclick={act}>{@render sign()}</button>
{/if}
