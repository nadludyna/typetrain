<script lang="ts">
  // Progress: what the typist did, day by day. The line of the speed, under it each letter learnt and each level reached at
  // its day, and a calendar of the last year, brighter where more was typed. The numbers on top are of everything, and of one
  // day while the mouse is on it, in the chart or in the calendar; the left and right arrow keys go from day to day too.
  import { untrack } from "svelte";
  import { get, RETRY_MS } from "../core/api";
  import type { Overview } from "../core/api-types";
  import { VIEW_MS } from "../core/calm.svelte";
  import { noon } from "../core/days";
  import { keys } from "../core/route.svelte";
  import { app } from "../core/state.svelte";
  import { dated, T } from "../core/texts";
  import { board, Layer } from "../typing/boardState.svelte";
  import { dismiss, toast } from "../ui/messages.svelte";
  import Go from "../ui/Go.svelte";
  import { once } from "../ui/once";
  import Speed from "./progress/Speed.svelte";
  import Year from "./progress/Year.svelte";

  let asked = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  async function load() {
    clearTimeout(timer);
    const mine = ++asked;
    try {
      const got = await get<Overview>(`/api/overview?offset=${-new Date().getTimezoneOffset()}`);
      if (mine !== asked) return;
      app.overview = got;
      dismiss(T.server);
    } catch {
      if (mine !== asked) return;
      toast(T.server);
      timer = setTimeout(load, RETRY_MS);
    }
  }
  // the modes' stats change with a round saved late, one typed in another tab and a reset
  $effect(() => {
    void [app.learn, app.practice];
    untrack(load);
  });
  $effect(() => () => {
    asked = -1;
    clearTimeout(timer);
  });

  const days = $derived(app.overview?.days);
  let picked = $state(-1); // the day whose numbers are shown, -1 for all of them
  const day = $derived(days?.[picked]);
  const last = $derived(days?.at(-1));
  const minutes = $derived(Math.round(day ? day.minutes : (days ?? []).reduce((sum, d) => sum + d.minutes, 0)));

  const back = () => app.go(app.stage);
  // an Enter right after it was opened may belong to the round before
  const from = untrack(() => performance.now()) + VIEW_MS;
  keys((e) => {
    if (e.altKey || e.ctrlKey || e.metaKey || !days) return;
    if (!days.length) {
      if (e.key !== "Enter") return;
      e.preventDefault();
      if (!e.repeat && e.timeStamp >= from) back();
      return;
    }
    const by = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (by) {
      e.preventDefault();
      picked = picked < 0 ? days.length - 1 : Math.min(Math.max(picked + by, 0), days.length - 1);
    } else if (e.key === "Escape") {
      if (picked < 0) back();
      else picked = -1;
    }
  });

  board(Layer.screen, () => ({ shown: false })); // there is nothing to press
</script>

{#snippet number(n: number | string, unit: string)}
  <span class="number"><b>{n}</b> {unit}</span>
{/snippet}

{#if days && !days.length}
  <div class="none appear">
    <h2>{T.progress.none}</h2>
    <Go label={T.progress.start} go={once(back)} />
  </div>
{:else if days && last}
  <div class="place">
    <div class="progress appear">
      <div class="sum" role="status">
        <h2>{day ? dated(noon(day.date)) : T.progress.days(days.length)}</h2>
        <p>
          <span class="number">
            {#if minutes >= 60}<b>{Math.floor(minutes / 60)}</b> {T.progress.hours}{" "}{/if}{#if minutes % 60 || !minutes}<b>{minutes % 60}</b> {T.progress.minutes}{/if}
          </span>
          {@render number(Math.round((day ?? last).wpm), T.live.wpm)}
          {@render number(`${Math.round((day ?? last).accuracy)}%`, T.result.accuracy)}
        </p>
      </div>
      <div class="speed"><Speed {days} bind:picked /></div>
      <div class="year">
        <p class="span"><span class="whole">{T.progress.months(12)}</span><span class="half">{T.progress.months(6)}</span></p>
        <div class="tray"><Year {days} bind:picked /></div>
      </div>
    </div>
  </div>
{/if}

<style>
  .place {
    height: 100%;
    container-type: size;
  }
  .progress {
    display: flex;
    height: 100%;
    flex-direction: column;
    gap: 20px;
  }
  .sum {
    display: flex;
    flex: none;
    align-items: baseline;
    justify-content: space-between;
    gap: 24px;
  }
  h2 {
    font-size: calc(28px * var(--label));
    font-weight: 600;
    line-height: calc(40px * var(--label));
    letter-spacing: -0.02em;
    white-space: nowrap;
  }
  .sum p {
    display: flex;
    gap: 32px;
  }
  .number {
    color: var(--sub);
    font-size: calc(17px * var(--label));
    font-weight: 500;
    white-space: nowrap;
  }
  b {
    color: var(--ink);
    font-size: calc(25px * var(--label));
    font-weight: 600;
    font-variant-numeric: tabular-nums;
  }
  .speed {
    min-height: 0;
    flex: 1;
  }
  .year {
    flex: none;
  }
  .span {
    margin-bottom: 8px;
    color: var(--sub);
    font-size: calc(15px * var(--label));
    font-weight: 500;
    line-height: calc(20px * var(--label));
  }
  .half {
    display: none;
  }
  .none {
    display: flex;
    height: 100%;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 24px;
  }
  /* a narrow window: the numbers under the day */
  @container (max-width: 560px) {
    .sum {
      flex-direction: column;
      gap: 0;
    }
    .sum p {
      gap: 16px;
    }
    .number {
      font-size: 14px;
    }
    b {
      font-size: 20px;
    }
    /* the calendar has half a year there (Year.svelte) */
    .whole {
      display: none;
    }
    .half {
      display: inline;
    }
  }
  /* too low for both: the line has the place */
  @media (max-height: 33.99em) {
    .progress {
      gap: 12px;
    }
    .year {
      display: none;
    }
  }
</style>
