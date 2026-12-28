<script lang="ts">
  // Blindfold: the page names a letter, and the player finds its key on a board that has lost some of its letters. Every
  // letter found leaves the board too. After a wrong key the board shows the right one. The game lasts a minute, from the
  // first key on.
  import { BLIND_MS, find, newBlind } from "../../core/games";
  import { fingerOf } from "../../core/keys";
  import { T } from "../../core/texts.svelte";
  import { board, Layer } from "../../typing/boardState.svelte";
  import { Clock } from "./clock.svelte";
  import Key from "./Key.svelte";
  import type { Play } from "./Play.svelte";
  import Scene from "./Scene.svelte";
  import Score from "./Score.svelte";

  let { best, scored, end, caps, leave }: Play = $props();

  const ALL_S = BLIND_MS / 1000;

  let blind = $state.raw(newBlind());
  let wrong = $state("");
  let gone = 0; // ms since the first key
  let begun = $state(false);
  let left = $state(ALL_S); // seconds

  const clock = new Clock(
    (ms) => {
      if (!begun) return;
      gone += ms;
      left = Math.max(0, Math.ceil((BLIND_MS - gone) / 1000));
      if (gone >= BLIND_MS) end(blind.found);
    },
    (ch) => {
      begun = true;
      wrong = ch === blind.ask ? "" : ch;
      blind = find(blind, ch);
      scored(blind.found);
    },
  );

  const next = $derived(blind.shown ? blind.ask : "");
  board(Layer.screen, () => ({
    caps: Object.fromEntries(Object.entries(caps).map(([ch, cap]) => [ch, blind.blank.includes(ch) ? { ...cap, label: "" } : cap])),
    next,
    space: { fill: 1 - left / ALL_S, label: begun ? T.games.left(left) : T.games.first(ALL_S) },
    back: leave,
  }));
</script>

<Scene title={T.games.name.blind} how={clock.away ? T.games.paused : T.games.how.blind} lit={fingerOf(next)}>
  {#snippet corner()}<Score score={blind.found} {best} />{/snippet}
  <div class="ask" role="img" aria-label={blind.ask}><Key ch={blind.ask} {wrong} /></div>
</Scene>

<style>
  .ask {
    --size: min(96px, 100cqh - 24px);
    --letter: calc(var(--size) * 0.5);
    position: absolute;
    top: 50%;
    left: 50%;
    width: calc(var(--size) * 1.1);
    height: var(--size);
    translate: -50% -50%;
  }
</style>
