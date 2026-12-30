<script lang="ts">
  // The line under Learn's text: how right the round is typed, and a bar for each of the last presses of the letters still to
  // master, as high as it was fast. One in tempo counted for its letter and has its finger's colour, as in the text; a slow
  // one has none, a miss is red. In a check, which opens the next letter, the lives left stand there instead.
  import { quintOut } from "svelte/easing";
  import { Tween } from "svelte/motion";
  import { ms } from "../core/motion";
  import { app } from "../core/state.svelte";
  import { T } from "../core/texts.svelte";
  import { settled, VIEW_MS } from "../typing/boardState.svelte";
  import Lives from "../ui/Lives.svelte";
  import Bars from "./Bars.svelte";
  import Line from "./Line.svelte";
  import { checkOf, inkOf, marksAfter, missesOf, toMaster } from "./learn";
  import { whole } from "./look";
  import { marks } from "./marks.svelte";
  import type { LineProps } from "./result";

  const MANY = 30;
  const IN_TEMPO = 0.6; // the height of a press that is just in tempo
  const RUN_MS = 420;

  let { live, news }: LineProps = $props();

  // The round's presses count from the numbers it was begun with: the stats after it have them already, and come while its
  // text is still there. Stats that come late, into a round already begun, are still those from before it
  let stats = $state.raw(app.learn);
  $effect.pre(() => {
    if (!live.typing || !stats) stats = app.learn;
  });
  // twice a second at most, however fast the keys are
  const now = settled(() => (stats ? marksAfter(stats, live.typing ? live.samples() : []) : { marks: {}, presses: [] }), VIEW_MS);
  $effect.pre(() => {
    marks.now = now().marks;
  });
  const check = $derived(checkOf(stats));
  const why = $derived(T.aim.why[marks.aim?.why ?? ""]);
  const lives = $derived(check ? Math.max(0, check.lives - (live.typing ? missesOf(live.samples()) : 0)) : 0);
  // a round with nothing to master is about one letter all the same
  const drills = $derived(stats && !toMaster(stats).length ? stats.focus : "");
  const bars = $derived(
    now()
      .presses.filter((p) => (drills ? p.char === drills : p.fills))
      .slice(-MANY)
      .map((p) => ({ high: p.pace * IN_TEMPO, lit: p.counts ? inkOf(p.char) : "", miss: p.miss })),
  );
  // the last round's until the next one has a word: the newest of all on a fresh page
  const right = settled(() => live.numbers?.accuracy ?? (live.typing ? null : (app.learn?.history.last?.accuracy ?? null)), VIEW_MS);
  const accuracy = new Tween(100);
  let opened = false;
  $effect.pre(() => {
    void accuracy.set(right() ?? 100, { duration: opened ? ms(RUN_MS) : 0, easing: quintOut });
    opened = true;
  });
</script>

<Line data-tempo={live.typing ? "now" : live.numbers ? "last" : "rest"} idle={right() === null} count={check && (live.typing || !live.numbers) ? live.count : ""} {news}>
  {#snippet numbers()}
    <span class="big" data-accuracy>{whole(accuracy.current)}%</span><span class="unit">{T.result.accuracy}</span>
  {/snippet}
  {#snippet aim()}
    {#if marks.aim}{marks.aim.check ? T.aim.check : T.aim.more} <b style:color={inkOf(marks.aim.letter)}>{marks.aim.letter.toUpperCase()}</b>{#if why}: {why}{/if}{/if}
  {/snippet}
  {#snippet beside()}
    {#if check}<Lives left={lives} of={check.lives} />{:else}<Bars {bars} slots={MANY} />{/if}
  {/snippet}
</Line>
