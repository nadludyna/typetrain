<script lang="ts">
  // The footer, from one end of the window to the other and quiet. Left: the source and, in red, the reset. Right: what
  // the page looks like: in Practice the key to press lit or not, the keyboard on it or not, the language, the theme.
  import { cardUp } from "../core/route.svelte";
  import { app, type Over, type Screen } from "../core/state.svelte";
  import { LANGS, T } from "../core/texts.svelte";
  import { keysHidden } from "../typing/boardState.svelte";
  import { once } from "./once";
  import Reset from "./Reset.svelte";
  import { nextTheme } from "./swap";
  import { tip } from "./tip";

  const GITHUB =
    "M12 2a10 10 0 0 0-3.2 19.5c.5.1.7-.2.7-.5v-1.7c-2.8.6-3.4-1.3-3.4-1.3-.5-1.2-1.1-1.5-1.1-1.5-.9-.6.1-.6.1-.6 1 .1 1.5 1 1.5 1 .9 1.5 2.3 1.1 2.9.8.1-.6.3-1.1.6-1.3-2.2-.3-4.6-1.1-4.6-5 0-1.1.4-2 1-2.7-.1-.3-.4-1.3.1-2.7 0 0 .8-.3 2.7 1a9.4 9.4 0 0 1 5 0c1.9-1.3 2.7-1 2.7-1 .5 1.4.2 2.4.1 2.7.6.7 1 1.6 1 2.7 0 3.9-2.4 4.7-4.6 5 .4.3.7.9.7 1.9v2.8c0 .3.2.6.7.5A10 10 0 0 0 12 2z";
  const MOON = "M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z";
  const SUN =
    "M12 3v2M12 19v2M5 5l1.4 1.4M17.6 17.6 19 19M3 12h2M19 12h2M5 19l1.4-1.4M17.6 6.4 19 5M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z";
  const BULB = "M9 18h6M10 21.5h4M12 2.5a6.5 6.5 0 0 0-4 11.6c.7.6 1 1.2 1 2V18h6v-1.9c0-.8.3-1.4 1-2a6.5 6.5 0 0 0-4-11.6z";
  const OFF = "M3.5 3.5l17 17";
  const NAMES = { en: "English", pl: "Polski", ru: "Русский" };
  const KEY = "tab quiet flex gap-2";

  let { screen, over }: {
    /** the screen on the page; null for the first visit's question */
    screen: Screen | null;
    /** what is open over it */
    over: Over;
  } = $props();

  // Basics is about the keyboard, and so is what opens over a round: there it is always on the page
  const mode = $derived(screen === "basics" || over || app.setting || cardUp() ? null : screen);
  const shown = $derived(!keysHidden());
  const turn = $derived(shown ? T.keyboard.hide : T.keyboard.show);
  const light = $derived(app.light ? T.keyboard.dark : T.keyboard.light);
  const next = $derived(LANGS[(LANGS.indexOf(app.lang) + 1) % LANGS.length] ?? "en");
  const theme = $derived(app.theme === "dark" ? T.nav.toLight : T.nav.toDark);
</script>

<footer class="flex h-full w-full items-center justify-between">
  <div class="-ml-3.5 flex items-center max-sm:-ml-2">
    <a href="https://github.com/nadludyna/typetrain" target="_blank" rel="noreferrer" aria-label={T.page.github} class={KEY} use:tip={T.page.github}>
      <svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d={GITHUB} /></svg><span class="max-[24rem]:hidden" aria-hidden="true">github</span>
    </a>
    <Reset />
  </div>
  <div class="-mr-3.5 flex items-center max-sm:-mr-2">
    <!-- Learn always lights the key to press; hidden, the keyboard has none -->
    <button type="button" class="{KEY} {mode === 'practice' && shown ? '' : 'invisible'}" aria-label={light} use:tip={light} onclick={once(() => app.toggleLight())}>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d={BULB} />{#if !app.light}<path d={OFF} />{/if}</svg>
    </button>
    <!-- a keyboard, and the way it goes: out of sight, or back -->
    <button type="button" class="{KEY} {mode ? '' : 'invisible'}" aria-label={turn} aria-keyshortcuts="Alt+K" use:tip={{ text: turn, keys: "alt k" }} onclick={once(() => mode && app.toggleKeyboard(mode))}>
      <svg width="24" height="16" viewBox="0 0 24 16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"
        ><rect x="1" y="1.2" width="22" height="13.6" rx="3" /><path d="M5.5 5.6h.01M9.8 5.6h.01M14.2 5.6h.01M18.5 5.6h.01M8 10.6h8" stroke-width="2" /></svg
      ><svg class={shown ? "" : "-scale-y-100"} width="12" height="7" viewBox="0 0 12 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1.5 1.2 6 5.6 10.5 1.2" /></svg>
    </button>
    <!-- one key for the language: a click goes on to the next one -->
    <button type="button" class="{KEY} font-mono" aria-label="{T.nav.language}: {app.lang}, {NAMES[app.lang]}" use:tip={NAMES[next]} onclick={() => app.setLang(next)}>{app.lang}</button>
    <button type="button" class={KEY} aria-label={theme} use:tip={theme} onclick={nextTheme}>
      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d={app.theme === "dark" ? SUN : MOON} /></svg>
    </button>
  </div>
</footer>
