<script lang="ts">
  // The header, from one end of the window to the other. Left: the site's name, which opens Basics, and the modes.
  // Right: the settings of a round, where the mode has them, and the stats of the open mode, while
  // they are open with what can be done with their data. It shows the view App.svelte has on the screen, not what was
  // asked for last, so with a key hammered it changes with the page, twice a second at most.
  import { cardUp } from "../core/route.svelte";
  import { app, type Over, SCREENS, type Screen } from "../core/state.svelte";
  import { T } from "../core/texts.svelte";
  import { MODES } from "../modes/modes";
  import { settled, VIEW_MS } from "../typing/boardState.svelte";
  import Data from "./Data.svelte";
  import Name, { NAME } from "./Name.svelte";
  import { once } from "./once";
  import { type Tip, tip } from "./tip";

  const BARS = "M5 20v-8M12 20V5M19 20v-5";
  const TUNE = "M3 7h9M20 7h1M3 17h1M12 17h9M12 7a4 4 0 1 0 8 0 4 4 0 1 0-8 0M4 17a4 4 0 1 0 8 0 4 4 0 1 0-8 0";
  let { screen, over }: {
    /** the screen on the page; null for the first visit's question, where no mode is chosen yet */
    screen: Screen | null;
    /** what is open over it */
    over: Over;
  } = $props();
  const mode = $derived(screen === "basics" ? null : screen);
  const stats = $derived(over === "stats");
  const statsTip = $derived(stats ? { text: T.stats.back, keys: "esc" } : { text: T.what.stats, keys: "~" });
  const setting = settled(() => app.setting, VIEW_MS);

  const KEY = "tab flex max-sm:h-9";
</script>

<!-- a window under 640 px gives the modes a row of their own. From there to 680 px the gaps are smaller: the Russian names
     of the modes and the three icons shown with the stats open need the room -->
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
      {@const on = screen === id}
      <button
        type="button"
        class="{KEY} max-sm:flex-auto max-[22.4rem]:px-2 {on ? 'on' : ''}"
        aria-current={on ? "page" : undefined}
        aria-keyshortcuts="Alt+{i + 1}"
        aria-label={T.nav[id]}
        use:tip={{ text: T.what[id], keys: `alt ${i + 1}` }}
        onclick={() => app.choose(id)}
      >
        <span aria-hidden="true">{T.nav[id]}</span>
      </button>
    {/each}
  </nav>

  <!-- the data's button comes on the inner side, so the one that was pressed stays under the pointer -->
  <div class="relative -mr-3.5 ml-auto flex gap-1 max-sm:-mr-2 max-[42.5rem]:gap-0 slim:-mr-2 {mode ? '' : 'invisible'}" data-mode-buttons>
    {#if stats}<Data />{/if}
    {#if mode && MODES[mode].settings}<span class="contents" data-settings>{@render key(T.nav.settings, TUNE, setting(), T.settings.open, () => app.toggleSettings(), cardUp() && !app.setting)}</span>{/if}
    {@render key(T.nav.stats, BARS, stats, statsTip, () => app.toggleStats(), false, "Backquote")}
  </div>
</header>

<!-- its sign and its word, or in a window with no room for the word its sign -->
{#snippet key(name: string, sign: string, on: boolean, hint: Tip, press: () => void, off = false, shortcut?: string)}
  <button type="button" class="{KEY} gap-2.5 slim:w-9 slim:px-0 max-[25rem]:px-2 {on ? 'on' : ''}" aria-label={name} aria-keyshortcuts={shortcut} aria-pressed={on} disabled={off} use:tip={hint} onclick={once(press)}>
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d={sign} /></svg>
    <span class="slim:hidden" aria-hidden="true">{name}</span>
  </button>
{/snippet}
