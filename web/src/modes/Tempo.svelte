<script lang="ts">
  // The line under Learn's text: the letter the round is about and its way to 100 %, where the round is over. In a check,
  // which is about no letter of its text, the words typed. Nothing is said in words here: what a round changed only a screen
  // reader is told.
  import { untrack } from "svelte";
  import { app } from "../core/state.svelte";
  import { T } from "../core/texts.svelte";
  import { settled, VIEW_MS } from "../typing/boardState.svelte";
  import Bars, { type Bar } from "./Bars.svelte";
  import Line from "./Line.svelte";
  import { inkOf, marksAfter } from "./learn";
  import { whole } from "./look";
  import { marks } from "./marks.svelte";
  import type { LineProps } from "./result";

  let { live, news }: LineProps = $props();

  // The round's presses count from the numbers it was begun with: the stats after it have them already, and come while its
  // text is still there. Stats that come late, into a round already begun, are still those from before it
  let stats = $state.raw(app.learn);
  $effect.pre(() => {
    if (!live.typing || !stats) stats = app.learn;
  });
  // twice a second at most, however fast the keys are
  const now = settled(() => (stats ? marksAfter(stats, live.typing ? live.samples() : []) : { marks: {} }), VIEW_MS);
  $effect.pre(() => {
    marks.now = now().marks;
  });
  const about = $derived(marks.aim);
  const level = $derived(marks.now[about?.letter ?? ""]?.level ?? 0);
  // the most the letter had in this round: what a miss took from it stays marked until it is filled again
  let most = $state(0);
  $effect.pre(() => {
    most = live.typing ? Math.max(untrack(() => most), level) : level;
  });
  // A letter climbs to 100 % by the presses it takes, a bar for each. In a check a bar is a word, as in Reinforce, but
  // no higher for its speed: nothing there is about speed
  const gain = $derived(stats?.gain ?? 5);
  const slots = $derived(about?.check ? live.slots : Math.ceil(100 / gain));
  const bars = $derived.by((): Bar[] => {
    if (about?.check) return (live.typing ? live.paces : []).map(({ word, clean }) => ({ high: 0.7, miss: !clean, word }));
    return Array.from({ length: Math.ceil(most / gain) }, (_, i) => ({ high: 0.2 + (0.8 * (i + 1)) / slots, miss: (i + 1) * gain > level }));
  });
</script>

<Line data-tempo={live.typing ? "now" : live.numbers ? "last" : "rest"} news={news?.waits ? news : null} beside={news?.waits ? undefined : way}>
  {#snippet numbers()}
    {#if about?.check}<span class="big" data-count>{live.count}</span>
    {:else if about}<span class="big" style:color={inkOf(about.letter)} data-about>{about.letter.toUpperCase()}</span><span class="accuracy" data-level>{whole(level)}%</span>{/if}
  {/snippet}
</Line>
{#snippet way()}{#if about}<Bars {bars} {slots} ink={about.check ? undefined : inkOf(about.letter)} />{/if}{/snippet}
<p class="sr-only" aria-live="polite" data-told>{news && !news.waits ? news.text : ""}</p>
