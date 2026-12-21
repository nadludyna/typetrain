<script lang="ts">
  // A number with its unit beside it and its name under it: the one the mode is about large, in the accent.
  import type { Snippet } from "svelte";

  let { value, unit = "", label, main = false, note }: { value: number; unit?: string; label: string; main?: boolean; note?: Snippet } = $props();
</script>

<span class="flex flex-col {main ? 'gap-2' : 'gap-1.5'}">
  <b
    class="font-mono leading-none font-semibold tracking-[-0.04em] whitespace-nowrap tabular-nums {main
      ? 'text-[96px] text-accent-text short:text-[72px] max-md:text-[64px]'
      : 'text-[34px] text-ink'}"
    >{value}{#if unit}<small class="{unit === '%' ? 'ml-1' : 'ml-1.5'} {main ? 'text-xl' : 'text-sm'} font-medium tracking-normal text-sub">{unit}</small>{/if}</b
  >
  <span class="text-[15px] font-medium whitespace-nowrap text-sub lowercase">{label}{#if note}{@render note()}{/if}</span>
</span>
