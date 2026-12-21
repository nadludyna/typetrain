<script lang="ts" generics="T extends string | number">
  // A choice from many without a dropdown: a chip with the value, changed with the mouse wheel, its two arrows or the
  // arrow keys.
  import { T } from "../core/texts.svelte";
  import { tip } from "./tip";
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
    count = false,
    invite = false,
  }: {
    label: string;
    options: Option[];
    value: T;
    pick: (v: T) => void;
    /** count: in the round's count slot, plain digits at the count's size, so they keep their size when it turns into
     * the countdown; the chip and its arrows show only under the mouse */
    count?: boolean;
    /** the next value is recommended: its arrow is in the accent (the option's tip says why) */
    invite?: boolean;
  } = $props();

  const at = $derived(Math.max(0, options.findIndex((o) => o.value === value)));

  function step(by: number) {
    const o = options[Math.min(options.length - 1, Math.max(0, at + by))];
    if (o && o.value !== value) pick(o.value);
  }

  const arrow = "grid h-[13px] w-4 place-items-center hover:text-ink disabled:opacity-30";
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
  class="inline-flex cursor-ns-resize items-center gap-1 rounded-lg pr-1 font-mono whitespace-nowrap text-ink {count
    ? `ctl relative -my-1 h-7 px-1.5 text-lg font-semibold focus-visible:bg-surface [&>span:last-child]:absolute [&>span:last-child]:left-full [&>span:last-child]:opacity-0 hover:[&>span:last-child]:opacity-100 focus-visible:[&>span:last-child]:opacity-100`
    : 'chosen h-7 pl-2.5 text-[14px] font-medium max-md:pl-1.5'}"
  onkeydown={(e) => {
    if (e.key === "ArrowUp" || e.key === "ArrowRight") step(1);
    else if (e.key === "ArrowDown" || e.key === "ArrowLeft") step(-1);
    else return;
    e.preventDefault();
  }}
>
  {#key at}<span class="tick">{options[at]?.label}</span>{/key}
  <span class="flex flex-col">
    <button type="button" tabindex="-1" aria-label={T.picker.next} class="{arrow} {invite ? 'text-accent-text' : 'text-dim'}" disabled={at >= options.length - 1} onclick={() => step(1)}
      ><svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" aria-hidden="true"
        ><path d="M6 15l6-6 6 6" /></svg
      ></button
    >
    <button type="button" tabindex="-1" aria-label={T.picker.back} class="{arrow} text-dim" disabled={at <= 0} onclick={() => step(-1)}
      ><svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" aria-hidden="true"
        ><path d="M6 9l6 6 6-6" /></svg
      ></button
    >
  </span>
</span>
