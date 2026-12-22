<script lang="ts">
  // The header, on the strip under the keys. Left: the logo, which opens Basics, and the controls of the whole site when
  // they have no keys to stand on. Middle: the modes, the open one drawn as a key. Right: the buttons of the open mode,
  // its stats and its keyboard; the stats need the keyboard, and what can be done with their data has its button's place.
  // The two keep their slots where no mode is open, so nothing moves from screen to screen. It shows the view App.svelte
  // has on the screen, not what was asked for last, so with a key hammered it changes with the page, twice a second at
  // most.
  import { app, SCREENS, type Screen } from "../core/state.svelte";
  import { T } from "../core/texts.svelte";
  import { settled, VIEW_MS } from "../typing/boardState.svelte";
  import Data from "./Data.svelte";
  import KeyMark from "./KeyMark.svelte";
  import Logo, { NAME } from "./Logo.svelte";
  import SiteControl, { SITE } from "./SiteControl.svelte";
  import { tip } from "./tip";

  const BARS = "M5 20v-8M12 20V5M19 20v-5";
  // a keyboard: its case, two rows of keys and the space bar
  const KEYBOARD = "M3 6.5h18v11H3zM7 10h.01M11 10h.01M15 10h.01M19 10h.01M8 14h8";
  let { screen, over, site }: {
    /** the screen on the page; null for the first visit's question, where no mode is chosen yet */
    screen: Screen | null;
    /** what is open over it */
    over: "" | "guide" | "stats";
    /** the theme, the language and the guide stand here, not on the board's keys */
    site: boolean;
  } = $props();
  const mode = $derived(screen === "welcome" ? null : screen);
  const keyboard = settled(() => ({ ...app.keyboard }), VIEW_MS);
  const shown = $derived(!!mode && !!keyboard()?.[mode]);
  const stats = $derived(over === "stats");
  const statsTip = $derived(stats ? { text: T.stats.back, keys: "esc" } : { keys: "~" });

  const KEY = "h-[30px] items-center rounded-[9px] px-3.5 font-ui text-[15px] font-medium whitespace-nowrap lowercase max-sm:h-9";
  const look = (on: boolean) => (on ? "chosen" : "ctl text-sub");
</script>

<!-- Two equal outer columns, so the modes stand in the middle. A strip under 834 px has room for the logo's key and the
     stats' icon only, with the site's controls beside them; a window under 640 px gives the modes a row of their own -->
<header class="calm grid h-full w-full grid-cols-[1fr_auto_1fr] items-center gap-x-3 px-2.5 pb-2.5 max-sm:grid-cols-[1fr_auto] max-sm:grid-rows-2 {app.calm ? 'away' : ''}">
  <div class="flex items-center gap-1 justify-self-start">
    <!-- the site's own address, not the host's root: on GitHub Pages the site lives under /typetrain/. A click opens
         Basics without a reload -->
    <a
      href={import.meta.env.BASE_URL}
      class="mx-2 rounded-md"
      aria-label={NAME}
      onclick={(e) => {
        e.preventDefault();
        app.go("welcome");
      }}
    >
      <Logo class="text-[22px] @max-[834px]:hidden" />
      <KeyMark class="hidden size-7 @max-[834px]:block" />
    </a>
    {#if site}{#each SITE as of (of)}<SiteControl {of} guide={over === "guide"} />{/each}{/if}
  </div>

  <nav aria-label={T.page.modes} class="flex items-center gap-1 max-sm:order-last max-sm:col-span-full">
    {#each SCREENS as id, i (id)}
      {@const on = screen === id}
      <button
        type="button"
        class="flex max-sm:flex-auto max-sm:justify-center max-[22.4rem]:px-2 {KEY} {look(on)}"
        aria-current={on ? "page" : undefined}
        aria-keyshortcuts="Alt+{i + 1}"
        aria-label={T.nav[id]}
        use:tip={{ text: id === "welcome" ? T.what.basics : T.what[id], keys: `alt ${i + 1}` }}
        onclick={() => app.choose(id)}
      >
        <span aria-hidden="true">{T.nav[id]}</span>
      </button>
    {/each}
  </nav>

  <div class="flex items-center gap-1 justify-self-end {mode ? '' : 'invisible'}" data-mode-buttons>
    <button type="button" class="flex @max-[834px]:hidden {KEY} {look(stats)}" aria-keyshortcuts="Backquote" aria-pressed={stats} use:tip={statsTip} onclick={() => app.toggleStats()}>{T.nav.stats}</button>
    <button type="button" class="icon-button hidden @max-[834px]:grid {stats ? 'text-ink' : ''}" aria-label={T.nav.stats} aria-keyshortcuts="Backquote" aria-pressed={stats} use:tip={{ text: T.nav.stats, ...statsTip }} onclick={() => app.toggleStats()}>
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"
        ><path d={BARS} /></svg
      >
    </button>
    {#if stats}<Data />
    {:else}
      <!-- the guide needs the keyboard, so nothing there hides it -->
      <button
        type="button"
        class="icon-button {over === 'guide' ? 'invisible' : ''}"
        aria-label={T.page.keyboard}
        aria-pressed={shown}
        aria-keyshortcuts="Alt+K"
        use:tip={{ text: shown ? T.keyboard.hide : T.keyboard.show, keys: "alt k" }}
        onclick={() => mode && app.toggleKeyboard(mode)}
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"
          ><path d={KEYBOARD} />{#if !shown}<path d="M4 4l16 16" />{/if}</svg
        >
      </button>
    {/if}
  </div>
</header>
