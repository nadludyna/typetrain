<script lang="ts">
  // The line under Learn's text: the letter the round is about and its way to 100 %, where the round is over. In a check,
  // which is about no letter of its text: the words typed, and at the end of the way the letter it opens. It has no words of
  // its own; what a round changed a screen reader is told.
  import { untrack } from "svelte";
  import { app } from "../core/state.svelte";
  import { T } from "../core/texts.svelte";
  import { settled, VIEW_MS } from "../typing/boardState.svelte";
  import Line from "./Line.svelte";
  import { inkOf, marksAfter } from "./learn";
  import { marks } from "./marks.svelte";
  import type { LineProps } from "./result";
  import Steps, { type Step } from "./Steps.svelte";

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
  const steps = $derived.by((): Step[] => {
    if (about?.check) {
      const words = live.typing ? live.paces : [];
      return Array.from({ length: live.slots }, (_, i) => (words[i] ? (words[i].clean ? "done" : "miss") : ""));
    }
    const gain = stats?.gain ?? 5;
    return Array.from({ length: Math.ceil(100 / gain) }, (_, i) => {
      const at = (i + 1) * gain;
      return at <= level ? "done" : at <= most ? "miss" : "";
    });
  });
</script>


<Line data-tempo={live.typing ? "now" : live.numbers ? "last" : "rest"} wide={!news?.waits} news={news?.waits ? news : null}>
  {#snippet numbers()}
    {#if about?.check}<span class="big" data-count>{live.count}</span>
    {:else if about}<span class="big" style:color={inkOf(about.letter)} data-about>{about.letter.toUpperCase()}</span>{/if}
  {/snippet}
  {#snippet beside()}
    {#if about && !news?.waits}
      <Steps {steps} ink={about.check ? "var(--ink)" : inkOf(about.letter)} part={about.check || !stats ? 0 : stats.slowTo / stats.gain} />
      {#if about.check}<span class="opens" style:color={inkOf(about.letter)} aria-hidden="true" data-opens>{about.letter.toUpperCase()}</span>{/if}
    {/if}
  {/snippet}
</Line>
<p class="sr-only" aria-live="polite" data-told>{news && !news.waits ? news.text : ""}</p>

<style>
  .opens {
    margin-left: 20px;
    font: 500 var(--digits) / 1 var(--font-mono);
  }
</style>
