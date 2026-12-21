<script lang="ts">
  // A number with its unit beside it: the one the mode is about large, in the accent, its name in the row over it
  // (ui/Band.svelte); a lesser one with its name under it, or, in a short window, beside it.
  import type { Snippet } from "svelte";

  let { value, unit = "", label, main = false, note }: { value: number; unit?: string; label: string; main?: boolean; note?: Snippet } = $props();
</script>

{#snippet number(size: string)}{value}{#if unit}<small class="{unit === '%' ? 'ml-1' : 'ml-1.5'} {size} font-medium tracking-normal text-sub">{unit}</small>{/if}{/snippet}

{#if main}
  <b class="font-mono text-[96px] leading-[0.86] font-semibold tracking-[-0.05em] whitespace-nowrap text-accent-text tabular-nums short:text-[68px] max-md:text-[64px]" aria-label="{label}: {value} {unit}"
    >{@render number("text-xl")}</b
  >
{:else}
  <span class="flex flex-col gap-1.5 short:flex-row short:items-baseline short:gap-2">
    <b class="font-mono text-[30px] leading-none font-semibold tracking-[-0.04em] whitespace-nowrap text-ink tabular-nums short:text-[22px]">{@render number("text-sm")}</b>
    <span class="text-[15px] leading-[18px] font-medium whitespace-nowrap text-sub lowercase">{label}{#if note}{@render note()}{/if}</span>
  </span>
{/if}
