<script lang="ts">
  // The buttons of the whole site, at the right end of the header: the language, the theme and how the site teaches.
  import { app } from "../core/state.svelte";
  import { LANGS, T } from "../core/texts.svelte";
  import { swap } from "./swap";
  import { tip } from "./tip";

  const MOON = "M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z";
  const SUN =
    "M12 3v2M12 19v2M5 5l1.4 1.4M17.6 17.6 19 19M3 12h2M19 12h2M5 19l1.4-1.4M17.6 6.4 19 5M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z";

  let { guide }: { /** the guide is on the screen */ guide: boolean } = $props();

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
</script>

<button
  type="button"
  class="icon-button font-mono text-[14px] font-medium lowercase"
  aria-label="{app.lang} {T.nav.language}"
  use:tip={T.nav.language}
  onclick={nextLang}
>
  {app.lang}
</button>
<button type="button" class="icon-button" aria-label={T.nav.theme} use:tip={T.nav.theme} onclick={(e) => nextTheme(e.currentTarget)}>
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"
    ><path d={app.theme === "dark" ? MOON : SUN} /></svg
  >
</button>
<button
  type="button"
  class="icon-button {guide ? 'text-ink' : ''}"
  aria-label={T.guide.open}
  aria-pressed={guide}
  use:tip={T.guide.open}
  onclick={() => {
    app.statsOpen = false;
    app.guideOpen = !app.guideOpen;
  }}
  ><span class="grid size-5 place-items-center rounded-full border-[1.5px] border-current font-mono text-[12px] leading-none font-semibold" aria-hidden="true">?</span></button
>
