<script lang="ts">
  // The header. Left: the logo, which opens Basics. Middle: the modes, the open one drawn as a key. Right: the buttons
  // of the open mode (its stats, its keyboard, starting over), then those of the whole site (language, theme, how it
  // teaches). Every button has a slot of its own, kept empty where the button does not apply, so none of them moves
  // from screen to screen. It shows the view App.svelte has on the screen, not what was asked for last, so with a key
  // hammered it changes with the page, twice a second at most.
  import { app, SCREENS, type Screen } from "../core/state.svelte";
  import { T } from "../core/texts.svelte";
  import { settled, VIEW_MS } from "../typing/board.svelte";
  import Logo, { NAME } from "./Logo.svelte";
  import PageControls from "./PageControls.svelte";
  import Reset from "./Reset.svelte";
  import { tip } from "./tip";

  const BARS = "M5 20v-8M12 20V5M19 20v-5";
  // a keyboard: its case, two rows of keys and the space bar
  const KEYBOARD = "M3 6.5h18v11H3zM7 10h.01M11 10h.01M15 10h.01M19 10h.01M8 14h8";
  let { screen, over }: {
    /** the screen under the header; null for the first visit's question, where no mode is chosen yet */
    screen: Screen | null;
    /** what is open over it */
    over: "" | "guide" | "stats";
  } = $props();
  const mode = $derived(screen === "welcome" ? null : screen);
  const keyboard = settled(() => ({ ...app.keyboard }), VIEW_MS);
  const shown = $derived(!!mode && !!keyboard()?.[mode]);
  // the stats, the guide and a result need the board, so it cannot be hidden there
  const needed = $derived(over !== "" || app.resultOpen);

  function toggleStats() {
    app.guideOpen = false;
    app.statsOpen = !app.statsOpen;
  }
</script>

<!-- Two equal outer columns, so the modes stand in the middle of the page. Under 1024 px there is no room for that: the
     modes stand in the middle of what is left and the stats are an icon; under 820 px the logo is a key; under 640 px
     the modes have a row of their own -->
<header class="mx-auto grid w-full max-w-[1284px] grid-cols-[1fr_auto_1fr] items-center gap-x-6 px-8 pt-7 pb-3 max-lg:grid-cols-[auto_1fr_auto] max-lg:gap-x-4 max-[43.7rem]:gap-x-3 max-sm:grid-cols-[auto_1fr] max-sm:gap-x-2 max-sm:gap-y-2 max-sm:px-4 max-sm:pt-3 snug:pt-2.5 snug:pb-2.5 tiny:pt-1 tiny:pb-1.5">
  <!-- the site's own address, not the host's root: on GitHub Pages the site lives under /typeTrain/. A click opens Basics
       without a reload -->
  <a
    href={import.meta.env.BASE_URL}
    class="flex items-center gap-3 justify-self-start"
    aria-label={NAME}
    onclick={(e) => {
      e.preventDefault();
      app.go("welcome");
    }}
  >
    <Logo />
  </a>

  <nav aria-label={T.footer.modes} class="flex items-center gap-1 justify-self-center max-sm:order-last max-sm:col-span-full max-sm:justify-self-stretch">
    {#each SCREENS as id, i (id)}
      {@const on = screen === id}
      <button
        type="button"
        class="flex h-9 items-center rounded-[11px] px-4 font-ui text-[16px] font-medium whitespace-nowrap lowercase max-lg:px-3 max-[43.7rem]:px-2.5 max-[22.4rem]:px-2 max-sm:flex-auto max-sm:justify-center {on
          ? 'chosen'
          : 'ctl text-faint'}"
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

  <!-- the negative margin keeps the header as slim as its line -->
  <div class="-my-1.5 flex items-center justify-self-end">
    <div class="flex items-center {mode ? '' : 'invisible'}" data-mode-buttons>
      <button
        type="button"
        class="ctl flex h-10 items-center gap-2 rounded-[10px] px-2.5 font-ui text-[14px] font-medium whitespace-nowrap lowercase max-lg:hidden {over === 'stats' ? 'text-ink' : 'text-faint'}"
        aria-keyshortcuts="Backquote"
        aria-pressed={over === "stats"}
        onclick={toggleStats}><kbd class="kbd" aria-hidden="true">~</kbd>{T.nav.stats}</button
      >
      <button type="button" class="icon-button lg:hidden {over === 'stats' ? 'text-ink' : ''}" aria-label={T.nav.stats} aria-pressed={over === "stats"} use:tip={{ text: T.nav.stats, keys: "~" }} onclick={toggleStats}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"
          ><path d={BARS} /></svg
        >
      </button>
      <button
        type="button"
        class="icon-button disabled:opacity-40"
        disabled={needed}
        aria-label={T.footer.keyboard}
        aria-pressed={shown}
        aria-keyshortcuts="Alt+K"
        use:tip={{ text: shown ? T.keyboard.hide : T.keyboard.show, keys: "alt k" }}
        onclick={() => mode && app.toggleKeyboard(mode)}
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"
          ><path d={KEYBOARD} />{#if !shown}<path d="M4 4l16 16" />{/if}</svg
        >
      </button>
    </div>
    <Reset />
    <PageControls guide={over === "guide"} />
  </div>
</header>
