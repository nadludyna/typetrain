<script lang="ts">
  // The footer, on a surface of its own: how much you typed today against your daily goal (the ring
  // fills as you type) and the keys of the page, named.
  // The footer shrinks with the window (ui/fit.ts); where it is still too
  // narrow for every key, only the first stays. While you type it steps back, its surface too, but
  // today's clock only dims: it is the one thing in it you want to glance at
  // mid-round.
  import { app, GOALS, type Mode, SCREENS } from "../core/state.svelte";
  import { cardUp } from "../core/route.svelte";
  import { clock, saved } from "../core/today";
  import PageControls from "./PageControls.svelte";
  import Picker from "./Picker.svelte";
  import { T } from "../core/texts.svelte";

  let { mode }: { mode: Mode | null } = $props();

  const away = $derived(app.calm ? "away" : "");
  const day = $derived(saved());
  const seconds = $derived(day.seconds + app.roundSeconds);
  const share = $derived(app.goal ? Math.min(1, seconds / (app.goal * 60)) : 0);
  const C = 2 * Math.PI * 9;

  // The keys of the page, named: a hint to read, not a button. Each does its
  // job from the keyboard alone.
  interface Hint {
    chip: string;
    label: string;
    apart?: boolean; // the first of the keys that lead away from the round: set apart from the round's own
  }
  // Only the keys that work where you are: a card takes every key and names its own, and Learn's first question
  // has no round to start anew and no keyboard to hide. In the order of how far a key takes you: the round's own
  // keys first (a new one, its keyboard), then the ways out of it (the stats, the settings, another mode).
  const typing = $derived(!(mode === "learn" && app.asking));
  const hints: Hint[] = $derived(
    app.statsOpen
      ? // the stats take the keys while they are open: esc goes back to the round
        [
          { chip: "esc", label: T.stats.back },
          { chip: `alt+1–${SCREENS.length}`, label: T.footer.modes },
        ]
      : cardUp()
        ? []
        : mode
          ? [
              ...(typing
                ? [
                    { chip: "tab", label: T.footer.newRound },
                    { chip: "alt+k", label: T.footer.keyboard },
                  ]
                : []),
              { chip: "~", label: T.nav.stats, apart: typing },
              { chip: "esc", label: T.nav.settings },
              { chip: `alt+1–${SCREENS.length}`, label: T.footer.modes },
            ]
          : [
              { chip: "← →", label: T.footer.steps },
              { chip: "esc", label: T.nav.settings, apart: true },
              { chip: `alt+1–${SCREENS.length}`, label: T.footer.modes },
            ],
  );
  import { tip } from "./tip";
</script>

<footer class="px-4 pb-3 [@media(max-height:800px)]:pb-2 max-md:px-2 max-md:pb-2">
<div class="@container relative grid grid-cols-[minmax(max-content,1fr)_auto_minmax(max-content,1fr)] items-center gap-6 py-2 pr-2.5 pl-5 [@media(max-height:800px)]:py-1 text-[13px] text-dim max-md:grid-cols-[1fr_auto] max-md:gap-4 max-md:pl-3">
  <!-- the surface, a thing of its own under the rest: it steps back while the clock on it stays -->
  <span class="calm absolute inset-0 rounded-2xl border border-line bg-bar {away}"></span>
  <div class="relative flex items-center gap-4 justify-self-start whitespace-nowrap" data-guide="day">
    <span class="calm flex items-center gap-2 {app.calm ? 'dim' : ''}" use:tip={T.footer.todayTip}>
      <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" class="-rotate-90">
        <circle cx="12" cy="12" r="9" fill="none" stroke="var(--track)" stroke-width="3" />
        {#if app.goal}<circle
            cx="12"
            cy="12"
            r="9"
            fill="none"
            stroke={share >= 1 ? "var(--good)" : "#e9c85e"}
            stroke-width="3"
            stroke-linecap="round"
            style:stroke-dasharray="{share * C} {C}"
            style:transition="stroke-dasharray 250ms ease-out"
          />{/if}
      </svg>
      <b class="font-mono font-semibold text-ink tabular-nums">{clock(seconds)}</b>{#if app.goal}<span class="font-mono">/ {app.goal}:00</span>{:else}{T.footer.today}{/if}
    </span>
    <span class="calm flex items-center gap-4 {away}">
      <Picker
        label={T.footer.goal}
        value={app.goal}
        pick={(n) => app.setGoal(n)}
        options={GOALS.map((n) => ({ value: n, label: n ? T.footer.goalMin(n) : T.footer.goalOff }))}
      />
    </span>
  </div>

  <!-- as tall with no keys to name as with them: the footer does not shrink when a card comes -->
  <div class="calm relative flex min-h-7 flex-wrap items-center justify-center gap-x-2 gap-y-2 max-md:hidden {away}" data-guide="keys">
    {#each hints as h, i (h.label)}
      <span class="flex h-7 items-center gap-1.5 px-2 whitespace-nowrap {i > 0 ? '@max-[960px]:hidden' : ''} {h.apart ? 'ml-5' : ''}">
        <kbd class="kbd">{h.chip}</kbd>{h.label}
      </span>
    {/each}
  </div>

  <!-- the same 40 px box on the same right edge as the header's last button, so both corners line up; the negative margin keeps the footer as slim as its text -->
  <div class="calm relative flex items-center gap-0.5 justify-self-end {away}">
    <span class="max-md:hidden"><PageControls /></span>
    <a
      href="https://github.com/nadludyna/typetrain"
      target="_blank"
      rel="noreferrer"
      aria-label={T.footer.github}
      class="-my-1.5 grid size-10 place-items-center rounded-[10px] hover:text-ink"
    >
      <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"
        ><path
          d="M12 2a10 10 0 0 0-3.2 19.5c.5.1.7-.2.7-.5v-1.7c-2.8.6-3.4-1.3-3.4-1.3-.5-1.2-1.1-1.5-1.1-1.5-.9-.6.1-.6.1-.6 1 .1 1.5 1 1.5 1 .9 1.5 2.3 1.1 2.9.8.1-.6.3-1.1.6-1.3-2.2-.3-4.6-1.1-4.6-5 0-1.1.4-2 1-2.7-.1-.3-.4-1.3.1-2.7 0 0 .8-.3 2.7 1a9.4 9.4 0 0 1 5 0c1.9-1.3 2.7-1 2.7-1 .5 1.4.2 2.4.1 2.7.6.7 1 1.6 1 2.7 0 3.9-2.4 4.7-4.6 5 .4.3.7.9.7 1.9v2.8c0 .3.2.6.7.5A10 10 0 0 0 12 2z"
        /></svg
      >
    </a>
  </div>
</div>
</footer>
