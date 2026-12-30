<script lang="ts">
  // The header, from one end of the window to the other. Left: the site's name, which opens Basics, and the modes. Right:
  // what is about the site and not about typing, in one row and one size: the language, the theme and the source code. It
  // shows the screen that is on the page, not what was asked for last, so with a key hammered it changes with the page,
  // twice a second at most.
  import { app, SCREENS, type Screen } from "../core/state.svelte";
  import { LANGS, T } from "../core/texts.svelte";
  import Name, { NAME } from "./Name.svelte";
  import { nextTheme } from "./swap";
  import { tip } from "./tip";

  const MOON = "M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z";
  const SUN =
    "M12 3v2M12 19v2M5 5l1.4 1.4M17.6 17.6 19 19M3 12h2M19 12h2M5 19l1.4-1.4M17.6 6.4 19 5M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z";
  const GITHUB =
    "M12 2a10 10 0 0 0-3.2 19.5c.5.1.7-.2.7-.5v-1.7c-2.8.6-3.4-1.3-3.4-1.3-.5-1.2-1.1-1.5-1.1-1.5-.9-.6.1-.6.1-.6 1 .1 1.5 1 1.5 1 .9 1.5 2.3 1.1 2.9.8.1-.6.3-1.1.6-1.3-2.2-.3-4.6-1.1-4.6-5 0-1.1.4-2 1-2.7-.1-.3-.4-1.3.1-2.7 0 0 .8-.3 2.7 1a9.4 9.4 0 0 1 5 0c1.9-1.3 2.7-1 2.7-1 .5 1.4.2 2.4.1 2.7.6.7 1 1.6 1 2.7 0 3.9-2.4 4.7-4.6 5 .4.3.7.9.7 1.9v2.8c0 .3.2.6.7.5A10 10 0 0 0 12 2z";
  const NAMES = { en: "English", pl: "Polski", ru: "Русский" };

  let { screen }: { /** null for the first visit's question, where no mode is chosen yet */ screen: Screen | null } = $props();

  const next = $derived(LANGS[(LANGS.indexOf(app.lang) + 1) % LANGS.length] ?? "en");
  const theme = $derived(app.theme === "dark" ? T.nav.toLight : T.nav.toDark);

  const KEY = "tab flex max-sm:h-9";
</script>

<!-- a window under 640 px gives the modes a row of their own. From there to 680 px the gaps are smaller: the Russian names
     of the modes need the room -->
<header class="flex h-full w-full items-center gap-x-9 max-lg:gap-x-6 max-[42.5rem]:gap-x-2 max-sm:grid max-sm:grid-cols-[1fr_auto] max-sm:grid-rows-2 max-sm:gap-x-3 max-sm:pt-1.5">
  <!-- the site's own address, not the host's root: on GitHub Pages the site lives under /typetrain/. A click opens Basics
       without a reload -->
  <a
    href={import.meta.env.BASE_URL}
    class="justify-self-start rounded-md outline-offset-4"
    aria-label={NAME}
    onclick={(e) => {
      e.preventDefault();
      app.go("basics");
    }}
  >
    <Name class="h-[28px]" />
  </a>

  <nav aria-label={T.page.modes} class="flex max-sm:order-last max-sm:col-span-full">
    {#each SCREENS as id, i (id)}
      {const on = $derived(screen === id)}
      <button
        type="button"
        class="{KEY} max-sm:flex-auto max-[22.4rem]:px-2 {on ? 'on' : ''}"
        aria-current={on ? "page" : undefined}
        aria-keyshortcuts="Alt+{i + 1}"
        aria-label={T.nav[id]}
        {@attach tip(() => ({ text: T.what[id], keys: `alt ${i + 1}` }))}
        onclick={() => app.choose(id)}
      >
        <span aria-hidden="true">{T.nav[id]}</span>
      </button>
    {/each}
  </nav>

  <div class="-mr-3 ml-auto flex max-[42.5rem]:-mr-2">
    <!-- one key for the language: a click goes on to the next one -->
    <button type="button" class="{KEY} px-3 max-[42.5rem]:px-2 font-mono text-[16px] font-medium" aria-label="{T.nav.language}: {app.lang}, {NAMES[app.lang]}" {@attach tip(() => NAMES[next])} onclick={() => app.setLang(next)}>{app.lang}</button>
    <button type="button" class="{KEY} px-3 max-[42.5rem]:px-2" aria-label={theme} {@attach tip(() => theme)} onclick={nextTheme}>
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d={app.theme === "dark" ? SUN : MOON} /></svg>
    </button>
    <a href="https://github.com/nadludyna/typetrain" target="_blank" rel="noreferrer" class="{KEY} px-3 max-[42.5rem]:px-2" aria-label={T.page.github} {@attach tip(() => T.page.github)}>
      <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d={GITHUB} /></svg>
    </a>
  </div>
</header>
