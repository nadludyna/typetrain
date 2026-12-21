<script lang="ts">
  // The footer: the keys of the page that no button names, in the middle; in the right corner the source code, or,
  // while the stats of a mode with rounds are open, the progress data (export, import: screens/Data.svelte). The
  // left column is as wide as the right one, so the keys stand in the middle of the page and not of what is left of it.
  // The page's own buttons stand in the header (ui/Header.svelte), each with its key in its tip. The footer shrinks
  // with the window (ui/fit.ts); where it is still too narrow for every key, only the first stays. While you type it
  // steps back.
  import { app, type Mode } from "../core/state.svelte";
  import { cardUp } from "../core/route.svelte";
  import { T } from "../core/texts.svelte";
  import Data from "../screens/Data.svelte";

  let { mode }: { mode: Mode | null } = $props();
  // the stats have rounds to export: before any, the stats hold their own way to import, under their one sentence
  const data = $derived(app.statsOpen && !!mode && (app[mode]?.history.count ?? 0) > 0);

  const away = $derived(app.calm ? "away" : "");

  // The keys of the page, named: a hint to read, not a button. Each does its
  // job from the keyboard alone.
  interface Hint {
    chip: string;
    label: string;
  }
  // A round's own keys: tab, a new round; while a round's numbers stand over the next round, tab, the way on, and
  // enter, its whole result; that result open, esc back to the numbers. A card and the guide take every key and name their own;
  // the stats, the keyboard and the modes are buttons in the header, their keys in their tips.
  const hints: Hint[] = $derived(
    app.statsOpen
      ? // the stats take the keys while they are open: esc goes back to the round
        [{ chip: "esc", label: T.stats.back }]
      : cardUp() || app.asking || app.guideOpen
        ? []
        : mode
          ? app.lastRound || app.resultOpen
            ? [
                { chip: "tab", label: T.result.next },
                ...(app.lastRound ? [{ chip: "enter", label: T.result.details }] : []),
                ...(app.resultOpen ? [{ chip: "esc", label: T.stats.back }] : []),
              ]
            : [{ chip: "tab", label: T.result.again }]
          : [
              { chip: "← →", label: T.footer.steps },
              { chip: "esc", label: T.welcome.skip },
            ],
  );
</script>

<footer class="@container mx-auto grid w-full max-w-[1284px] grid-cols-[1fr_auto_1fr] items-center gap-6 px-8 pt-3 pb-6 short:pt-1 short:pb-2 tiny:pt-0 tiny:pb-1.5 font-ui text-[14px] font-medium text-faint phone:grid-cols-[1fr_auto] phone:gap-4 phone:px-4 phone:py-3">
  <span></span>
  <!-- as tall with no keys to name as with them: the footer does not shrink when a card comes -->
  <div class="calm flex min-h-8 flex-wrap items-center justify-center gap-x-2 gap-y-2 phone:hidden {away}" data-keys>
    {#each hints as h, i (h.label)}
      <!-- a key that comes (a round's tab and enter) slides in as a changed value does -->
      <span class="tick flex h-7 items-center gap-1.5 px-2 whitespace-nowrap lowercase {i > 0 ? '@max-[960px]:hidden' : ''}">
        <kbd class="kbd">{h.chip}</kbd>{h.label}
      </span>
    {/each}
  </div>

  <!-- the same 40 px box on the same right edge as the header's last button, so both corners line up; the negative margin keeps the footer as slim as its text -->
  <div class="calm flex items-center justify-self-end phone:col-start-2 {away}">
    {#if data}<Data />{:else}<a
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
    </a>{/if}
  </div>
</footer>
