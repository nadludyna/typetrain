<script lang="ts" generics="V extends string | number | boolean">
  // A choice of two to four, all in sight: the options side by side as words, the chosen one in ink on a ghost
  // segment, drawn as the header's modes are, so every switch on the page looks one way. The mouse wheel over it
  // steps through them (more options take a Picker).
  import { tip } from "./tip";
  import { wheel } from "./wheel";

  interface Option {
    value: V;
    label: string;
    /** what this choice means, said when the pointer rests on it */
    tip?: string;
  }
  let {
    label,
    options,
    value,
    pick,
  }: { label: string; options: Option[]; value: V; pick: (v: V) => void } = $props();

  function step(by: 1 | -1) {
    const at = options.findIndex((o) => o.value === value);
    const o = options[Math.min(options.length - 1, Math.max(0, at + by))];
    if (o && o.value !== value) pick(o.value);
  }
</script>

<div role="group" aria-label={label} use:wheel={step} class="flex gap-1 max-md:gap-0">
  {#each options as o (o.label)}
    {@const on = o.value === value}
    <button
      type="button"
      class="h-7 rounded-lg px-2.5 font-mono max-md:px-1.5 text-[14px] font-medium whitespace-nowrap lowercase {on ? 'bg-ghost text-ink' : 'ctl text-faint'}"
      aria-pressed={on}
      use:tip={o.tip}
      onclick={() => pick(o.value)}>{o.label}</button
    >
  {/each}
</div>
