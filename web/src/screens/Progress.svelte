<script lang="ts">
  // Progress: what the typist did in Learn or in Reinforce, day by day; its two tabs choose which, and the whole screen is of it.
  // The line of the speed, under it each letter learnt or each level reached at its day, and a calendar of the last year,
  // brighter where more was typed. The numbers on top are of all its days. Those of one day stand beside the pointer, in the
  // chart or in the calendar; the left and right arrow keys go from day to day too.
  import { untrack } from "svelte";
  import { get, RETRY_MS } from "../core/api";
  import type { Overview } from "../core/api-types";
  import { VIEW_MS } from "../core/calm.svelte";
  import { overall } from "../core/days";
  import { keys } from "../core/route.svelte";
  import { app } from "../core/state.svelte";
  import { T } from "../core/texts";
  import { whole } from "../modes/look";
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

  const STAGES = ["learn", "practice"] as const;
  const all = $derived(app.overview);
  // the one the typist is in, unless nothing was typed there yet
  const at = $derived(app.stage === "practice" ? "practice" : "learn");
  const other = $derived(at === "learn" ? "practice" : "learn");
  let chosen = $state<(typeof STAGES)[number]>();
  const of = $derived(chosen && all?.[chosen].length ? chosen : all?.[at].length ? at : other);
  const days = $derived(all?.[of]);
  let picked = $state(-1); // the day looked at, -1 for none
  let inYear = $state(false); // in the calendar, not in the chart
  const sum = $derived(overall(days ?? []));
  const minutes = $derived(Math.max(1, Math.round(sum.minutes)));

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
      inYear = false;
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
    <Go go={once(back)} />
  </div>
{:else if days}
  <div class="place">
    <div class="progress appear">
      <div class="speed tray">
        <div class="of" role="group" aria-label={T.nav.progress}>
          {#each STAGES as stage (stage)}
            <button type="button" class={{ on: stage === of }} aria-pressed={stage === of} disabled={!all?.[stage].length} onclick={() => ((chosen = stage), (picked = -1))}>{T.nav[stage]}</button>
          {/each}
        </div>
        <div class="sum">
          <h2 class="what">{T.progress.overall}</h2>
        <p>
          {@render number(days.length, T.progress.days(days.length))}
          <span class="number">
            {#if minutes >= 60}<b>{Math.floor(minutes / 60)}</b> {T.progress.hours}{" "}{/if}{#if minutes % 60}<b>{minutes % 60}</b> {T.progress.minutes}{/if}
          </span>
          {@render number(whole(sum.wpm), T.live.wpm)}
          {@render number(`${whole(sum.accuracy)}%`, T.result.accuracy)}
        </p>
        </div>
        <div class="chart">{#key of}<Speed {days} bind:picked card={!inYear} />{/key}</div>
      </div>
      <div class="year tray"><Year {days} bind:picked bind:over={inYear} /></div>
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
    gap: 16px;
  }
  /* the numbers stand evenly from edge to edge, their name over the middle of them, as large as they have room for */
  .sum {
    --word: max(var(--note), min(var(--say) * var(--label), 2.33cqw));
    --figure: max(var(--say), min(var(--name) * var(--label), 3.25cqw));
    flex: none;
    padding: clamp(4px, 2cqh, 16px) 40px clamp(4px, 2.8cqh, 22px);
    line-height: 1.2;
  }
  .sum p {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    gap: 0 calc(var(--figure) * 0.85);
  }
  .what {
    margin-bottom: clamp(2px, 1.6cqh, 12px);
    color: var(--ink);
    font-size: calc(var(--say) * var(--label));
    font-weight: 600;
    text-align: center;
  }
  /* two tabs that hang from the upper edge of the chart's frame: the open one is drawn in one line with it, and has
     no edge in the light theme, as the frame has none */
  .of {
    display: flex;
    flex: none;
    gap: 4px;
    padding: 0 28px;
  }
  button {
    --round: 12px;
    position: relative;
    padding: 8px 20px;
    border: 1px solid transparent;
    border-top: 0;
    border-radius: 0 0 var(--round) var(--round);
    color: var(--faint);
    font-size: calc(var(--say) * var(--label));
    font-weight: 600;
    line-height: 1.3;
    transition: color 130ms var(--ease);
  }
  button:is(.on, :hover:not(:disabled)) {
    color: var(--ink);
  }
  button.on {
    --fill: color-mix(in srgb, var(--ink) 7%, var(--tray));
    --edge: var(--ghost);
    border-color: var(--edge);
    background: var(--fill);
  }
  :global(:root[data-theme="light"]) button.on {
    --edge: var(--fill);
  }
  /* the edge goes down into the tab and up from it in a curve */
  button.on::before,
  button.on::after {
    content: "";
    position: absolute;
    top: 0;
    width: var(--round);
    height: var(--round);
    background: radial-gradient(
      circle at var(--at),
      transparent calc(var(--round) - 1.25px),
      var(--edge) calc(var(--round) - 0.75px) calc(var(--round) - 0.25px),
      var(--fill) calc(var(--round) + 0.25px)
    );
  }
  button.on::before {
    --at: 0 100%;
    right: 100%;
  }
  button.on::after {
    --at: 100% 100%;
    left: 100%;
  }
  button:disabled {
    opacity: 0.45;
  }
  @media (forced-colors: active) {
    .of {
      outline: 1px solid CanvasText;
    }
    button.on {
      outline: 3px solid Highlight;
      color: CanvasText;
    }
    button.on::before,
    button.on::after {
      display: none;
    }
  }
  .none h2 {
    font-size: calc(var(--name) * var(--label));
    font-weight: 600;
    line-height: calc(40px * var(--label));
    letter-spacing: -0.02em;
    white-space: nowrap;
  }
  .number {
    color: var(--sub);
    font-size: var(--word);
    font-weight: 500;
    white-space: nowrap;
  }
  b {
    color: var(--ink);
    font-size: var(--figure);
    font-weight: 600;
    font-variant-numeric: tabular-nums;
  }
  .speed {
    display: flex;
    min-height: 0;
    flex: 1;
    flex-direction: column;
  }
  .chart {
    min-height: 0;
    flex: 1;
  }
  .year {
    flex: none;
  }
  .none {
    display: flex;
    height: 100%;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 24px;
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
