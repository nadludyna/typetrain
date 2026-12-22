<script lang="ts">
  // A number with its unit; a dash while there is none. The main one is large and in the accent, its name in the row
  // above (ui/Band.svelte); a smaller one has its name under it.
  import { app } from "../core/state.svelte";

  let {
    value,
    unit = "",
    label,
    main = false,
    change = "",
    tone = "",
  }: {
    value: number | null;
    unit?: string;
    label: string;
    main?: boolean;
    /** how it changed lately, after its name, and the colour of that */
    change?: string;
    tone?: string;
  } = $props();
  const said = $derived(value === null ? "–" : value.toLocaleString(app.lang, { useGrouping: "min2" }));
</script>

{#snippet number(size: string)}{said}{#if unit}<small class="{unit === '%' ? 'ml-1' : 'ml-1.5'} {size} font-medium tracking-normal text-sub">{unit}</small>{/if}{/snippet}

{#if main}
  <b class="font-mono text-[72px] leading-[0.86] font-semibold tracking-[-0.05em] text-accent-text tabular-nums short:text-[56px] max-md:text-[56px]" aria-label="{label}: {said} {unit}"
    >{@render number("text-xl")}</b
  >
{:else}
  <span class="flex flex-col gap-1.5 short:gap-0.5">
    <b class="font-mono text-[30px] leading-none font-semibold tracking-[-0.04em] text-ink tabular-nums short:text-[22px]">{@render number("text-sm")}</b>
    <span class="leading-[18px] lowercase">{label}{#if change}<span class="whitespace-pre {tone}"> {change}</span>{/if}</span>
  </span>
{/if}
