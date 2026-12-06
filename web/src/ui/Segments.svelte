<script lang="ts" generics="T extends string | number">
  // A row of buttons read as one switch: the chosen one stands on a tint of the
  // group's colour, which slides to it (ui/pill.ts). The wheel over it steps to the next or the one before.
  import { wheel } from "./wheel";
  interface Option {
    value: T;
    label: string;
    tip?: string;
  }
  let {
    label,
    options,
    value,
    pick,
    color = "var(--accent-text)", // deeper on paper, so the chosen option reads in both themes
    mono = false,
    big = false,
  }: { label: string; options: Option[]; value: T; pick: (v: T) => void; color?: string; mono?: boolean; big?: boolean } = $props();

  function step(by: 1 | -1) {
    const at = options.findIndex((o) => o.value === value);
    const o = options[Math.min(options.length - 1, Math.max(0, at + by))];
    if (o && o.value !== value) pick(o.value);
  }
  import { pill } from "./pill";
  import { tip } from "./tip";
</script>

<div class="relative flex flex-wrap gap-[3px]" role="group" aria-label={label} use:wheel={step}>
  <span
    use:pill={`${value} ${options.map((o) => o.label).join()}`}
    class="absolute origin-top-left rounded-lg"
    style:background="color-mix(in srgb, {color} 14%, transparent)"
    style:box-shadow="inset 0 0 0 1px color-mix(in srgb, {color} 34%, transparent)"
  ></span>
  {#each options as o (o.value)}
    {@const on = o.value === value}
    <button
      type="button"
      class="relative rounded-lg font-semibold whitespace-nowrap {big ? 'h-9 text-[15px] max-md:h-[30px] max-md:text-sm' : 'h-[30px] text-sm'} {mono ? 'px-1.5 font-mono text-[13px]' : 'px-2'} {on
        ? ''
        : 'text-sub hover:text-ink'}"
      style:color={on ? color : undefined}
      aria-pressed={on}
      use:tip={o.tip}
      onclick={() => pick(o.value)}>{o.label}</button
    >
  {/each}
</div>
