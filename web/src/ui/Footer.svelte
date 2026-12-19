<script lang="ts">
  // The footer: the keys of the page, named, in the middle; how the site teaches on the left; the page's own buttons in
  // the right corner, starting over among them. Both are at hand on every screen. The left column is as wide as the
  // right one, so the keys stand in the middle of the page and not of what is left of it.
  // The footer shrinks with the window (ui/fit.ts); where it is still too narrow for every key, only the first
  // stays. While you type it steps back.
  import { app, type Mode } from "../core/state.svelte";
  import { cardUp } from "../core/route.svelte";
  import PageControls from "./PageControls.svelte";
  import Reset from "./Reset.svelte";
  import { T } from "../core/texts.svelte";

  let { mode }: { mode: Mode | null } = $props();

  const away = $derived(app.calm ? "away" : "");

  // The keys of the page, named: a hint to read, not a button. Each does its
  // job from the keyboard alone.
  interface Hint {
    chip: string;
    label: string;
    apart?: boolean; // the first of the keys that lead away from the round: set apart from the round's own
  }
  // The page's own keys, the way out of the round (the stats); while a round's numbers stand over the next round,
  // first the round's own keys: tab, the way on, and enter, its whole result. A card takes every key and names its
  // own; the modes are buttons in the header, the keyboard a button in the corner.
  const hints: Hint[] = $derived(
    app.statsOpen || app.guideOpen
      ? // the stats (or the guide) take the keys while they are open: esc goes back to the round
        [{ chip: "esc", label: T.stats.back }]
      : cardUp() || app.asking
        ? []
        : mode
          ? [
              // a round's numbers over the next round: the way on, and the way to the whole result; that result open:
              // the way on, and back to the numbers
              ...(app.lastRound || app.resultOpen ? [{ chip: "tab", label: T.result.next }] : []),
              ...(app.lastRound ? [{ chip: "enter", label: T.result.details }] : []),
              ...(app.resultOpen ? [{ chip: "esc", label: T.stats.back }] : []),
              { chip: "~", label: T.nav.stats, apart: app.lastRound || app.resultOpen },
            ]
          : [{ chip: "← →", label: T.footer.steps }],
  );
</script>

<footer class="@container mx-auto grid w-full max-w-[1284px] grid-cols-[minmax(max-content,1fr)_auto_minmax(max-content,1fr)] items-center gap-6 px-8 pt-3 pb-6 short:pt-1 short:pb-2 tiny:pt-0 tiny:pb-1.5 font-mono text-[14px] text-faint phone:grid-cols-[1fr_auto] phone:gap-4 phone:px-4 phone:py-3">
  <!-- how the site teaches, at hand from every screen: a quiet word, as the keys beside it -->
  <div class="calm flex items-center justify-self-start {away}">
    <button
      type="button"
      class="ctl -my-1 flex h-9 items-center gap-2 rounded-md px-2 whitespace-nowrap lowercase {app.guideOpen ? 'text-ink' : ''}"
      aria-pressed={app.guideOpen}
      onclick={() => {
        app.statsOpen = false;
        app.guideOpen = !app.guideOpen;
      }}
      ><span class="grid size-5 place-items-center rounded-full border-[1.5px] border-current text-[11px] font-semibold" aria-hidden="true">?</span>{T.guide.open}</button
    >
  </div>

  <!-- as tall with no keys to name as with them: the footer does not shrink when a card comes -->
  <div class="calm flex min-h-7 flex-wrap items-center justify-center gap-x-2 gap-y-2 phone:hidden {away}" data-keys>
    {#each hints as h, i (h.label)}
      <!-- a key that comes (a round's tab and enter) slides in as a changed value does -->
      <span class="tick flex h-7 items-center gap-1.5 px-2 whitespace-nowrap lowercase {i > 0 ? '@max-[960px]:hidden' : ''} {h.apart ? 'ml-5' : ''}">
        <kbd class="kbd">{h.chip}</kbd>{h.label}
      </span>
    {/each}
  </div>

  <!-- the same 40 px box on the same right edge as the header's last button, so both corners line up; the negative margin keeps the footer as slim as its text -->
  <div class="calm flex items-center gap-0.5 justify-self-end phone:col-start-2 {away}">
    <span class="max-sm:hidden phone:hidden"><PageControls board /></span>
    <span class="-my-1.5"><Reset /></span>
    <a
      href="https://github.com/nadludyna/typetrain"
      target="_blank"
      rel="noreferrer"
      aria-label={T.footer.github}
      class="-my-1.5 grid size-10 place-items-center rounded-[10px] hover:text-ink"
    >
      <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"
        ><path
          d="M12 2a10 10 0 0 0-3.2 19.5c.5.1.7-.2.7-.5v-1.7c-2.8.6-3.4-1.3-3.4-1.3-.5-1.2-1.1-1.5-1.1-1.5-.9-.6.1-.6.1-.6 1 .1 1.5 1 1.5 1 .9 1.5 2.3 1.1 2.9.8.1-.6.3-1.1.6-1.3-2.2-.3-4.6-1.1-4.6-5 0-1.1.4-2 1-2.7-.1-.3-.4-1.3.1-2.7 0 0 .8-.3 2.7 1a9.4 9.4 0 0 1 5 0c1.9-1.3 2.7-1 2.7-1 .5 1.4.2 2.4.1 2.7.6.7 1 1.6 1 2.7 0 3.9-2.4 4.7-4.6 5 .4.3.7.9.7 1.9v2.8c0 .3.2.6.7.5A10 10 0 0 0 12 2z"
        /></svg
      >
    </a>
  </div>
</footer>
