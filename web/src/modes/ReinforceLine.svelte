<script lang="ts">
  // Reinforce's rail over the text: the word levels, yours the station, the run as far as your rounds at the goal
  // have taken you toward the next level, through a dot on the line for each round it asks for at the goal. A level
  // is a button: a click picks it; the next one's tip says what opens it. Nothing of it changes while a round is
  // typed, so it goes while you type. In the stats the right says how much of the level is yours already: its
  // words typed fast and right.
  import { app } from "../core/state.svelte";
  import { T } from "../core/texts.svelte";
  import Rail from "../ui/Rail.svelte";
  import { setLevel } from "./reinforce";

  let { quiet = false, stats = false }: { quiet?: boolean; stats?: boolean } = $props();

  const s = $derived(app.reinforce);
  // the standing counts the last run of rounds at one level: toward the next level only while that is the one picked
  const standing = $derived(s && s.standing.level === app.level ? s.standing : null);
  const nextWords = $derived(s?.wordLevels[app.level]);
  const up = $derived(standing?.passesUp ?? s?.standing.passesUp ?? 0);
  const passes = $derived(standing?.passes ?? 0);
  const toNext = $derived(nextWords ? T.toNext(Math.max(0, up - passes), T.words(nextWords)) : undefined);
  const stations = $derived(
    (s?.wordLevels ?? []).map((n, i) => ({
      label: T.words(n),
      pick: i + 1 === app.level ? undefined : () => setLevel(i + 1),
      tip: i === app.level ? toNext : undefined, // the next level says what opens it
    })),
  );
</script>

<!-- the stats keep a line under the rail: there the caption stands in it, or, at the top level, that there is
     nowhere higher -->
{#snippet top()}<span class="block text-center {nextWords ? 'text-faint' : ''}"
    >{nextWords ? T.level.note : T.stats.topLevel}</span
  >{/snippet}

{#if s}
  <!-- under the line's middle, as an axis is named, what its numbers count: out of the flow, in the room under the
       rail, so the text stands where Learn's does; it goes with the rail while a round is typed -->
  <div class="relative">
    <Rail
      {stations}
      here={app.level - 1}
      run={standing ? standing.passes / standing.passesUp : 0}
      label={T.level.label}
      rounds={nextWords ? up : 0}
      typing={quiet ? "away" : ""}
      note={stats ? top : undefined}
    />
    {#if !stats}<span
        class="caption pointer-events-none absolute inset-x-0 top-full mt-3 text-center font-mono text-sm font-medium text-faint"
        class:away={quiet}
        data-rail-note>{T.level.note}</span
      >{/if}
  </div>
{/if}

<style>
  /* steps back with the rail while you type: the same pace, transform and opacity only */
  .caption {
    transition: opacity 120ms var(--ease);
  }
  .caption.away {
    opacity: 0;
    transition-duration: 150ms;
  }
</style>
