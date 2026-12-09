<script lang="ts" generics="V extends string | number | boolean">
  // A choice of two to four, all in sight: the options side by side on a track of the page's paper, the chosen
  // one on a ghost segment; quiet, the words alone in a line of text, the chosen one in ink and underlined in the accent, as a picked letter
  // on a rail is: brightness alone is easy to miss. The mouse wheel over it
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
    quiet = false,
  }: { label: string; options: Option[]; value: V; pick: (v: V) => void; quiet?: boolean } = $props();

  function step(by: 1 | -1) {
    const at = options.findIndex((o) => o.value === value);
    const o = options[Math.min(options.length - 1, Math.max(0, at + by))];
    if (o && o.value !== value) pick(o.value);
  }
</script>

<div role="group" aria-label={label} use:wheel={step} class="flex {quiet ? '-mx-1.5' : 'rounded-[9px] bg-paper p-[3px]'}">
  {#each options as o (o.label)}
    {@const on = o.value === value}
    <button
      type="button"
      class="rounded-[7px] font-mono text-[14px] font-medium whitespace-nowrap lowercase {quiet
        ? `h-7 px-1.5 ${on ? 'text-ink underline decoration-accent decoration-2 underline-offset-[5px]' : 'text-faint hover:text-sub'}`
        : `h-[30px] px-3 ${on ? 'bg-ghost text-ink' : 'text-sub hover:text-ink'}`}"
      aria-pressed={on}
      use:tip={o.tip}
      onclick={() => pick(o.value)}>{o.label}</button
    >
  {/each}
</div>
