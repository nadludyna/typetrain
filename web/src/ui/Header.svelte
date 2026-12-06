<script lang="ts">
  // The header, on a surface of its own: the logo on the left; on the right the modes, each by its icon
  // (ui/ModeIcon.svelte) and name, the open one on a tint of its colour that slides to it (ui/pill.ts), as a
  // chosen option's does (ui/Segments.svelte). The page's own buttons (language, theme)
  // stand in the footer's corner; on a phone, which has no ~ key, no Escape and no room in its footer, they,
  // the settings and the stats stand here.
  import { app, SCREENS, type Screen } from "../core/state.svelte";
  import { T } from "../core/texts.svelte";
  import Logo, { NAME } from "./Logo.svelte";
  import ModeIcon from "./ModeIcon.svelte";
  import PageControls from "./PageControls.svelte";

  // Each mode has its own colour: the icon always, the tab's tint when it is open.
  // light: a deeper shade of each, so it reads on paper
  const TABS: { id: Screen; color: string; light: string }[] = [
    { id: "welcome", color: "#e9c85e", light: "#a98613" },
    { id: "learn", color: "#69c27e", light: "#2f9a44" },
    { id: "reinforce", color: "#e99355", light: "#d46a0c" },
  ];
  const BARS = "M5 20v-8M12 20V5M19 20v-5";
  const icon = "grid size-10 place-items-center rounded-[10px] text-dim hover:text-ink";
  import { pill } from "./pill";
  import { tip } from "./tip";

  const open = $derived(TABS.find((t) => t.id === app.screen));
  const tint = $derived(open ? (app.theme === "light" ? open.light : open.color) : "transparent");
</script>

<!-- under 768 px the modes drop to a line of their own (their names do not fit beside the logo in every language), and on a narrow phone show only their icons; a short screen keeps one slim line -->
<header class="px-4 pt-3 [@media(max-height:800px)]:pt-2 max-md:px-2 max-md:pt-2">
<div class="grid grid-cols-[1fr_auto] items-center gap-6 rounded-2xl border border-line bg-bar py-2.5 pr-2.5 pl-5 [@media(max-height:800px)]:py-1.5 max-md:grid-cols-[auto_1fr] max-md:gap-3 max-md:p-2 max-md:pl-3">
  <!-- the site's own address, not the host's root: on GitHub Pages the site lives under /typeTrain/; a click goes home (Basics) without a reload -->
  <a
    href={import.meta.env.BASE_URL}
    data-logo
    class="flex items-center gap-3 justify-self-start {app.intro === 'logo' ? 'invisible' : ''}"
    aria-label="{NAME} {T.idea}"
    onclick={(e) => {
      e.preventDefault();
      app.go("welcome");
    }}
  >
    <Logo />
  </a>

  <div class="flex items-center gap-4 justify-self-end max-md:contents">
  <nav aria-label={T.footer.modes} class="relative flex items-center gap-1 max-md:order-last max-md:col-span-full">
    <span
      use:pill={`${app.screen} ${app.lang}`}
      class="absolute origin-top-left rounded-xl transition-[background-color,box-shadow] max-md:rounded-[10px]"
      style:background="color-mix(in srgb, {tint} 14%, transparent)"
      style:box-shadow="inset 0 0 0 1px color-mix(in srgb, {tint} 34%, transparent)"
    ></span>
    {#each TABS as t (t.id)}
      {@const on = app.screen === t.id}
      {@const color = app.theme === "light" ? t.light : t.color}
      <button
        type="button"
        class="relative flex h-11 items-center gap-2.5 rounded-xl px-4 text-base font-semibold whitespace-nowrap max-md:h-10 max-md:gap-2 max-md:rounded-[10px] max-md:px-3 max-md:text-[15px] max-md:flex-auto max-md:justify-center {on
          ? 'text-ink'
          : 'text-dim hover:text-ink'}"
        aria-current={on ? "page" : undefined}
        aria-keyshortcuts="Alt+{SCREENS.indexOf(t.id) + 1}"
        aria-label={T.nav[t.id]}
        use:tip={t.id === "welcome" ? undefined : T.what[t.id]}
        onclick={() => app.go(t.id)}
      >
        <ModeIcon mode={t.id} {color} />
        <span class="max-[560px]:hidden" aria-hidden="true">{T.nav[t.id]}</span>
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
</div>
</header>
