<script lang="ts">
  // The header, from one end of the window to the other. The name opens Basics. Modes sit in the centre. Right:
  // what is about the site and not about typing, in one row and one size: the language, the theme and the source code. It
  // shows the screen that is on the page, not what was asked for last, so with a key hammered it changes with the page,
  // twice a second at most.
  import { app, SCREENS, type Screen } from "../core/state.svelte";
  import { LANGS, T } from "../core/texts.svelte";
  import Name, { NAME } from "./Name.svelte";
  import { nextTheme } from "./swap";
  import { tip } from "./tip";

  const ICONS = {
    basics: "M3 8a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3z M7 10h.2M12 10h.2M17 10h.2M9 14.5h6",
    learn: "M12 6.5Q8 3.5 2.5 5v13Q8 16.5 12 20q4-3.5 9.5-2V5Q16 3.5 12 6.5V20",
    practice: "M4 18a9.5 9.5 0 1 1 16 0M12 15l4.5-5M6 13h.5M9 8l.25.4M18 13h-.5 M12 14a1 1 0 1 0 0 2 1 1 0 1 0 0-2",
  };
  const MOON = "M20.8 14.1A9 9 0 0 1 9.9 3.2a9 9 0 1 0 10.9 10.9ZM17 3v5m-2.5-2.5h5";
  const SUN = "M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5 19 19M5 19l1.5-1.5M17.5 6.5 19 5M12 7.5a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9Z";
  const GITHUB =
    "M12 2a10 10 0 0 0-3.2 19.5c.5.1.7-.2.7-.5v-1.7c-2.8.6-3.4-1.3-3.4-1.3-.5-1.2-1.1-1.5-1.1-1.5-.9-.6.1-.6.1-.6 1 .1 1.5 1 1.5 1 .9 1.5 2.3 1.1 2.9.8.1-.6.3-1.1.6-1.3-2.2-.3-4.6-1.1-4.6-5 0-1.1.4-2 1-2.7-.1-.3-.4-1.3.1-2.7 0 0 .8-.3 2.7 1a9.4 9.4 0 0 1 5 0c1.9-1.3 2.7-1 2.7-1 .5 1.4.2 2.4.1 2.7.6.7 1 1.6 1 2.7 0 3.9-2.4 4.7-4.6 5 .4.3.7.9.7 1.9v2.8c0 .3.2.6.7.5A10 10 0 0 0 12 2z";
  const NAMES = { en: "English", pl: "Polski", ru: "Русский" };

  let { screen }: { /** null for the first visit's question, where no mode is chosen yet */ screen: Screen | null } = $props();

  const next = $derived(LANGS[(LANGS.indexOf(app.lang) + 1) % LANGS.length] ?? "en");
  const theme = $derived(app.theme === "dark" ? T.nav.toLight : T.nav.toDark);

  const KEY = "tab flex max-sm:h-9";
</script>

<header class="grid h-full w-full grid-cols-[1fr_auto_1fr] items-center gap-x-2 max-sm:grid-cols-[1fr_auto] max-sm:grid-rows-2 max-sm:pt-1.5">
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
        class="{KEY} max-sm:flex-auto portrait:max-[22.4rem]:px-2 {on ? 'on' : ''}"
        aria-current={on ? "page" : undefined}
        aria-keyshortcuts="Alt+{i + 1}"
        aria-label={T.nav[id]}
        {@attach tip(() => ({ text: T.what[id], keys: `alt ${i + 1}` }))}
        onclick={() => app.choose(id)}
      >
        <svg class="mode-icon" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d={ICONS[id]} /></svg>
        <span aria-hidden="true">{T.nav[id]}</span>
      </button>
    {/each}
  </nav>

  <div class="-mr-3 ml-auto flex max-md:-mr-2">
    <!-- one key for the language: a click goes on to the next one -->
    <button type="button" class="{KEY} px-3 max-md:px-2 font-mono text-[16px] font-medium" aria-label="{T.nav.language}: {app.lang}, {NAMES[app.lang]}" {@attach tip(() => NAMES[next])} onclick={() => app.setLang(next)}>
      <svg class="mr-1.5 max-lg:hidden" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
        <circle cx="12" cy="12" r="9.5" /><ellipse cx="12" cy="12" rx="4" ry="9.5" /><path d="M3 12h18" />
      </svg>{app.lang}</button>
    <button type="button" class="{KEY} px-3 max-md:px-2" aria-label={theme} {@attach tip(() => theme)} onclick={nextTheme}>
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d={app.theme === "dark" ? SUN : MOON} /></svg>
    </button>
    <a href="https://github.com/nadludyna/typetrain" target="_blank" rel="noreferrer" class="{KEY} px-3 max-md:px-2" aria-label={T.page.github} {@attach tip(() => T.page.github)}>
      <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d={GITHUB} /></svg>
    </a>
  </div>
</header>

<style>
  .mode-icon {
    margin-right: 8px;
  }
  nav .on .mode-icon {
    color: var(--good-round);
  }
  @media (max-width: 51.99em) {
    .mode-icon { display: none; }
  }
  @media (min-width: 40em) and (max-width: 47.99em) {
    nav button { padding-inline: 8px; }
  }
  @media (forced-colors: active) {
    nav .on .mode-icon { color: inherit; }
  }
</style>
