<script lang="ts">
  // The header. Left: the site's name, which opens Basics. Middle: the modes, the open one drawn as a key. Right: the stats
  // of the open mode and, while they are open, what can be done with their data. They keep their slot where no mode is
  // open, so nothing moves from screen to screen. It shows the view App.svelte has on the screen, not what was asked for
  // last, so with a key hammered it changes with the page, twice a second at most.
  import { app, type Over, SCREENS, type Screen } from "../core/state.svelte";
  import { T } from "../core/texts.svelte";
  import Data from "./Data.svelte";
  import { HUE } from "./hue";
  import Name, { NAME } from "./Name.svelte";
  import { once } from "./once";
  import { tip } from "./tip";

  const BARS = "M5 20v-8M12 20V5M19 20v-5";
  let { screen, over }: {
    /** the screen on the page; null for the first visit's question, where no mode is chosen yet */
    screen: Screen | null;
    /** what is open over it */
    over: Over;
  } = $props();
  const mode = $derived(screen === "basics" ? null : screen);
  const stats = $derived(over === "stats");
  const statsTip = $derived(stats ? { text: T.stats.back, keys: "esc" } : { text: T.what.stats, keys: "~" });

  const KEY = "hue h-[30px] items-center rounded-lg px-3.5 text-[15px] font-medium whitespace-nowrap lowercase max-sm:h-9";
  const look = (on: boolean) => (on ? "chosen" : "keyed");
</script>

<!-- Two equal outer columns, so the modes stand in the middle; a window under 640 px gives them a row of their own. Its ends
     are at the board's: the last button reaches out by the room around its sign. The row is 58px high at the foot of the
     bar: what the bar has more (app.css, --bar) is free room above it -->
<header class="grid h-full w-full grid-cols-[1fr_auto_1fr] items-center gap-x-3 pt-[calc(var(--bar)-58px)] max-sm:grid-cols-[1fr_auto] max-sm:grid-rows-2 max-sm:pt-1.5">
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
    <Name class="h-[34px] min-[40em]:max-[43.95em]:h-[29px]" />
  </a>

  <nav aria-label={T.page.modes} class="flex items-center gap-2 max-sm:order-last max-sm:col-span-full">
    {#each SCREENS as id, i (id)}
      {@const on = screen === id}
      <button
        type="button"
        class="flex max-sm:flex-auto max-sm:justify-center max-[22.4rem]:px-2 {KEY} {look(on)}"
        style:--c={HUE[id]}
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
  <div class="relative flex items-center gap-2 justify-self-end {mode ? '' : 'invisible'}" data-mode-buttons>
    {#if stats}<Data />{/if}
    <button type="button" class="flex slim:hidden max-[25rem]:px-2 {KEY} {look(stats)}" style:--c={HUE.stats} aria-keyshortcuts="Backquote" aria-pressed={stats} use:tip={statsTip} onclick={once(() => app.toggle("stats"))}>{T.nav.stats}</button>
    <button type="button" class="hue icon-button hidden slim:grid {look(stats)}" style:--c={HUE.stats} aria-label={T.nav.stats} aria-keyshortcuts="Backquote" aria-pressed={stats} use:tip={statsTip} onclick={once(() => app.toggle("stats"))}>
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"
        ><path d={BARS} /></svg
      >
    </button>
  </div>
</header>
