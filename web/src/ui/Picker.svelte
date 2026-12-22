<script lang="ts" generics="T extends string | number">
  // A choice from many without a dropdown: the value as a key, with an arrow on each side to the value before and after
  // it. The arrow keys and the mouse wheel change it too.
  import { T } from "../core/texts.svelte";
  import { tip } from "./tip";
  import { wheel } from "./wheel";

  interface Option {
    value: T;
    label: string;
  }
  let {
    label,
    options,
    value,
    pick,
    note = "",
    progress,
    accent = false,
    invite = false,
  }: {
    label: string;
    options: Option[];
    value: T;
    pick: (v: T) => void;
    /** what the choice does, in the tip */
    note?: string;
    /** rounds done of the rounds needed until the value changes by itself, drawn as the space bar draws its count */
    progress?: { n: number; of: number };
    /** the last round changed the value */
    accent?: boolean;
    /** the next value is recommended: its arrow is in the accent (the note says why) */
    invite?: boolean;
  } = $props();

  const at = $derived(Math.max(0, options.findIndex((o) => o.value === value)));

  function step(by: number) {
    const o = options[Math.min(options.length - 1, Math.max(0, at + by))];
    if (o && o.value !== value) pick(o.value);
  }

  // 24 px wide to click; the negative margin keeps it slim to look at
  const arrow = "-mx-[3px] grid h-full w-6 place-items-center rounded-md hover:text-ink disabled:opacity-30";
</script>

{#snippet button(by: 1 | -1, name: string, d: string, tone: string)}
  <button type="button" tabindex="-1" aria-label={name} class="{arrow} {tone}" disabled={!options[at + by]} onclick={() => step(by)}
    ><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"
      ><path {d} /></svg
    ></button
  >
{/snippet}

<span
  use:wheel={step}
  role="spinbutton"
  tabindex="0"
  aria-label={note ? `${label}. ${note}` : label}
  aria-valuenow={at}
  aria-valuemin={0}
  aria-valuemax={options.length - 1}
  aria-valuetext={options[at]?.label}
  use:tip={note}
  class="tray cursor-ns-resize whitespace-nowrap"
  onkeydown={(e) => {
    if (e.key === "ArrowUp" || e.key === "ArrowRight") step(1);
    else if (e.key === "ArrowDown" || e.key === "ArrowLeft") step(-1);
    else return;
    e.preventDefault();
  }}
>
  {@render button(-1, T.picker.back, "M15 6l-6 6 6 6", "text-dim")}
  <span class="chosen relative grid h-full place-items-center rounded-[7px] px-1.5 font-ui text-[14px] tabular-nums leading-none font-medium {accent ? 'text-accent-text' : ''}">
    <!-- the widest value sets the width, so the arrows stay under the pointer while it steps -->
    <span class="invisible [grid-area:1/1]" aria-hidden="true">{options.reduce((a, o) => (o.label.length > a.length ? o.label : a), "")}</span>
    {#key at}<span class="tick [grid-area:1/1]">{options[at]?.label}</span>{/key}
    {#if progress}
      <span class="absolute inset-x-1.5 bottom-px flex gap-0.5" data-progress={`${progress.n}/${progress.of}`} aria-hidden="true">
        {#each { length: progress.of }, i (i)}<i class="h-0.5 flex-1 rounded-full {i < progress.n ? 'bg-(--mark)' : 'bg-ghost'}"></i>{/each}
      </span>
    {/if}
  </span>
  {@render button(1, T.picker.next, "M9 6l6 6-6 6", invite ? "text-accent-text" : "text-dim")}
</span>
