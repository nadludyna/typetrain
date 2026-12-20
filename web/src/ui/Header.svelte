<script lang="ts">
  // The header: the logo on the left, the modes in the middle on a track of their own, the open one in ink on a ghost
  // segment, as the page's own two-to-four choices (ui/Segmented.svelte); on the right the page's own buttons: the
  // stats with their key, the keyboard, the language, the theme, starting over and how the site teaches. On a phone,
  // which has no ~ key, the stats are an icon, and the modes drop to a line of their own.
  import { app, SCREENS } from "../core/state.svelte";
  import { T } from "../core/texts.svelte";
  import Logo, { NAME } from "./Logo.svelte";
  import PageControls from "./PageControls.svelte";
  import Reset from "./Reset.svelte";
  import { tip } from "./tip";

  const BARS = "M5 20v-8M12 20V5M19 20v-5";
  const icon = "grid size-10 place-items-center rounded-[10px] text-faint hover:text-ink";
  const mode = $derived(app.screen === "welcome" ? null : app.screen);
</script>

<!-- Three columns, the outer two as wide, so the modes stand in the middle of the page and not of what the logo and the
     buttons leave. A narrower window (a laptop zoomed in) has no room for that: the modes stand in the middle of what is
     left, the stats as an icon; under 768 px the logo is a key; under 640 px the modes drop to a line of their own
     (their names do not fit beside the logo and the buttons in every language). A short screen keeps one slim line -->
<header class="mx-auto grid w-full max-w-[1284px] grid-cols-[1fr_auto_1fr] items-center gap-6 px-8 pt-7 pb-3 short:pt-3 short:pb-1 tiny:pt-1 tiny:pb-0 max-lg:grid-cols-[auto_1fr_auto] max-lg:gap-4 max-sm:grid-cols-[auto_1fr] max-sm:gap-3 max-sm:px-4 max-sm:py-3">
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

  <nav aria-label={T.footer.modes} class="flex items-center gap-0.5 justify-self-center rounded-xl bg-surface/50 p-1 max-sm:order-last max-sm:col-span-full max-sm:justify-self-stretch">
    <!-- Highlight no mode while the first-visit question is shown: none is chosen yet -->
    {#each SCREENS as id, i (id)}
      {@const on = !app.asking && app.screen === id}
      <button
        type="button"
        class="flex h-8 items-center rounded-[9px] px-4 max-lg:px-3 font-ui text-[15px] font-medium whitespace-nowrap lowercase max-sm:h-10 max-sm:flex-auto max-sm:justify-center {on
          ? 'bg-ghost text-ink'
          : 'ctl text-faint'}"
        aria-current={on ? "page" : undefined}
        aria-keyshortcuts="Alt+{i + 1}"
        aria-label={T.nav[id]}
        use:tip={{ text: id === "welcome" ? undefined : T.what[id], keys: `alt ${i + 1}` }}
        onclick={() => app.choose(id)}
      >
        <span aria-hidden="true">{T.nav[id]}</span>
      </button>
    {/each}
  </nav>

  <!-- the same 40 px boxes the keyboard's and the theme's buttons have; the negative margin keeps the header as slim as its line -->
  <div class="-my-1.5 flex items-center gap-0.5 justify-self-end">
    {#if mode}
      <!-- the stats with their key beside them; a phone has no ~ key: an icon there -->
      <button
        type="button"
        class="ctl flex h-10 items-center gap-2 rounded-[10px] px-2.5 font-ui text-[14px] font-medium whitespace-nowrap text-faint lowercase max-lg:hidden phone:hidden {app.statsOpen ? 'text-ink' : ''}"
        aria-keyshortcuts="Backquote"
        aria-pressed={app.statsOpen}
        onclick={() => {
          app.guideOpen = false;
          app.statsOpen = !app.statsOpen;
        }}><kbd class="kbd" aria-hidden="true">~</kbd>{T.nav.stats}</button
      >
      <button type="button" class="{icon} hidden max-lg:grid phone:grid" aria-label={T.nav.stats} onclick={() => (app.statsOpen = true)}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"
          ><path d={BARS} /></svg
        >
      </button>
    {/if}
    <PageControls />
    <Reset />
    <!-- how the site teaches, at hand from every screen -->
    <button
      type="button"
      class="{icon} {app.guideOpen ? 'text-ink' : ''}"
      aria-label={T.guide.open}
      aria-pressed={app.guideOpen}
      use:tip={T.guide.open}
      onclick={() => {
        app.statsOpen = false;
        app.guideOpen = !app.guideOpen;
      }}
      ><span class="grid size-5 place-items-center rounded-full border-[1.5px] border-current font-mono text-[11px] font-semibold" aria-hidden="true">?</span></button
    >
  </div>
</header>
