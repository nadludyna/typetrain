<script module lang="ts">
  export interface Station {
    label: string;
    /** color: a finger's colour, worn once the station is reached */
    color?: string;
    /** pick: a station that is a button (an open letter, a word level) */
    pick?: () => void;
    /** picked: chosen by hand, underlined in the accent */
    picked?: boolean;
    tip?: string;
    /** name: what a screen reader says for the station, when its label alone says too little (Basics' step numbers) */
    name?: string;
    /** typed: gone through to its end on this visit (a Basics step's five lines), green wherever it stands */
    typed?: boolean;
    /** steps: a station in work toward a mark of its own (the Learn letter the rounds lean on): short of it, its dot
     * is a bigger ring of `of` steps, `lit` of them lit in the accent; all lit, the ring closes into the dot */
    steps?: { lit: number; of: number };
  }
</script>

<script lang="ts">
  // The rail: the site's signature, over the text and in the stats. A thin line with stations (Basics' steps,
  // Learn's letters, Reinforce's word levels): the ones behind you filled, in their finger's colour where they have
  // one; yours a bigger dot ringed in the accent; one in work toward a mark (the Learn letter the rounds lean on) a
  // ring of steps lighting one by one; the next an accent ring; the rest grey rings. The yellow run goes along the
  // line to your station and on toward the next, as far as you are toward opening it. Under it, where it has one,
  // a line: what the station asks for, and on the right what goes with it. While a round is typed the rail steps
  // back: dim, all but a station in work, or away.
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
    /** typing: a round is typed: the rail goes dim but for a station in work, whose steps still light ("dim"), or
     * goes, as nothing of it changes in a round ("away") */
    typing?: "" | "dim" | "away";
  } = $props();

  const at = (i: number) => (stations.length < 2 ? 0 : i / (stations.length - 1));
  const ringed = (s: Station) => !!s.steps && s.steps.lit < s.steps.of;
  // a step's arc and the gap after it, of a ring 100 long: the gaps make the steps countable at a glance
  const GAP = 6;
  const reach = $derived(here < 0 ? 0 : at(here) + (here + 1 < stations.length ? (at(here + 1) - at(here)) * Math.min(1, Math.max(0, run)) : 0));
</script>

{#snippet station(s: Station)}
  <span class={s.picked ? "underline decoration-accent decoration-2 underline-offset-[5px]" : ""}>{s.label}</span>
  <i aria-hidden="true"
    >{#if s.steps && ringed(s)}{@const of = s.steps.of}<svg viewBox="0 0 24 24" data-steps="{s.steps.lit}/{of}"
        >{#each { length: of } as _, k (k)}<circle
            cx="12"
            cy="12"
            r="9.5"
            class={k < s.steps.lit ? "lit" : "unlit"}
            pathLength="100"
            stroke-dasharray="{100 / of - GAP} 100"
            stroke-dashoffset={-(k * 100) / of - GAP / 2}
            transform="rotate(-90 12 12)"
          />{/each}</svg
      >{/if}</i
  >
{/snippet}

<div class="rail flex w-full flex-col gap-2.5 {typing}">
  <div class="relative h-[54px] max-md:h-[46px]" role="group" aria-label={label}>
    <div class="track absolute inset-x-0 top-[31px] h-0.5 rounded-full bg-ghost max-md:top-[25px]"></div>
    <!-- scaled, not widened: the run moves on the compositor -->
    <div class="run absolute inset-x-0 top-[31px] h-0.5 origin-left rounded-full bg-accent max-md:top-[25px]" style:scale="{reach} 1"></div>
    {#if rounds > 1 && here >= 0 && here + 1 < stations.length}
      {#each { length: rounds - 1 } as _, k (k)}
        {@const part = (k + 1) / rounds}
        <i
          data-dot
          aria-hidden="true"
          class="absolute top-[32px] size-1.5 -translate-1/2 rounded-full max-md:top-[26px] {run >= part ? 'filled bg-accent' : 'bg-faint'}"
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
          aria-label={s.name}
          aria-current={i === here ? "step" : undefined}
          use:tip={s.tip}>{@render station(s)}</span
        >
      {/if}
    {/each}
  </div>
  {#if note || aside}
    <div class="flex min-h-5 items-baseline justify-between gap-5 font-mono text-sm font-medium text-sub" data-rail-note>
      <span class="min-w-0">{@render note?.()}</span>
      <span class="flex shrink-0 items-center gap-2">{@render aside?.()}</span>
    </div>
  {/if}
</div>

<style>
  /* stepping back while you type: slowly, so the eye is not pulled; back quickly, as the page's edges do */
  .rail,
  .rail .track,
  .rail .run,
  .rail [data-dot],
  .rail .st {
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
  button.st:hover > span:first-child {
    text-decoration: underline;
    text-decoration-thickness: 2px;
    text-underline-offset: 5px;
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
    background: var(--color-accent);
    box-shadow:
      0 0 0 4px var(--paper),
      0 0 0 5px var(--color-accent);
  }
  .next {
    color: var(--sub);
  }
  .next i {
    box-shadow: inset 0 0 0 2px var(--color-accent);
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
  .st i svg {
    display: block;
    width: 100%;
    height: 100%;
    fill: none;
    stroke-width: 4;
  }
  .lit {
    stroke: var(--color-accent);
  }
  /* on paper the accent is pale for a thin arc: its deeper shade, the one the light page draws edges in */
  :global([data-theme="light"]) .lit {
    stroke: var(--accent-edge);
  }
  /* a step not lit yet: a plain grey that reads on the page, so the ring's steps can be counted before any is lit */
  .unlit {
    stroke: var(--faint);
    opacity: 0.55;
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
  }
</style>
