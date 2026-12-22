<script lang="ts">
  // A number with its unit; a dash while there is none. The main one is large and in the accent, its name in the row
  // above (ui/Band.svelte); a smaller one has its name under it. One with a tip takes the focus, to show it.
  import { app } from "../core/state.svelte";
  import { tip as hint } from "./tip";

  let {
    value,
    unit = "",
    label,
    main = false,
    change = "",
    tone = "",
    tip,
  }: {
    value: number | null;
    unit?: string;
    label: string;
    main?: boolean;
    /** how it changed lately, after its name, and the colour of that */
    change?: string;
    tone?: string;
    /** what is counted, for a name that does not say it */
    tip?: string;
  } = $props();
  const said = $derived(value === null ? "–" : value.toLocaleString(app.lang, { useGrouping: "min2" }));
  const name = $derived(`${label}: ${said} ${unit}`.trim());
</script>

{#snippet number(size: string)}{said}{#if unit && value !== null}<small class="{unit === '%' ? 'ml-1' : 'ml-1.5'} {size} font-medium tracking-normal text-sub">{unit}</small>{/if}{/snippet}

{#if main}
  <b class="font-mono text-[72px] leading-[0.86] font-semibold tracking-[-0.05em] tabular-nums short:text-[56px] max-md:text-[56px] {value === null ? 'text-sub' : 'text-accent-text'}" role="img" aria-label={name}
    >{@render number("text-xl")}</b
  >
{:else}
  <!-- svelte-ignore a11y_no_noninteractive_tabindex (it takes the focus to show its tip) -->
  <span class="flex flex-col gap-1.5 rounded-sm outline-offset-4 short:gap-0.5" role={tip && "img"} aria-label={tip && name} tabindex={tip ? 0 : undefined} use:hint={tip}>
    <b class="font-mono text-[30px] leading-none font-semibold tracking-[-0.04em] text-ink tabular-nums short:text-[22px]">{@render number("text-sm")}</b>
    <span class="leading-[18px] lowercase">{label}{#if change}{" "}<span class={tone}>{change}</span>{/if}</span>
  </span>
{/if}
