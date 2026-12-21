<script lang="ts" generics="V extends string | number | boolean">
  // A choice of two to four, all visible, the chosen one drawn as a key like the open mode in the header. The mouse
  // wheel steps through them. More options need a Picker.
  import { tip } from "./tip";
  import { wheel } from "./wheel";

  interface Option {
    value: V;
    label: string;
    /** what this choice means, said when the pointer rests on it */
    tip?: string;
    /** a text colour, to mark the option */
    tone?: string;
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
      class="h-7 rounded-lg px-2.5 font-mono max-md:px-1.5 text-[14px] font-medium whitespace-nowrap lowercase {on ? 'chosen' : 'ctl text-faint'} {o.tone ?? ''}"
      aria-pressed={on}
      use:tip={o.tip}
      onclick={() => pick(o.value)}>{o.label}</button
    >
  {/each}
</div>
