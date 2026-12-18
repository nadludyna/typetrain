<script lang="ts">
  // The header: the logo on the left; on the right the modes, each a quiet word, the open one lit, with a thin
  // accent line under it. The page's own buttons (language, theme)
  // stand in the footer's corner; on a phone, which has no ~ key and no room in its footer, they and the stats
  // stand here.
  import { app, SCREENS } from "../core/state.svelte";
  import { T } from "../core/texts.svelte";
  import Logo, { NAME } from "./Logo.svelte";
  import PageControls from "./PageControls.svelte";
  import { tip } from "./tip";

  const BARS = "M5 20v-8M12 20V5M19 20v-5";
  const icon = "grid size-10 place-items-center rounded-[10px] text-faint hover:text-ink";

  // the open mode's line is one line that slides under the word it marks, out of the words' boxes so it moves no
  // word; a pixel wide, stretched to the word's width, so it moves by transform alone. It slides only when the mode
  // changes; read again for any other reason (the fonts come, the language or the window changes) it stands in its
  // new place at once
  let nav: HTMLElement | undefined = $state();
  let words: HTMLElement[] = $state([]);
  let line = $state<{ x: number; y: number; w: number } | null>(null);
  let sliding = $state(false);
  function measure() {
    const word = words[SCREENS.indexOf(app.screen)];
    if (!nav || !word) return;
    // in the layout's own px (the nav is the word's offset parent): a zoom over the header scales what the screen
    // measures, not what a translate moves
    line = { x: word.offsetLeft, y: word.offsetTop + word.offsetHeight + 3, w: word.offsetWidth };
  }
  let shown: string | null = null;
  $effect(() => {
    const screen = app.screen;
    void T.nav;
    sliding = shown !== null && shown !== screen;
    shown = screen;
    measure();
  });
  $effect(() => {
    if (!nav) return;
    const settle = () => {
      sliding = false;
      measure();
    };
    const seen = new ResizeObserver(settle);
    seen.observe(nav);
    document.fonts?.ready.then(settle);
    return () => seen.disconnect();
  });
</script>

<!-- under 640 px the modes drop to a line of their own (their names do not fit beside the logo in every language); a short screen keeps one slim line -->
<header class="mx-auto grid w-full max-w-[1284px] grid-cols-[1fr_auto] items-center gap-6 px-8 pt-7 pb-3 short:pt-3 short:pb-1 tiny:pt-1 tiny:pb-0 max-sm:grid-cols-[auto_1fr] max-sm:gap-3 max-sm:px-4 max-sm:py-3">
  <!-- the site's own address, not the host's root: on GitHub Pages the site lives under /typeTrain/; a click goes home (Basics) without a reload -->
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

  <div class="flex items-center gap-4 justify-self-end max-sm:contents">
  <nav bind:this={nav} aria-label={T.footer.modes} class="relative flex items-center gap-1 max-sm:order-last max-sm:col-span-full">
    <!-- Highlight no mode while the first-visit question is shown: none is chosen yet -->
    {#if line && !app.asking}<span
        aria-hidden="true"
        data-open-line
        class="pointer-events-none absolute top-0 left-0 h-[2px] w-px origin-left bg-accent-text"
        class:slide={sliding}
        ontransitionend={() => (sliding = false)}
        style:translate="{line.x}px {line.y}px"
        style:scale="{line.w} 1"
      ></span>{/if}
    {#each SCREENS as id, i (id)}
      {@const on = !app.asking && app.screen === id}
      <button
        type="button"
        class="my-1.5 flex h-8 items-center px-3 font-mono tiny:my-0 max-sm:my-0 text-[15px] font-medium whitespace-nowrap lowercase max-sm:h-10 max-sm:flex-auto max-sm:justify-center {on
          ? 'text-ink'
          : 'text-faint'} ctl rounded-lg"
        aria-current={on ? "page" : undefined}
        aria-keyshortcuts="Alt+{i + 1}"
        aria-label={T.nav[id]}
        use:tip={{ text: id === "welcome" ? undefined : T.what[id], keys: `alt ${i + 1}` }}
        onclick={() => app.choose(id)}
      >
        <span bind:this={words[i]} aria-hidden="true">{T.nav[id]}</span>
      </button>
    {/each}
  </nav>

  <!-- a phone has no ~ key, and a narrow footer no room: the stats and the page's buttons stand here -->
  <div class="hidden items-center justify-self-end max-sm:flex phone:flex">
    {#if app.screen !== "welcome"}
      <button type="button" class={icon} aria-label={T.nav.stats} onclick={() => (app.statsOpen = true)}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"
          ><path d={BARS} /></svg
        >
      </button>
    {/if}
    <PageControls />
  </div>
  </div>
</header>

<style>
  .slide {
    transition:
      translate 280ms var(--ease),
      scale 280ms var(--ease);
  }
</style>
