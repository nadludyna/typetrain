<script lang="ts">
  // The header, from one end of the window to the other. The name closes Progress. In the centre is the path: its stages in
  // their order, those behind with a tick, the one the typist is at, and what is ahead. It says where the typist is and is
  // not pressed: each stage leads to the next by itself. A message takes its place for a while. On the right are Progress,
  // or the way back from it, and the theme. All of it shows the screen that is on the page, not what was asked for last,
  // so with a button hammered it changes with the page, twice a second at most.
  import { app, PATH, type Screen } from "../core/state.svelte";
  import { T } from "../core/texts";
  import { toasts } from "./messages.svelte";
  import Name, { NAME } from "./Name.svelte";
  import { nextTheme } from "./swap";
  import { tip } from "./tip";
  import Toasts from "./Toasts.svelte";

  const CHART = "M4 20V13M10 20V8M16 20v-9M22 20V4";
  const BACK = "M20 12H4.5M11 5.5L4.5 12l6.5 6.5";
  const MOON = "M20.8 14.1A9 9 0 0 1 9.9 3.2a9 9 0 1 0 10.9 10.9ZM17 3v5m-2.5-2.5h5";
  const SUN = "M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5 19 19M5 19l1.5-1.5M17.5 6.5 19 5M12 7.5a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9Z";

  let { screen }: { /** null for the first visit's question and the intro of the path, which the typist is not on yet */ screen: Screen | null } = $props();

  const theme = $derived(app.theme === "dark" ? T.nav.toLight : T.nav.toDark);

  const at = $derived(PATH.indexOf(app.stage));
  const beside = $derived(screen === "progress");
  const KEY = "tab flex max-sm:h-9";
</script>

<header class="grid h-full w-full grid-cols-[1fr_auto_1fr] items-center gap-x-4 max-sm:grid-cols-[1fr_auto] max-sm:grid-rows-2 max-sm:gap-x-2 max-sm:pt-1.5">
  <!-- the site's own address, not the host's root: on GitHub Pages the site lives under /typetrain/. A click closes Progress
       without a reload -->
  <a
    href={import.meta.env.BASE_URL}
    class="justify-self-start rounded-md outline-offset-4"
    aria-label={NAME}
    onclick={(e) => {
      e.preventDefault();
      app.go(app.stage);
    }}
  >
    <Name class="h-[28px]" foil />
  </a>

  <div class="centre max-sm:order-last max-sm:col-span-full">
    {#if screen}
      <ol aria-label={T.page.modes} class={["path", { under: toasts.length }]}>
        {#each PATH as id, i (id)}
          <li class={{ done: i < at, here: i === at }} aria-current={i === at ? "step" : undefined}>
            <span class="dot" aria-hidden="true">{#if i < at}<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"><path d="M6 12.5l4 4 8-9" /></svg>{/if}</span>{T.nav[id]}
          </li>
        {/each}
      </ol>
    {/if}
    <Toasts />
  </div>

  <div class="-mr-3 ml-auto flex max-md:-mr-2">
    {#if screen}
      <button type="button" class="{KEY} px-3 max-md:px-2" aria-label={beside ? T.nav.back : T.nav.progress} {@attach tip(() => (beside ? T.nav.back : T.nav.progress))} onclick={() => app.go(beside ? app.stage : "progress")}>
        <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d={beside ? BACK : CHART} /></svg>
        <span class="word" aria-hidden="true">{beside ? T.nav.back : T.nav.progress}</span>
      </button>
    {/if}
    <button type="button" class="{KEY} px-3 max-md:px-2" aria-label={theme} {@attach tip(() => theme)} onclick={nextTheme}>
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d={app.theme === "dark" ? SUN : MOON} /></svg>
    </button>
  </div>
</header>

<style>
  .centre {
    display: grid;
    min-width: 0;
    place-items: center;
  }
  .centre > :global(*) {
    grid-area: 1 / 1;
  }
  .path {
    display: flex;
    gap: 50px;
    color: var(--off);
    font-size: var(--say);
    font-weight: 600;
    white-space: nowrap;
    transition: opacity 120ms var(--ease);
  }
  .under {
    opacity: 0;
  }
  li {
    position: relative;
    display: flex;
    align-items: center;
    gap: 10px;
  }
  /* the way from one stage to the next */
  li + li::before {
    content: "";
    position: absolute;
    right: calc(100% + 12px);
    width: 26px;
    height: 2px;
    border-radius: 1px;
    background: var(--ghost);
  }
  li:is(.done, .here) + li:is(.done, .here)::before {
    background: var(--faint);
  }
  .done {
    color: var(--sub);
  }
  .here {
    color: var(--ink);
  }
  .dot {
    display: grid;
    width: 18px;
    height: 18px;
    place-items: center;
    border: 2px solid var(--ghost);
    border-radius: 50%;
  }
  .done .dot {
    border: 0;
    background: var(--faint);
    color: var(--paper);
  }
  .here .dot {
    border: 5.5px solid var(--good-round);
  }
  .word {
    margin-left: 8px;
  }
  @media (max-width: 59.94em) {
    .word {
      display: none;
    }
  }
  @media (max-width: 51.99em) {
    .path {
      gap: 30px;
      font-size: 19px;
    }
    li {
      gap: 7px;
    }
    li + li::before {
      right: calc(100% + 8px);
      width: 14px;
    }
  }
  @media (max-width: 47.94em) and (orientation: portrait) {
    .path {
      font-size: var(--note);
    }
    .dot {
      width: 16px;
      height: 16px;
    }
  }
  @media (forced-colors: active) {
    .here {
      color: Highlight;
    }
    li + li::before {
      background: CanvasText;
    }
  }
</style>
