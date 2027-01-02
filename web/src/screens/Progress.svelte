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

{#snippet total(name: string, n: number | string, unit = "", more = 0, unit2 = "")}
  <div>
    <dt>{name}</dt>
    <dd><b>{n}</b>{#if unit}{" "}{unit}{/if}{#if more}{" "}<b>{more}</b> {unit2}{/if}</dd>
  </div>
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
        <div class="head">
          <div class="of" role="group" aria-label={T.nav.progress}>
            {#each STAGES as stage (stage)}
              <button type="button" class={{ on: stage === of }} aria-pressed={stage === of} disabled={!all?.[stage].length} onclick={() => ((chosen = stage), (picked = -1))}>{T.nav[stage]}</button>
            {/each}
          </div>
          <dl>
            {@render total(T.progress.days, days.length)}
            {#if minutes < 60}
              {@render total(T.progress.time, minutes, T.progress.minutes)}
            {:else}
              {@render total(T.progress.time, Math.floor(minutes / 60), T.progress.hours, minutes % 60, T.progress.minutes)}
            {/if}
            {@render total(T.progress.wpm, whole(sum.wpm), T.live.wpm)}
            {@render total(T.progress.accuracy, `${whole(sum.accuracy)}%`)}
          </dl>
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
  /* The row on top of the frame: two tabs, and the numbers of all the days. The open tab has the ground of the chart and no
     line under it, so the two are one piece. Its neighbours lie lower: each has a ground of its own and a line around it,
     which turns into the edge of the open tab in a curve, --round */
  .head {
    --round: 12px;
    --line: #43434c; /* as the edge of the tray */
    --far: var(--well);
    --near: color-mix(in srgb, var(--well) 50%, var(--tray));
    display: grid;
    overflow: hidden;
    height: clamp(46px, 9.8cqh, 62px);
    flex: none;
    border-radius: var(--corner) var(--corner) 0 0;
    grid-template-columns: auto 1fr;
  }
  :global(:root[data-theme="light"]) .head {
    --line: #d9d9df;
    --near: color-mix(in srgb, var(--well) 30%, var(--tray));
  }
  .of {
    display: flex;
  }
  button {
    position: relative;
    padding: 0 clamp(14px, 3.1cqw, 27px);
    border: 0 solid var(--line);
    background: var(--far);
    border-bottom-width: 1px;
    color: var(--sub);
    font-size: calc(var(--say) * var(--label));
    font-weight: 600;
    outline-offset: -5px; /* the frame would cut it off */
    transition: color 130ms var(--ease);
  }
  button:first-child {
    border-right-width: 1px;
    border-bottom-right-radius: var(--round);
  }
  button:last-child {
    border-inline-width: 1px;
    border-bottom-left-radius: var(--round);
  }
  button:hover:not(:disabled) {
    color: var(--ink);
  }
  button.on {
    z-index: 1; /* its corners cover the straight lines beside it */
    border-color: transparent;
    background: none;
    color: var(--good-round);
  }
  button.on:hover:not(:disabled) {
    color: var(--good-round);
  }
  button:disabled {
    color: var(--off);
  }
  /* the upper corners of the open tab, in which the ground beside it is seen */
  button.on::before,
  button.on::after {
    content: "";
    position: absolute;
    top: -1px; /* into the edge of the frame */
    width: calc(var(--round) + 1px);
    height: calc(var(--round) + 1px);
    background: radial-gradient(
      circle at var(--at) 100%,
      transparent calc(var(--round) - 0.25px),
      var(--line) calc(var(--round) + 0.25px) calc(var(--round) + 0.75px),
      var(--beside) calc(var(--round) + 1.25px)
    );
  }
  button.on:last-child::before {
    --at: 100%;
    --beside: var(--far);
    left: -2px;
  }
  button.on::after {
    --at: 0%;
    --beside: var(--near);
    right: -2px;
  }
  button.on:first-child::after {
    --beside: var(--far);
  }
  dl {
    display: grid;
    align-items: center;
    padding-inline: 10px;
    border: 0 solid var(--line);
    background: var(--near);
    border-bottom-width: 1px;
    grid-template-columns: repeat(4, 1fr);
  }
  .of:has(:last-child.on) + dl {
    border-left-width: 1px;
    border-bottom-left-radius: var(--round);
  }
  dl div {
    display: flex;
    flex-direction: column-reverse;
    align-items: center;
    color: var(--sub);
    font-size: max(var(--note), min(var(--note) * var(--label), 1.9cqw));
    font-weight: 500;
    line-height: 1.2;
    white-space: nowrap;
  }
  b {
    color: var(--ink);
    font-size: clamp(var(--say), min(var(--name) * var(--label), 3cqw, 4.2cqh), 28px);
    font-weight: 600;
    font-variant-numeric: tabular-nums;
    line-height: 1.1;
  }
  /* too narrow for one row: the tabs share the upper edge, and the numbers stand under them, on the ground of the chart */
  @container (max-width: 690px) {
    .head {
      height: auto;
      grid-template-columns: 1fr;
    }
    .of {
      display: grid;
      height: 46px;
      grid-template-columns: 1fr 1fr;
    }
    button:last-child {
      border-right-width: 0;
    }
    button.on:last-child::after {
      display: none;
    }
    dl,
    .of:has(:last-child.on) + dl {
      padding-top: 10px;
      border: 0;
      border-radius: 0;
      background: none;
    }
  }
  @container (max-width: 420px) {
    dl {
      row-gap: 6px;
      grid-template-columns: 1fr 1fr;
    }
  }
  @media (forced-colors: active) {
    button.on {
      outline: 3px solid Highlight;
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
