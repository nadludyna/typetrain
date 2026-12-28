<script module lang="ts">
  import type { Caps } from "../../typing/caps";

  /** What every mini-game gets. */
  export interface Play {
    /** the record to beat, 0 for none */
    best: number;
    /** keeps the score so far if it is a record: a game that is left early counts too */
    scored: (score: number) => void;
    /** ends the game with its score */
    end: (score: number) => void;
    /** the board's keys, all of them open */
    caps: Caps;
    /** leaves the game for the choice of games */
    leave: () => void;
  }
</script>

<script lang="ts">
  // One mini-game, from its start to its result, which offers the next try. The record is kept in the browser.
  import { untrack } from "svelte";
  import { LETTERS } from "../../core/basics";
  import { type Game, recordsOf } from "../../core/games";
  import { keys } from "../../core/route.svelte";
  import { keep, kept } from "../../core/stored";
  import { T } from "../../core/texts.svelte";
  import Card from "../../modes/Card.svelte";
  import { board, Layer } from "../../typing/boardState.svelte";
  import { fullCaps } from "../../typing/caps";
  import Blind from "./Blind.svelte";
  import Echo from "./Echo.svelte";
  import Rain from "./Rain.svelte";

  let { game, leave }: { game: Game; leave: () => void } = $props();

  const SCREENS = { echo: Echo, rain: Rain, blind: Blind };
  const Screen = $derived(SCREENS[game]);
  const records = () => recordsOf(kept("games", null));
  const caps = fullCaps(LETTERS);

  let best = $state(untrack(() => records()[game]));
  let score = $state(-1); // of the game just over; under 0 while one is played
  let better = $state(false); // it is a new record

  function scored(n: number) {
    const all = records(); // read again: another tab may have played too
    if (n > all[game]) keep("games", { ...all, [game]: n });
  }

  function end(n: number) {
    scored(n);
    const now = records()[game];
    better = n > best && n >= now;
    best = Math.max(best, n, now);
    score = n;
  }

  // under the result; a game that is played shows its own board over this one
  board(Layer.screen, () => ({ caps, back: leave }));
  keys((e) => {
    if (e.key !== "Escape") return;
    e.preventDefault();
    leave();
  });
</script>

{#if score < 0}
  <Screen {best} {scored} {end} {caps} {leave} />
{:else}
  <Card
    title={T.games.result[game](score)}
    actions={[
      { keys: ["Enter"], chip: "enter", label: T.games.again, go: () => (score = -1) },
      { keys: ["Escape"], chip: "esc", label: T.games.back, go: leave },
    ]}>{better ? T.games.newBest : best ? T.games.record(best) : T.games.none}</Card
  >
{/if}
