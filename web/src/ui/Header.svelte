<script lang="ts">
  // The header: the logo on the left; on the right the modes, each a quiet word, the open one lit with an accent
  // dot before it. The page's own buttons (language, theme)
  // stand in the footer's corner; on a phone, which has no ~ key, no Escape and no room in its footer, they,
  // the settings and the stats stand here.
  import { app, SCREENS } from "../core/state.svelte";
  import { T } from "../core/texts.svelte";
  import Logo, { NAME } from "./Logo.svelte";
  import PageControls from "./PageControls.svelte";
  import { tip } from "./tip";

  const BARS = "M5 20v-8M12 20V5M19 20v-5";
  const icon = "grid size-10 place-items-center rounded-[10px] text-faint hover:text-sub";
</script>

<!-- under 768 px the modes drop to a line of their own (their names do not fit beside the logo in every language); a short screen keeps one slim line -->
<header class="mx-auto grid w-full max-w-[1284px] grid-cols-[1fr_auto] items-center gap-6 px-8 pt-7 pb-3 max-md:grid-cols-[auto_1fr] max-md:gap-3 max-md:px-4 max-md:py-3">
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

  <div class="flex items-center gap-4 justify-self-end max-md:contents">
  <nav aria-label={T.footer.modes} class="flex items-center gap-1 max-md:order-last max-md:col-span-full">
    {#each SCREENS as id, i (id)}
      {@const on = app.screen === id}
      <button
        type="button"
        class="flex h-11 items-center px-3 font-mono text-[15px] font-medium whitespace-nowrap lowercase max-md:h-10 max-md:flex-auto max-md:justify-center {on
          ? 'text-ink'
          : 'text-faint hover:text-sub'}"
        aria-current={on ? "page" : undefined}
        aria-keyshortcuts="Alt+{i + 1}"
        aria-label={T.nav[id]}
        use:tip={{ text: id === "welcome" ? undefined : T.what[id], keys: `alt ${i + 1}` }}
        onclick={() => app.go(id)}
      >
        <!-- the dot stands out of the word's box: the open mode moves no word -->
        <span
          aria-hidden="true"
          class="relative {on
            ? 'before:absolute before:top-1/2 before:-left-3 before:size-[5px] before:-translate-y-1/2 before:rounded-full before:bg-accent-text'
            : ''}">{T.nav[id]}</span
        >
      </button>
    {/each}
  </nav>

  <!-- a phone has no ~ key, and its footer no room: the stats and the page's buttons stand here -->
  <div class="flex items-center justify-self-end md:hidden">
    {#if app.screen !== "welcome"}
      <button type="button" class={icon} aria-label={T.nav.stats} onclick={() => (app.statsOpen = true)}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"
          ><path d={BARS} /></svg
        >
      </button>
    {/if}
    <PageControls settings />
  </div>
  </div>
</header>
