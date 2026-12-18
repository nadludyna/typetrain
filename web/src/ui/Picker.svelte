<script lang="ts" generics="T extends string | number">
  // A choice from many, in place: the value shown as a chip and stepped through
  // with the mouse wheel over it, the arrows beside it or the arrow keys. No list
  // drops open over the page. With children it shows them instead of the
  // label chip (Learn's ring), keeping the arrows beside them.
  import type { Snippet } from "svelte";
  import { T } from "../core/texts.svelte";
  import { wheel } from "./wheel";

  interface Option {
    value: T;
    label: string;
    /** what this choice means, shown on the picker while it is the one chosen */
    tip?: string;
  }
  let {
    label,
    options,
    value,
    pick,
    children,
    big = false,
    quiet = false,
    count = false,
  }: {
    label: string;
    options: Option[];
    value: T;
    pick: (v: T) => void;
    children?: Snippet;
    big?: boolean;
    /** quiet: words in a line of text, the chip showing only under the mouse */
    quiet?: boolean;
    /** count: a quiet picker in the round's count slot, at the count's size, so the digits keep their size when it
     * turns into the countdown */
    count?: boolean;
  } = $props();

  const at = $derived(Math.max(0, options.findIndex((o) => o.value === value)));

  function step(by: number) {
    const o = options[Math.min(options.length - 1, Math.max(0, at + by))];
    if (o && o.value !== value) pick(o.value);
  }

  const arrow = "grid h-[13px] w-4 place-items-center text-dim hover:text-ink disabled:opacity-30";
  import { tip } from "./tip";
</script>

<span
  use:wheel={step}
  role="spinbutton"
  tabindex="0"
  aria-label={label}
  aria-valuenow={at}
  aria-valuemin={0}
  aria-valuemax={options.length - 1}
  aria-valuetext={options[at]?.label}
  use:tip={options[at]?.tip}
  class="inline-flex cursor-ns-resize items-center gap-1 {children
    ? ''
    : `rounded-lg pr-1 font-mono font-semibold whitespace-nowrap text-ink hover:text-accent-text ${quiet ? `relative -my-1 h-7 px-1.5 ${count ? 'text-lg' : 'text-[14px]'} hover:bg-raised focus-visible:bg-raised [&>span:last-child]:absolute [&>span:last-child]:left-full [&>span:last-child]:opacity-0 hover:[&>span:last-child]:opacity-100 focus-visible:[&>span:last-child]:opacity-100` : big ? 'h-10 bg-raised pl-3 text-[17px] max-md:h-[30px] max-md:pl-2.5 max-md:text-[14px]' : 'h-[30px] bg-raised pl-2.5 text-[14px]'}`}"
  onkeydown={(e) => {
    if (e.key === "ArrowUp" || e.key === "ArrowRight") step(1);
    else if (e.key === "ArrowDown" || e.key === "ArrowLeft") step(-1);
    else return;
    e.preventDefault();
  }}
>
  {#if children}{@render children()}{:else}{#key at}<span class="tick">{options[at]?.label}</span>{/key}{/if}
  <span class="flex flex-col">
    <button type="button" tabindex="-1" aria-label={T.picker.next} class={arrow} disabled={at >= options.length - 1} onclick={() => step(1)}
      ><svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" aria-hidden="true"
        ><path d="M6 15l6-6 6 6" /></svg
      ></button
    >
    <button type="button" tabindex="-1" aria-label={T.picker.back} class={arrow} disabled={at <= 0} onclick={() => step(-1)}
      ><svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" aria-hidden="true"
        ><path d="M6 9l6 6 6-6" /></svg
      ></button
    >
  </span>
</span>
