<script lang="ts">
  // The line under Learn's text: the letter the round is about and its way to 100 %, where the round is over. A right press
  // fills a step. The low steps fill at any speed. The high ones ask for the tempo: a slower press fills one only as high
  // as it was fast, and the step is still to do. In a check, which is about no letter of its text, the words typed. What a round changed only a screen reader is told in words.
  import { untrack } from "svelte";
  import { app } from "../core/state.svelte";
  import { T } from "../core/texts.svelte";
  import { settled, VIEW_MS } from "../typing/boardState.svelte";
  import Bars, { type Bar } from "./Bars.svelte";
  import Line from "./Line.svelte";
  import { inkOf, marksAfter, type Press } from "./learn";
  import { whole } from "./look";
  import { type Aim, marks } from "./marks.svelte";
  import type { LineProps } from "./result";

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
  const about = $derived(marks.aim);
  const level = $derived(marks.now[about?.letter ?? ""]?.level ?? 0);
  // the most the letter had in this round: what a miss took from it stays marked until it is filled again
  let most = $state(0);
  $effect.pre(() => {
    most = live.typing ? Math.max(untrack(() => most), level) : level;
  });

  const shortOf = (presses: Press[], letter: string) => presses.findLast((p) => p.char === letter)?.short ?? 0;

  /** View is what the line shows of a round. */
  interface View {
    about: Aim;
    level: number;
    most: number;
    gain: number;
    /** how near the last press came to the tempo, where it was too slow to count; else 0 */
    short: number;
    words: { word: string; clean: boolean }[];
    of: number;
  }
  const current = $derived<View | null>(
    about && { about, level, most, gain: stats?.gain ?? 5, short: shortOf(now().presses, about.letter), words: live.typing ? live.paces : [], of: live.slots },
  );

  // The end of a round is seen: its last press and the full row stay a moment, while the next text is there already. The
  // first key of the next round takes them away
  const HOLD_MS = 1400;
  let held = $state.raw<View | null>(null);
  let last: View | null = null;
  let pressed = 0;
  $effect.pre(() => {
    const [typing, samples] = [live.typing, live.typing ? live.samples() : []];
    untrack(() => {
      if (typing) {
        held = null;
        // what the round is about may be the next one's already, once this one has had its last press
        if (samples.length === pressed || !current || !stats) return;
        pressed = samples.length;
        const { letter } = current.about;
        const end = marksAfter(stats, samples);
        const to = end.marks[letter]?.level ?? current.level;
        last = { ...current, level: to, most: Math.max(current.most, to), short: shortOf(end.presses, letter) };
        return;
      }
      if (live.numbers && last) held = last;
      last = null;
      pressed = 0;
    });
  });
  $effect(() => {
    if (!held) return;
    const wait = setTimeout(() => (held = null), HOLD_MS);
    return () => clearTimeout(wait);
  });
  const view = $derived(held ?? current);

  // A step is a press. A check has a step for each word, and nothing in it is about speed: all of them are low
  const LOW = 0.5;
  const steps = $derived(view ? (view.about.check ? view.of : Math.ceil(100 / view.gain)) : 0);
  const goal = (i: number) => (!view || view.about.check || (i + 1) * view.gain <= (stats?.slowTo ?? 0) ? LOW : 1);
  const bars = $derived.by((): Bar[] => {
    if (!view) return [];
    if (view.about.check) return view.words.map(({ word, clean }) => ({ high: LOW, miss: !clean, word }));
    const { most, gain, level, short } = view;
    const out = Array.from({ length: Math.ceil(most / gain) }, (_, i): Bar => ({ high: goal(i), miss: (i + 1) * gain > level }));
    const next = Math.floor(level / gain);
    if (short && next < steps) out[next] = { high: Math.min(short, 0.9), miss: false, short: true };
    return out;
  });
</script>

<Line data-tempo={live.typing ? "now" : live.numbers ? "last" : "rest"} news={news?.waits ? news : null} beside={news?.waits ? undefined : way}>
  {#snippet numbers()}
    {#if view?.about.check}<span class="big" data-count>{view.words.length} / {view.of}</span><span class="unit memory">{T.live.memory}</span>
    {:else if view}<span class="big" style:color={inkOf(view.about.letter)} data-about>{view.about.letter.toUpperCase()}</span><span class="accuracy" data-level>{whole(view.level)}%</span>{/if}
  {/snippet}
</Line>
{#snippet way()}{#if view}<Bars {bars} slots={steps} {goal} ink={view.about.check ? undefined : inkOf(view.about.letter)} />{/if}{/snippet}
<p class="sr-only" aria-live="polite" data-told>{news && !news.waits ? news.text : ""}</p>

<style>
  .memory {
    margin-right: 28px;
    white-space: nowrap;
  }
</style>
