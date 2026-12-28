<script lang="ts">
  // The end of Basics, open at any time: the mini-games to choose from and, whole in the accent, the way on to Learn. The
  // keys 1, 2 and 3 open the games, Enter opens Learn.
  import { type Snippet, untrack } from "svelte";
  import { GAMES, type Game, recordsOf } from "../../core/games";
  import { keys } from "../../core/route.svelte";
  import { app } from "../../core/state.svelte";
  import { kept } from "../../core/stored";
  import { T } from "../../core/texts.svelte";
  import { board, Layer, VIEW_MS } from "../../typing/boardState.svelte";
  import { fullCaps } from "../../typing/caps";
  import { once } from "../../ui/once";
  import { tip } from "../../ui/tip";
  import Scene from "./Scene.svelte";
  import Sketch from "./Sketch.svelte";

  let { corner, open }: { corner: Snippet; open: (game: Game) => void } = $props();

  const records = recordsOf(kept("games", null));
  // the letters Learn starts with, not all that are open: the user may come back to Basics late
  const firstLetters = $derived((app.learn?.letters ?? []).slice(0, app.learn?.start ?? 0).map((l) => l.char));
  const first = $derived(firstLetters.length);
  const learn = () => app.go("learn");

  // the last word of the steps may still be typed on: a key means something here only after a moment
  const from = untrack(() => performance.now()) + VIEW_MS;
  keys((e) => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.repeat) return;
    // by its place: on a French or a Czech keyboard these keys give a digit only with Shift
    const n = /^(?:Digit|Numpad)([1-3])$/.exec(e.code);
    const game = n && GAMES[Number(n[1]) - 1];
    if (!game && e.key !== "Enter") return;
    e.preventDefault();
    if (e.timeStamp < from) return;
    if (game) open(game);
    else learn();
  });

  board(Layer.screen, () => ({ caps: fullCaps(firstLetters, 0) })); // none of their way is behind yet
</script>

<Scene title={T.games.title} how={first ? T.games.play : T.server} {corner}>
  <div class="choice">
    {#each GAMES as game, i (game)}
      {@render tile(game, T.games.name[game], records[game] ? T.games.best(records[game]) : T.games.what[game], `${i + 1}`, () => open(game))}
    {/each}
    {@render tile("learn", T.basics.start, first ? T.games.learn(first) : "", "enter", learn, `${T.basics.doneText(first)} ${T.basics.doneKeys}`)}
  </div>
</Scene>

{#snippet tile(picture: Game | "learn", name: string, what: string, key: string, press: () => void, hint?: string)}
  <button type="button" class="tile hue" class:learn={picture === "learn"} aria-keyshortcuts={key === "enter" ? "Enter" : key} use:tip={hint} onclick={once(press)}>
    <span class="sketch"><Sketch {picture} /></span>
    <span class="name">{name}</span>
    <span class="what">{what}</span>
    <span class="number" aria-hidden="true">{key}</span>
  </button>
{/snippet}

<style>
  .choice {
    position: absolute;
    inset: 0;
    display: grid;
    max-height: 136px;
    grid-template-columns: repeat(4, 1fr);
    grid-auto-rows: 1fr;
    gap: 12px;
    padding-bottom: 5px;
  }
  .tile {
    position: relative;
    display: flex;
    min-width: 0;
    flex-direction: column;
    padding: 12px 14px 9px;
    border-radius: var(--round);
    background: var(--open-face);
    box-shadow: 0 5px 0 var(--key-side);
    text-align: left;
    transition:
      translate 120ms var(--ease),
      scale 120ms var(--ease);
  }
  .tile:hover {
    translate: 0 -2px;
  }
  .sketch {
    margin-bottom: auto;
  }
  .name {
    font-size: 20px;
    font-weight: 600;
    line-height: 26px;
  }
  .what,
  .number {
    color: var(--key-num);
  }
  .what {
    font-size: 15px;
    font-weight: 500;
    line-height: 20px;
  }
  .number {
    position: absolute;
    top: 12px;
    right: 14px;
    font: 500 14px/1 var(--font-mono);
  }
  /* the way on: whole in the accent, as every button that is the next thing to do */
  .learn {
    background: var(--whole);
    box-shadow: 0 5px 0 oklch(from var(--c) 0.5 calc(c * 0.8) h);
    --sketch: var(--on-key);
  }
  .learn,
  .learn .what,
  .learn .number {
    color: var(--on-key);
  }
  /* by the room there is for the keys: smaller words, then two rows, and no pictures where a key is too low for one */
  @container (max-width: 760px) {
    .name {
      font-size: 17px;
      line-height: 22px;
    }
    .learn .number {
      display: none; /* it would stand on the picture */
    }
  }
  @container (max-height: 117px) {
    .sketch {
      display: none;
    }
    .tile {
      justify-content: center;
      padding-block: 4px;
    }
  }
  @container (min-width: 560.01px) and (max-width: 760px) and (max-height: 117px) {
    .learn .what {
      display: none;
    }
  }
  @container (max-width: 560px) {
    .choice {
      max-height: 272px;
      grid-template-columns: 1fr 1fr;
      gap: 15px 10px;
    }
  }
  @container (max-width: 560px) and (max-height: 239px) {
    .sketch,
    .number {
      display: none;
    }
    .tile {
      justify-content: center;
      padding-block: 4px;
    }
  }
  @container (max-width: 320px) and (max-height: 239px) {
    .learn .what {
      display: none;
    }
  }
</style>
