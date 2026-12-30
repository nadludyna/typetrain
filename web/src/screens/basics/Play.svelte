<script module lang="ts">
  /** What every mini-game gets. */
  export interface Play {
    /** the record to beat, 0 for none */
    best: number;
    /** keeps the score so far if it is a record: a game that is left early counts too */
    scored: (score: number) => void;
    /** ends the game with its score and the letters that were missed */
    end: (score: number, missed: string) => void;
    /** leaves the game for the choice of games */
    leave: () => void;
  }
</script>

<script lang="ts">
  // One mini-game: how to play it, the game, and in its place the result, which offers the next try and shows on the board the keys that
  // were missed. The record is kept in the browser.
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
  import Intro from "./Intro.svelte";
  import Rain from "./Rain.svelte";
  import Scene from "./Scene.svelte";

  let { game, leave }: { game: Game; leave: () => void } = $props();

  const SCREENS = { echo: Echo, rain: Rain, blind: Blind };
  const Screen = $derived(SCREENS[game]);
  const records = () => recordsOf(kept("games", null));
  const caps = fullCaps(LETTERS);

  let begun = $state(false); // past the page that says how to play
  let best = $state(untrack(() => records()[game]));
  let score = $state(-1); // of the game just over; under 0 while one is played
  let hard = $state(""); // the letters missed in it
  let better = $state(false); // it is a new record

  function scored(n: number) {
    const all = records(); // read again: another tab may have played too
    if (n > all[game]) keep("games", { ...all, [game]: n });
  }

  function end(n: number, missed: string) {
    scored(n);
    const now = records()[game];
    better = n > best && n >= now;
    best = Math.max(best, n, now);
    hard = missed;
    score = n;
  }

  // under the result; a game that is played shows its own board over this one
  board(Layer.screen, () => ({ caps, only: hard, back: leave }));
  keys((e) => {
    if (e.key !== "Escape") return;
    e.preventDefault();
    leave();
  });
</script>

{#snippet corner()}{/snippet}

{#if !begun}
  <Intro {game} {best} start={() => (begun = true)} {leave} />
{:else if score < 0}
  <Screen {best} {scored} {end} {leave} />
{:else}
  <!-- an empty line for what to do, so the tray stays where the game had it -->
  <Scene title={T.games.name[game]} how={"\u00a0"} {corner}>
    <Card
      tray
      title={T.games.result[game](score)}
      actions={[
        { keys: ["Enter"], chip: "enter", label: T.games.again, go: () => (score = -1) },
        { keys: ["Escape"], chip: "esc", label: T.games.back, go: leave },
      ]}>{better ? T.games.newBest : best ? T.games.record(best) : ""}{#if hard}{" "}{T.games.hard(hard)}{/if}</Card
    >
  </Scene>
{/if}
