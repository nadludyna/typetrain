<script module lang="ts">
  export interface Station {
    label: string;
    /** color: a finger's colour, worn once the station is reached */
    color?: string;
    /** pick: a station that is a button (an open letter, a word level) */
    pick?: () => void;
    /** picked: chosen by hand, its letter on a fill */
    picked?: boolean;
    tip?: string;
    /** name: what a screen reader says for the station, when its label alone says too little (Basics' step numbers) */
    name?: string;
    /** typed: gone through to its end on this visit (a Basics step's five lines), green wherever it stands */
    typed?: boolean;
    /** pct: a number in % over the station (a Learn letter's accuracy) */
    pct?: number;
    /** fill: a station in work toward a mark of its own (the Learn letter the rounds lean on), 0 to 1: short of the
     * mark its dot is a bigger ring filling in the accent, its number filling with it; at 1 the ring closes into the dot */
    fill?: number;
  }
</script>

<script lang="ts">
  // The rail: the site's signature, under the text and in the stats. A thin line with stations (Basics' steps,
  // Learn's letters, Reinforce's word levels): the ones behind you filled, in their finger's colour where they have
  // one; yours a bigger dot ringed in the accent; one in work toward a mark (the Learn letter the rounds lean on) a
  // ring filling toward it, its number over it filling as the ring does; the next an accent ring; the rest grey rings. The yellow run goes along the
  // line to your station and on toward the next, as far as you are toward opening it. Under it, where it has one,
  // a line: what the station asks for, and on the right what goes with it. Learn's letters go without the line, each
  // on a bar of its own (letters). While a round is typed the rail steps back: dim, all but a station in work, or away.
  import type { Snippet } from "svelte";
  import { tip } from "./tip";

  let {
    stations,
    here,
    run = 0,
    label,
    note,
    aside,
    rounds = 0,
    typing = "",
    letters = false,
  }: {
    stations: Station[];
    here: number;
    /** run: 0 to 1, how far you are from your station toward the next */
    run?: number;
    label: string;
    note?: Snippet;
    aside?: Snippet;
    /** rounds: the steps from your station to the next (Reinforce's rounds at the goal): a dot on the line for each
     * but the last, which is the station itself; the run fills them as it reaches them */
    rounds?: number;
    /** typing: a round is typed: the rail goes dim but for a station in work, whose ring still fills ("dim"), or
     * goes, as nothing of it changes in a round ("away") */
    typing?: "" | "dim" | "away";
    /** letters: the stations are letters read as a word is (Learn's): no line between them, each on a short bar in its
     * finger's colour, the one in work on a chip with its bar filling toward the mark */
    letters?: boolean;
  } = $props();

  const at = (i: number) => (stations.length < 2 ? 0 : i / (stations.length - 1));
  const ringed = (s: Station) => s.fill !== undefined && s.fill < 1;
  // numbers over the stations: the rail makes room for them over its letters
  const numbered = $derived(stations.some((s) => s.pct !== undefined));
  // another station than the current one has a progress ring (an older letter back in work)
  const elsewhere = $derived(stations.some((s, i) => i !== here && ringed(s)));
  const reach = $derived(here < 0 ? 0 : at(here) + (here + 1 < stations.length ? (at(here + 1) - at(here)) * Math.min(1, Math.max(0, run)) : 0));
</script>

{#snippet station(s: Station)}
  <!-- the number stands over the letter, out of the flow, so every station's dot stays on the line -->
  {#if s.pct !== undefined}<b class="pct" aria-hidden="true" style:--fill={ringed(s) ? s.fill : undefined}>{s.pct}%</b>{/if}
  <span class:picked={s.picked}>{s.label}</span>
  <i aria-hidden="true"
    >{#if s.fill !== undefined && ringed(s)}<svg viewBox="0 0 24 24" data-fill={s.fill.toFixed(2)}
        ><circle cx="12" cy="12" r="9.5" class="unlit" /><circle
          cx="12"
          cy="12"
          r="9.5"
          class="lit"
          pathLength="100"
          stroke-dasharray="{s.fill * 100} 100"
          transform="rotate(-90 12 12)"
        /></svg
      >{/if}</i
  >
{/snippet}

<div class="rail flex w-full flex-col gap-2.5 {typing} {numbered ? 'pt-4' : ''}" class:elsewhere class:numbered class:letters>
  <div class="relative h-[54px] max-md:h-[46px]" role="group" aria-label={label}>
    <div class="track absolute inset-x-0 top-[31px] h-0.5 rounded-full bg-ghost max-md:top-[25px]"></div>
    <!-- scaled, not widened: the run moves on the compositor -->
    <div class="run absolute inset-x-0 top-[31px] h-0.5 origin-left rounded-full max-md:top-[25px]" style:scale="{reach} 1"></div>
    {#if rounds > 1 && here >= 0 && here + 1 < stations.length}
      {#each { length: rounds - 1 } as _, k (k)}
        {@const part = (k + 1) / rounds}
        <i
          data-dot
          aria-hidden="true"
          class="absolute top-[32px] size-1.5 -translate-1/2 rounded-full max-md:top-[26px] {run >= part ? 'filled' : 'bg-faint'}"
          style:left="{(at(here) + (at(here + 1) - at(here)) * part) * 100}%"
        ></i>
      {/each}
    {/if}
    {#each stations as s, i (s.label)}
      {@const kind = i < here ? "done" : i === here ? "here" : i === here + 1 ? "next" : "ahead"}
      {#if s.pick}
        <button
          type="button"
          class="st {kind}"
          class:finger={!!s.color && i <= here}
          class:typed={s.typed}
          class:ringed={ringed(s)}
          style:left="{at(i) * 100}%"
          style:--finger={s.color}
          style:--fill={ringed(s) ? s.fill : undefined}
          aria-label={s.name}
          aria-pressed={!!s.picked}
          aria-current={i === here ? "step" : undefined}
          onclick={s.pick}
          use:tip={s.tip}>{@render station(s)}</button
        >
      {:else}
        <span
          class="st {kind}"
          class:finger={!!s.color && i <= here}
          class:typed={s.typed}
          class:ringed={ringed(s)}
          style:left="{at(i) * 100}%"
          style:--finger={s.color}
          style:--fill={ringed(s) ? s.fill : undefined}
          aria-label={s.name}
          aria-current={i === here ? "step" : undefined}
          use:tip={s.tip}>{@render station(s)}</span
        >
      {/if}
    {/each}
  </div>
  {#if note || aside}
    <div class="flex min-h-5 items-baseline justify-between gap-5 font-ui text-sm font-medium text-sub" data-rail-note>
      <!-- one line, whatever the language: the rail's place is fixed; the letter's tip says it whole -->
      <span class="min-w-0 flex-1 truncate">{@render note?.()}</span>
      {#if aside}<span class="flex shrink-0 items-center gap-2">{@render aside()}</span>{/if}
    </div>
  {/if}
</div>

<style>
  /* stepping back while you type: slowly, so the eye is not pulled; back quickly, as the page's edges do */
  .rail,
  .rail .track,
  .rail .run,
  .rail [data-dot],
  .rail .st,
  .rail [data-rail-note] {
    transition-property: opacity, scale;
    transition-duration: 120ms;
    transition-timing-function: var(--ease);
  }
  .rail.away {
    opacity: 0;
    transition-duration: 150ms;
  }
  .rail.dim :is(.track, .run, [data-dot], .st:not(.ringed)) {
    opacity: 0.3;
    transition-duration: 150ms;
  }
  /* the words under the rail are read before a round, not in it: they go while you type */
  .rail.dim [data-rail-note] {
    opacity: 0;
    transition-duration: 150ms;
  }
  .st {
    position: absolute;
    top: 0;
    translate: -50% 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 9px;
    padding: 0 3px;
    font: 500 14px/18px var(--font-mono);
    color: var(--faint);
  }
  button.st {
    cursor: pointer;
  }
  /* A letter's switch, as every quiet control: under the mouse a soft fill, chosen a firmer one, the letter in ink.
     The fill is a box-shadow spread around the letter, so no station moves on the rail. Not an underline: that
     marks a link */
  button.st > span {
    border-radius: 4px;
    transition:
      background-color 120ms var(--ease),
      box-shadow 120ms var(--ease),
      color 120ms var(--ease);
  }
  button.st:hover > span {
    color: var(--ink);
    background: var(--surface);
    box-shadow: 0 0 0 3px var(--surface);
  }
  button.st > span.picked {
    color: var(--ink);
    background: var(--raised);
    box-shadow: 0 0 0 3px var(--raised);
  }
  /* Accent colour of the rail's marks (run, dots, rings). On the light theme the accent is too pale for thin marks,
     so they use --accent-edge, as key outlines do */
  .rail {
    --mark: var(--color-accent);
  }
  :global([data-theme="light"]) .rail {
    --mark: var(--accent-edge);
  }
  .run,
  [data-dot].filled {
    background: var(--mark);
  }
  .st i {
    width: 10px;
    height: 10px;
    border-radius: 50%;
    background: var(--paper);
    box-shadow: inset 0 0 0 2px var(--ghost);
  }
  .done {
    color: var(--ink);
  }
  .done i {
    background: var(--ink);
    box-shadow: none;
  }
  .here {
    color: var(--ink);
    font-weight: 600;
  }
  .here i {
    width: 14px;
    height: 14px;
    margin-top: -2px;
    background: var(--mark);
    box-shadow:
      0 0 0 4px var(--paper),
      0 0 0 5px var(--mark);
  }
  /* the station you reach, or that comes into work, grows into its place: as the screen comes and each time you get
     to a new one */
  .here i,
  .st.ringed i {
    animation: land 280ms var(--ease) backwards;
  }
  @keyframes land {
    from {
      opacity: 0;
      scale: 0.4;
    }
  }
  .next {
    color: var(--sub);
  }
  .next i {
    box-shadow: inset 0 0 0 2px var(--mark);
  }
  /* Grey halo for the current station while another letter is in work, so only one ring is in the accent */
  .elsewhere .here i {
    box-shadow:
      0 0 0 4px var(--paper),
      0 0 0 5px var(--ghost);
  }
  /* a station reached wears its finger's colour, the shade for the page it is on (core/keys.ts) */
  .finger {
    color: var(--finger);
  }
  .finger i {
    background: var(--finger);
  }
  .here.finger i {
    background: var(--finger);
  }
  .typed {
    color: var(--good-text);
  }
  .typed i {
    background: var(--good);
    box-shadow: none;
  }
  /* a station in work: a ring of steps, bigger than a dot and centred where the dot stands, on the page's colour; its
     steps light in the accent, as the run along the line does: the one colour of how far you have come */
  .st.ringed i {
    width: 26px;
    height: 26px;
    margin-top: -8px;
    background: var(--paper);
    box-shadow: none;
  }
  /* a station's number: small, quiet, over its letter */
  .pct {
    position: absolute;
    bottom: 100%;
    margin-bottom: 3px;
    font: 500 10px/12px var(--font-mono);
    font-variant-numeric: tabular-nums;
    color: var(--faint);
    white-space: nowrap;
  }
  /* while a round is typed only the station in work keeps its number: the others' do not change, and a moving one
     is the round's own */
  .dim .st:not(.ringed) .pct,
  .away .st:not(.ringed) .pct {
    opacity: 0;
  }
  /* the station in work: its number a step bigger, filled from below in the accent as far as its ring is */
  .ringed .pct {
    margin-bottom: 2px;
    font-size: 12px;
    font-weight: 600;
    line-height: 14px;
    color: transparent;
    background: linear-gradient(to top, var(--fill-color) calc(var(--fill) * 100%), var(--sub) 0);
    background-clip: text;
    --fill-color: var(--mark);
  }
  .st i svg {
    display: block;
    width: 100%;
    height: 100%;
    fill: none;
    stroke-width: 4;
  }
  .lit {
    stroke: var(--mark);
  }
  /* the ring's way not come yet: a plain grey that reads on the page */
  .unlit {
    stroke: var(--faint);
    opacity: 0.35;
  }
  /* Learn's letters: a word's letters, not stops on a way. No line runs through them; each stands on a short bar, in
     its finger's colour once open, grey till then. The one you reached last has a dot by it; the next to open is
     ringed by a dashed line; the one in work stands on a chip, its number over it, its bar filling toward the mark in
     the accent as its ring does on a line */
  .letters :is(.track, .run) {
    display: none;
  }
  .letters .st {
    gap: 7px;
    font-size: 16px;
    line-height: 22px;
  }
  .letters .st > span {
    position: relative;
    display: grid;
    place-items: center;
    min-width: 22px;
    border-radius: 6px;
  }
  .letters .st i {
    width: 16px;
    height: 3px;
    margin-top: 0;
    border-radius: 2px;
    background: var(--ghost);
    box-shadow: none;
  }
  /* plain letters (the stats', without fingers' colours): the open ones on bars in ink */
  .letters .done i,
  .letters .here i {
    background: var(--sub);
  }
  .letters .finger i,
  .letters .here.finger i {
    background: var(--finger);
  }
  .letters .here > span::after {
    content: "";
    position: absolute;
    top: -3px;
    right: -3px;
    width: 5px;
    height: 5px;
    border-radius: 50%;
    background: var(--mark);
  }
  /* another letter in work: yours keeps a grey dot, so the accent marks one letter only */
  .letters.elsewhere .here > span::after {
    background: var(--faint);
  }
  .letters .next > span {
    color: var(--sub);
    outline: 1.5px dashed var(--accent-edge);
    outline-offset: 1px;
  }
  .letters .st.ringed > span,
  .letters button.st > span.picked {
    color: var(--ink);
    background: var(--raised);
    box-shadow: 0 0 0 3px var(--raised);
  }
  .letters .st.ringed i {
    width: 24px;
    height: 3px;
    margin-top: 0;
    background: linear-gradient(90deg, var(--mark) calc(var(--fill) * 100%), var(--ghost) 0);
  }
  .letters .st.ringed i svg {
    display: none;
  }
  .letters .ringed .pct {
    margin-bottom: 6px;
  }
  @media (max-width: 767px) {
    /* a phone's stations stand close: the ring as big as your station's dot, so it keeps clear of its neighbours */
    .st.ringed i {
      width: 14px;
      height: 14px;
      margin-top: -2px;
    }
    .st {
      gap: 6px;
      padding: 0 1px;
      font-size: 12px;
      line-height: 15px;
    }
    /* no room for a number over every letter: only the one in work keeps its own */
    .st:not(.ringed) .pct {
      display: none;
    }
    .letters .st {
      gap: 5px;
      font-size: 12px;
      line-height: 15px;
    }
    .letters .st > span {
      min-width: 0;
    }
    .letters .st i,
    .letters .st.ringed i {
      width: 8px;
    }
  }
</style>
