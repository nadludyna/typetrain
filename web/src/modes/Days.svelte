<script lang="ts">
  // The typist's speed day by day, a line that ends at the number beside it: the newest day's. Pointing at a day tells its
  // date and its speed.
  import { app } from "../core/state.svelte";
  import { T } from "../core/texts.svelte";
  import { tip } from "../ui/tip";
  import { type Day, heights } from "./days";
  import { whole } from "./look";

  let { days }: { days: Day[] } = $props();

  const thisYear = new Date().getFullYear();
  const date = (d: Day | undefined) =>
    d?.at.toLocaleDateString(app.lang, {
      day: "numeric",
      month: "short",
      year: d.at.getFullYear() === thisYear ? undefined : "numeric",
    }) ?? "";
  const said = (d: Day | undefined) => (d ? `${date(d)} ${whole(d.wpm)} ${T.live.wpm}` : "");

  const high = $derived(heights(days));
  const path = $derived(high.map((h, n) => `${n ? "L" : "M"}${n + 0.5} ${(1 - h).toFixed(3)}`).join(" "));
</script>

<span class="date">{date(days[0])}</span>
<div class="days" role="img" aria-label="{T.result.speed}: {said(days[0])}, {said(days.at(-1))}" style:--n={days.length} data-days>
  <svg viewBox="0 0 {days.length} 1" preserveAspectRatio="none" fill="none" aria-hidden="true"><path d={path} vector-effect="non-scaling-stroke" /></svg>
  {#each days as d, n (n)}
    <span class={["day", { newest: n === days.length - 1 }]} {@attach tip(() => said(d))}><i style:top="{(1 - (high[n] ?? 0)) * 100}%"></i></span>
  {/each}
</div>
<span class="date">{date(days.at(-1))}</span>

<style>
  .date {
    flex: none;
    color: var(--faint);
    font-size: 13px;
    font-weight: 500;
    white-space: nowrap;
  }
  .days {
    position: relative;
    display: flex;
    max-width: calc(var(--n) * 60px);
    flex: 1;
    min-width: 0;
    height: calc(var(--digits) * 0.74); /* as high as the numbers beside it, and on their line */
  }
  svg {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    overflow: visible;
    stroke: var(--accent-line);
    stroke-width: 2.5;
    stroke-linecap: round;
    stroke-linejoin: round;
    animation: draw 700ms var(--ease) backwards;
  }
  @keyframes draw {
    from {
      clip-path: inset(-6px 100% -6px 0);
    }
    to {
      clip-path: inset(-6px -6px -6px 0);
    }
  }
  /* as wide as its share and higher than the line, so the pointer finds one of them everywhere along it */
  .day {
    position: relative;
    flex: 1;
    margin-block: -4px;
    border-block: 4px solid transparent;
  }
  .day i {
    position: absolute;
    left: 50%;
    width: 10px;
    height: 10px;
    border-radius: 50%;
    background: var(--accent-line);
    opacity: 0;
    translate: -50% -50%;
  }
  .day:is(.newest, :hover) i {
    opacity: 1;
  }
  @media (forced-colors: active) {
    svg {
      stroke: CanvasText;
    }
    .day i {
      forced-color-adjust: none;
      background: CanvasText;
    }
  }
</style>
