<script lang="ts">
  // The last year as a calendar: a column for a week, a small key for a day, the brighter the more was typed.
  import type { Day } from "../../core/api-types";
  import { noon, shade, year } from "../../core/days";
  import { monthOf, T } from "../../core/texts";

  let { days, picked = $bindable() }: { days: Day[]; /** the day looked at, -1 for none */ picked: number } = $props();

  const cells = year(new Date());
  const nth = $derived(new Map(days.map((d, i) => [d.date, i])));
  const over = (e: PointerEvent) => {
    const date = e.target instanceof HTMLElement ? e.target.dataset.date : undefined;
    picked = nth.get(date ?? "") ?? -1;
  };
</script>

<div class="year" role="img" aria-label={T.progress.year} onpointerover={over} onpointerleave={() => (picked = -1)}>
  {#each cells as { date, week, weekday, month } (date)}
    {const day = $derived(nth.get(date) ?? -1)}
    {#if month && week < 51}<span class={["month", { old: week < 27 }]} style:grid-column={week + 1}>{monthOf(noon(date))}</span>{/if}
    <i
      class={["day", `of-${shade(days[day]?.minutes ?? 0)}`, { old: week < 27, picked: day >= 0 && day === picked }]}
      style:grid-area="{weekday + 2} / {week + 1}"
      data-date={date}
    ></i>
  {/each}
</div>

<style>
  .year {
    display: grid;
    padding: 14px 18px 18px;
    grid-template-columns: repeat(53, minmax(0, 1fr));
    grid-template-rows: calc(24px * var(--label));
  }
  .month {
    grid-row: 1;
    width: 0;
    color: var(--sub);
    font-size: calc(14px * var(--label));
    font-weight: 500;
    line-height: calc(18px * var(--label));
    white-space: nowrap;
  }
  /* the gap belongs to the day, so the mouse is always on one */
  .day {
    aspect-ratio: 1;
    border: 1.5px solid transparent;
    border-radius: 5px;
    background: var(--heat) padding-box;
  }
  .of-0 {
    --heat: color-mix(in oklab, var(--ink) 10%, var(--tray)); /* an empty day is seen too */
  }
  .of-1 {
    --heat: color-mix(in oklab, var(--good-round) 40%, var(--well));
  }
  .of-2 {
    --heat: color-mix(in oklab, var(--good-round) 59%, var(--well));
  }
  .of-3 {
    --heat: color-mix(in oklab, var(--good-round) 79%, var(--well));
  }
  .of-4 {
    --heat: var(--good-round);
  }
  /* on white the palest are lost */
  :global(:root[data-theme="light"]) .of-1 {
    --heat: color-mix(in oklab, var(--good-round) 48%, var(--well));
  }
  :global(:root[data-theme="light"]) .of-2 {
    --heat: color-mix(in oklab, var(--good-round) 66%, var(--well));
  }
  :global(:root[data-theme="light"]) .of-3 {
    --heat: color-mix(in oklab, var(--good-round) 84%, var(--well));
  }
  .picked {
    border-color: var(--ink);
  }
  /* a narrow window: the last half a year */
  @container (max-width: 560px) {
    .year {
      grid-template-columns: repeat(27, 0) repeat(26, minmax(0, 1fr));
    }
    .old {
      display: none;
    }
  }
  @media (forced-colors: active) {
    .day {
      forced-color-adjust: none;
    }
  }
</style>
