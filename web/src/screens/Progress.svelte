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
        <div class="top">
          <div class="of" role="group" aria-label={T.nav.progress}>
            {#each STAGES as stage (stage)}
              <button type="button" class={{ on: stage === of }} aria-pressed={stage === of} disabled={!all?.[stage].length} onclick={() => ((chosen = stage), (picked = -1))}>{T.nav[stage]}</button>
            {/each}
          </div>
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
  /* one row over the line: the switch, and the numbers of all the days, as large as they have room for. Too narrow for
     both, the numbers are under it. They end where the line and the calendar do */
  .top {
    --word: max(var(--note), min(var(--say) * var(--label), 2.33cqw));
    --figure: max(var(--say), min(var(--name) * var(--label), 3.25cqw));
    display: flex;
    flex: none;
    flex-wrap: wrap;
    align-items: center;
    margin-bottom: clamp(0px, 1.2cqh, 8px);
    gap: 8px 12px;
    line-height: 1.2;
  }
  p {
    display: flex;
    flex-wrap: wrap;
    max-width: calc(100% - 48px);
    margin-inline: auto 24px;
    gap: 0 clamp(14px, 3.7cqw, 32px);
  }
  /* the corner of the frame itself, in two halves, the chosen one filled */
  .of {
    display: grid;
    flex: none;
    overflow: hidden;
    border: solid var(--ghost);
    border-width: 0 1px 1px 0;
    border-radius: var(--corner) 0 16px;
    margin-right: auto;
    grid-template-columns: 1fr 1fr;
  }
  :global(:root[data-theme="light"]) .of {
    border-color: transparent;
    background: color-mix(in srgb, var(--ink) 4%, var(--tray));
  }
  button {
    height: clamp(40px, 9cqh, 60px);
    padding: 0 clamp(12px, 2.2cqw, 20px);
    color: var(--sub);
    font-size: calc(var(--note) * var(--label));
    font-weight: 500;
    outline-offset: -4px; /* the corner would cut it off */
    transition: color 130ms var(--ease);
  }
  button:is(.on, :hover:not(:disabled)) {
    color: var(--ink);
  }
  button.on {
    background: color-mix(in srgb, var(--ink) 11%, var(--tray));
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
