<script lang="ts">
  // The header, from one end of the window to the other. The name opens Basics. The modes and Progress sit in the centre. Right: the theme. It
  // shows the screen that is on the page, not what was asked for last, so with a key hammered it changes with the page,
  // twice a second at most.
  import { app, SCREENS, type Screen } from "../core/state.svelte";
  import { T } from "../core/texts";
  import Name, { NAME } from "./Name.svelte";
  import { nextTheme } from "./swap";
  import { tip } from "./tip";

  const ICONS = {
    basics: "M3 8a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3z M7 10h.2M12 10h.2M17 10h.2M9 14.5h6",
    learn: "M12 6.5Q8 3.5 2.5 5v13Q8 16.5 12 20q4-3.5 9.5-2V5Q16 3.5 12 6.5V20",
    progress: "M4 20V13M10 20V8M16 20v-9M22 20V4",
    practice: "M17 2.5l4 4-4 4M3 11.5v-1a4 4 0 0 1 4-4h14M7 21.5l-4-4 4-4M21 12.5v1a4 4 0 0 1-4 4H3",
  };
  const MOON = "M20.8 14.1A9 9 0 0 1 9.9 3.2a9 9 0 1 0 10.9 10.9ZM17 3v5m-2.5-2.5h5";
  const SUN = "M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5 19 19M5 19l1.5-1.5M17.5 6.5 19 5M12 7.5a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9Z";

  let { screen }: { /** null for the first visit's question, where no mode is chosen yet */ screen: Screen | null } = $props();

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
        {@attach tip(() => T.what[id])}
        onclick={() => app.choose(id)}
      >
        <svg class="mode-icon" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d={ICONS[id]} /></svg>
        <span aria-hidden="true">{T.nav[id]}</span>
      </button>
    {/each}
  </nav>

  <div class="-mr-3 ml-auto flex max-md:-mr-2">
    <button type="button" class="{KEY} px-3 max-md:px-2" aria-label={theme} {@attach tip(() => theme)} onclick={nextTheme}>
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d={app.theme === "dark" ? SUN : MOON} /></svg>
    </button>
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
