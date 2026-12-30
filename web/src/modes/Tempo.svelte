<script lang="ts">
  // The line under Learn's text: the letter the round is about, how far it is, and why it is this one. The number moves
  // with every press of the letter, and at 100 % the round is over. In a check, which is about no letter of its text: the
  // words typed of all, and the letter it opens.
  import { quintOut } from "svelte/easing";
  import { Tween } from "svelte/motion";
  import { ms } from "../core/motion";
  import { app } from "../core/state.svelte";
  import { T } from "../core/texts.svelte";
  import { settled, VIEW_MS } from "../typing/boardState.svelte";
  import Line from "./Line.svelte";
  import { inkOf, marksAfter } from "./learn";
  import { whole } from "./look";
  import { marks } from "./marks.svelte";
  import type { LineProps } from "./result";

  const RUN_MS = 420;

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
  const level = new Tween(0);
  let of = "";
  $effect.pre(() => {
    const to = marks.now[about?.letter ?? ""]?.level ?? 0;
    // the number of another letter does not run there from this one's
    void level.set(to, { duration: of === about?.letter ? ms(RUN_MS) : 0, easing: quintOut });
    of = about?.letter ?? "";
  });
</script>

<Line data-tempo={live.typing ? "now" : live.numbers ? "last" : "rest"} {news}>
  {#snippet numbers()}
    {#if about?.check}<span class="big" data-count>{live.count}</span><span class="unit">{T.live.words}</span>
    {:else if about}<span class="big" style:color={inkOf(about.letter)}>{about.letter.toUpperCase()}</span> <span class="big level" data-level>{whole(level.current)}%</span>{/if}
  {/snippet}
  {#snippet aim()}
    {#if about?.check}{T.aim.check} <b style:color={inkOf(about.letter)}>{about.letter.toUpperCase()}</b>
    {:else if about}{T.aim.why[about.why] ?? T.aim.keep}{/if}
  {/snippet}
</Line>

<style>
  .level {
    margin-left: 14px;
  }
</style>
