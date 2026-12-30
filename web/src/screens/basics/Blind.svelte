<script lang="ts">
  // Blindfold: the page names a letter, with the next ones behind it, and the player finds its key on a board that has
  // lost some of its letters. Every letter found leaves the board too. After a wrong key, or a few seconds without one, the board shows the right key. The
  // game lasts a minute.
  import { LETTERS } from "../../core/basics";
  import { BLIND_MS, find, HINT_MS, newBlind, show } from "../../core/games";
  import { fingerOf } from "../../core/keys";
  import { T } from "../../core/texts.svelte";
  import { board, Layer } from "../../typing/boardState.svelte";
  import { fullCaps, unlabelled } from "../../typing/caps";
  import { Brief, Clock } from "./clock.svelte";
  import Key from "./Key.svelte";
  import type { Play } from "./Play.svelte";
  import Scene from "./Scene.svelte";
  import Score from "./Score.svelte";

  let { best, scored, end, leave }: Play = $props();

  const ALL_S = BLIND_MS / 1000;
  const HIT_MS = 300; // a right key is lit on the board for this long, with its letter
  const ALL = fullCaps(LETTERS);

  let blind = $state.raw(newBlind());
  let wrong = $state("");
  let gone = 0; // ms since the start
  let waited = 0; // ms since the letter was asked for
  const hit = new Brief<string>(); // the right key pressed last
  let left = $state(ALL_S); // seconds

  const clock = new Clock(
    (ms) => {
      gone += ms;
      waited += ms;
      hit.tick(ms);
      if (waited >= HINT_MS && !blind.shown) blind = show(blind);
      left = Math.max(0, Math.ceil((BLIND_MS - gone) / 1000));
      if (gone >= BLIND_MS) end(blind.found, blind.missed);
    },
    (ch) => {
      const right = ch === blind.ask;
      wrong = right ? "" : ch;
      if (right) {
        hit.set(ch, HIT_MS);
        waited = 0;
      }
      blind = find(blind, ch);
      scored(blind.found);
    },
  );

  const marks = new Map<string, number>();
  // the letter found last goes out on the left, so the line moves on as one: each letter keeps its element
  const line = $derived(
    [blind.before.at(-1) ?? "", blind.ask, ...blind.next].map((ch, i) => ({ ch, place: i - 1, id: blind.asked + i })),
  );
  const next = $derived(blind.shown ? blind.ask : (hit.now ?? ""));
  const blank = $derived(blind.blank.replace(next || " ", ""));
  board(Layer.screen, () => ({
    caps: unlabelled(ALL, blank),
    next,
    miss: wrong,
    space: { fill: 1 - left / ALL_S, label: T.games.left(left) },
    back: leave,
  }));
</script>

<Scene title={T.games.name.blind} how={blind.shown ? T.games.do.shown : T.games.do.find} others={[T.games.do.find, T.games.do.shown]} paused={clock.away} lit={fingerOf(next)}>
  {#snippet corner()}<Score score={blind.found} {best} />{/snippet}
  <div class="arena tray">
    {#each line as { ch, place, id } (id)}
      {#if ch}
        <div class={["letter", { ask: !place }]} role={place ? undefined : "img"} aria-label={place ? undefined : ch} aria-hidden={place ? true : undefined} style:--place={place} style:--far={Math.abs(place)}>
          <Key {ch} {marks} wrong={place ? "" : wrong} />
        </div>
      {/if}
    {/each}
  </div>
</Scene>

<style>
  .arena {
    position: absolute;
    inset: 0;
    display: grid;
    place-items: center;
  }
  /* the letter to find in the middle; the next ones to its right, smaller and quieter */
  .letter {
    --size: min(88px, 100cqh - 32px);
    --letter: calc(var(--size) * 0.48);
    grid-area: 1 / 1;
    position: relative;
    width: calc(var(--size) * 1.1);
    height: var(--size);
    translate: calc(var(--place) * var(--size) * 1.12) 0;
    scale: calc(1 - min(var(--far), 1) * 0.42);
    opacity: calc(1 - var(--far) * 0.36);
    transition:
      translate 200ms var(--ease),
      scale 200ms var(--ease),
      opacity 200ms var(--ease);
  }
  .letter:first-child:not(.ask) {
    opacity: 0;
  }
</style>
