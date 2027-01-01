<script lang="ts">
  // The line under Learn's text: what the round is about. How far it is the text itself shows, all of it in sight, and the
  // letter over the text fills with every word typed right (Letter.svelte).
  import { fingerOf } from "../core/keys";
  import { app } from "../core/state.svelte";
  import { T } from "../core/texts.svelte";
  import { settled, VIEW_MS } from "../typing/boardState.svelte";
  import Line from "./Line.svelte";
  import { fillAfter } from "./learn";
  import { marks } from "./marks.svelte";
  import type { LineProps } from "./result";

  let { live, waits }: LineProps = $props();

  const about = $derived(marks.aim);

  // The words count from the level the round was begun with: the stats after it have them already, and come while it is
  // still on the screen
  let stats = $state.raw(app.learn);
  $effect.pre(() => {
    if (!live.typing || !stats) stats = app.learn;
  });
  const fill = settled(() => {
    const from = stats?.letters.find((l) => l.char === about?.letter)?.level ?? 0;
    return stats ? fillAfter(stats, from, live.typing ? live.paces : []) : null;
  }, VIEW_MS);
  $effect.pre(() => {
    marks.letter = fill();
  });

  const why = $derived(
    !about
      ? ""
      : about.step === "new"
        ? T.aim.new(about.letter, fingerOf(about.letter))
        : about.step === "memory"
          ? T.aim.memory(about.letter)
          : T.aim.again(about.letter),
  );
</script>

<Line data-way={live.typing ? "now" : live.numbers ? "last" : "rest"} {waits} {why}>
  <span class="sr-only" data-count>{live.count}</span>
</Line>
