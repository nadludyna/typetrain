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
    /** fill: 0 to 1, how far a reached station is toward its mark (a Learn letter's accuracy toward mastery): under
     * 1 its dot is a ring in its colour, filled that far round; at 1 the ring closes into the dot */
    fill?: number;
  }
</script>

<script lang="ts">
  // The rail: the site's signature, over the text and in the stats. A thin line with stations (Basics' steps,
  // Learn's letters, Reinforce's word levels): the ones behind you filled, in their finger's colour where they have
  // one, or rings of it filling round where a station has a mark of its own to reach (Learn's letters); yours a
  // bigger dot ringed in the accent; the next an accent ring; the rest grey rings. The yellow run goes along the
  // line to your station and on toward the next, as far as you are toward opening it. Under it, one line: what
  // opens the next station, and on the right the count or the goal.
  import type { Snippet } from "svelte";
  import { tip } from "./tip";

  let {
    stations,
    here,
    run = 0,
    label,
    note,
    aside,
    noteTip,
    rounds = 0,
    quiet = false,
  }: {
    stations: Station[];
    here: number;
    /** run: 0 to 1, how far you are from your station toward the next */
    run?: number;
    label: string;
    note?: Snippet;
    aside?: Snippet;
    /** noteTip: the note said whole, as a tip over it and to a screen reader, where the note is only signs */
    noteTip?: string;
    /** rounds: the steps from your station to the next (Reinforce's rounds at the goal): a dot on the line for each
     * but the last, which is the station itself; the run fills them as it reaches them */
    rounds?: number;
    /** quiet: the note steps back while you type, as the page's edges do */
    quiet?: boolean;
  } = $props();

  const at = (i: number) => (stations.length < 2 ? 0 : i / (stations.length - 1));
  const ringed = (s: Station) => s.fill !== undefined && s.fill < 1;
  const reach = $derived(here < 0 ? 0 : at(here) + (here + 1 < stations.length ? (at(here + 1) - at(here)) * Math.min(1, Math.max(0, run)) : 0));
</script>

{#snippet station(s: Station)}
  <span class={s.picked ? "underline decoration-accent decoration-2 underline-offset-[5px]" : ""}>{s.label}</span>
  <i aria-hidden="true"
    >{#if ringed(s)}<svg viewBox="0 0 20 20" data-ring={s.fill}
        ><circle cx="10" cy="10" r="8" class="track" /><circle
          cx="10"
          cy="10"
          r="8"
          class="arc"
          pathLength="1"
          stroke-dasharray="{s.fill} 1"
          transform="rotate(-90 10 10)"
        /></svg
      >{/if}</i
  >
{/snippet}

<div class="flex w-full flex-col gap-2.5">
  <div class="relative h-[54px] max-md:h-[46px]" role="group" aria-label={label}>
    <div class="absolute inset-x-0 top-[31px] h-0.5 rounded-full bg-ghost max-md:top-[25px]"></div>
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
    <div class="flex min-h-5 items-baseline justify-between gap-5 font-mono text-sm font-medium text-sub {quiet ? 'calm away' : 'calm'}" data-rail-note>
      <span class="min-w-0"
        >{#if noteTip}<span aria-hidden="true" use:tip={noteTip}>{@render note?.()}</span><span class="sr-only">{noteTip}</span
          >{:else}{@render note?.()}{/if}</span
      >
      <span class="flex shrink-0 items-center gap-2">{@render aside?.()}</span>
    </div>
  {/if}
</div>

<style>
  .run {
    transition: scale 150ms var(--ease);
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
  /* a station reached wears its finger's colour; on paper the same hue at the lit keys' lightness, so a letter reads */
  .finger {
    color: var(--finger);
  }
  :global([data-theme="light"]) .finger {
    color: oklch(from var(--finger) 0.48 c h);
  }
  .finger i {
    background: var(--finger);
  }
  /* on paper a finger's full colour is a pastel that fades into it: the dot a step deeper, as the letter over it */
  :global([data-theme="light"]) .finger i {
    background: oklch(from var(--finger) 0.62 c h);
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
  /* a station under its mark: a ring on the page's colour, its colour drawn round as far as it has come */
  .st.ringed i {
    background: var(--paper);
  }
  .st.ringed:not(.here) i {
    box-shadow: none;
  }
  .st i svg {
    display: block;
    width: 100%;
    height: 100%;
    fill: none;
    stroke-width: 4;
  }
  /* the ring's way round in a faint tint of its colour: an open letter at 0 is its own, not a station not reached */
  .track {
    stroke: color-mix(in oklab, var(--finger, var(--color-accent)) 50%, var(--paper));
  }
  .arc {
    stroke: var(--finger, var(--color-accent));
  }
  @media (max-width: 767px) {
    .st {
      gap: 6px;
      padding: 0 1px;
      font-size: 12px;
      line-height: 15px;
    }
  }
</style>
