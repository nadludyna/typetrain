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

<!-- in the stats only: the top level reached, and how much of the level is yours -->
{#snippet top()}{#if !nextWords}{T.stats.topLevel}{/if}{/snippet}
{#snippet owned()}
  {#if s}
    {@const words = s.wordLevels[app.level - 1] ?? 0}
    {#if words}<span class="tabular-nums"><b class="font-semibold text-ink">{s.owned[app.level - 1] ?? 0}</b> / {words} {T.stats.owned}</span>{/if}
  {/if}
{/snippet}

{#if s}
  <Rail
    {stations}
    here={app.level - 1}
    run={standing ? standing.passes / standing.passesUp : 0}
    label={T.level.label}
    rounds={nextWords ? up : 0}
    typing={quiet ? "away" : ""}
    note={stats ? top : undefined}
    aside={stats ? owned : undefined}
  />
{/if}
