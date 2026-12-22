<script lang="ts" generics="V extends string | number">
  // A choice of two to four, all visible on one tray, the chosen one drawn as a key. The mouse wheel steps through
  // them. More options need a Picker.
  import { tip } from "./tip";
  import { wheel } from "./wheel";

  interface Option {
    value: V;
    label: string;
    /** the name for a screen reader, where the label is a sign */
    name?: string;
    /** what this choice means, in its tip */
    tip?: string;
    /** a class that marks the option: a text colour, or `changed` (app.css, chosen) */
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

<div role="group" aria-label={label} use:wheel={step} class="tray">
  {#each options as o (o.value)}
    {@const on = o.value === value}
    <button
      type="button"
      class="h-full min-w-7 rounded-[7px] px-1.5 font-ui text-[14px] leading-none font-medium whitespace-nowrap {on ? 'chosen' : 'ctl text-sub'} {o.tone ?? ''}"
      aria-label={o.name}
      aria-pressed={on}
      use:tip={o.tip}
      onclick={() => pick(o.value)}>{o.label}</button
    >
  {/each}
</div>
