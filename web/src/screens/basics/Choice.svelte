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
  import Scene from "./Scene.svelte";
  import Sketch from "./Sketch.svelte";

  let { corner, open }: { corner: Snippet; open: (game: Game) => void } = $props();

  const records = recordsOf(kept("games", null));
  // the letters open in Learn, none while the server does not answer. Whoever has more of them than Learn starts with
  // goes on there
  const letters = $derived(app.learn?.letters.slice(0, app.learn.unlocked).map((l) => l.char) ?? []);
  const n = $derived(letters.length);
  const begun = $derived(n > (app.learn?.start ?? 0));
  const learn = () => app.go("learn");

  // the last word of the steps may still be typed on: a key means something here only after a moment
  const from = untrack(() => performance.now()) + VIEW_MS;
  keys((e) => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.repeat) return;
    // by its place: on a French or a Czech keyboard these keys give a digit only with Shift
    const digit = /^(?:Digit|Numpad)([1-3])$/.exec(e.code);
    const game = digit && GAMES[Number(digit[1]) - 1];
    if (!game && e.key !== "Enter") return;
    e.preventDefault();
    if (e.timeStamp < from) return;
    if (game) open(game);
    else learn();
  });

  board(Layer.screen, () => ({ caps: fullCaps(letters) }));
</script>

<Scene title={T.games.title} how={n ? "" : T.server} {corner}>
  <div class="choice">
    {#each GAMES as game, i (game)}
      {@render tile(game, T.games.name[game], records[game] ? T.games.best(records[game]) : T.games.what[game], `${i + 1}`, () => open(game))}
    {/each}
    {#if begun}
      {@render tile("learn", T.toLearn.go, T.letter.openOf(n, app.learn?.letters.length ?? n), "enter", learn)}
    {:else}
      {@render tile("learn", T.basics.start, T.what.learn, "enter", learn)}
    {/if}
  </div>
</Scene>

{#snippet tile(picture: Game | "learn", name: string, what: string, key: string, press: () => void)}
  <button type="button" class={["tile hue", { learn: picture === "learn" }]} aria-keyshortcuts={key === "enter" ? "Enter" : key} onclick={once(press)}>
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
    grid-template-columns: repeat(3, 1fr) calc(25% + 12px);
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
    background: var(--key);
    box-shadow:
      inset 0 1px 0 var(--key-edge),
      0 5px 0 var(--key-side);
    text-align: left;
    transition:
      translate 120ms var(--ease),
      scale 120ms var(--ease);
  }
  .tile:hover {
    translate: 0 -2px;
  }
  .sketch {
    margin: 0 18px auto 0; /* beside it stands the key's number */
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
    margin-left: 24px; /* it is no game */
    background: var(--whole);
    box-shadow: 0 5px 0 oklch(from var(--c) 0.5 calc(c * 0.8) h);
    --sketch: var(--on-key);
  }
  .learn,
  .learn .what,
  .learn .number {
    color: var(--on-key);
  }
  /* a key here needs less height than a picture (Scene.svelte), and must not reach the board in a low window */
  :global(.exercise:has(.choice)) {
    min-height: 72px;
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
  @container (max-height: 90px) {
    .learn .number {
      display: none; /* it would stand on the name */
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
    .learn {
      margin-left: 0;
    }
  }
  @container (max-width: 320px) {
    .tile {
      padding-inline: 10px; /* the Russian words of the way on to Learn keep to its height */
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
  @media (forced-colors: active) {
    .tile {
      outline: 1px solid CanvasText;
    }
    .tile:focus-visible {
      outline-width: 3px;
    }
    .learn {
      --sketch: HighlightText;
      forced-color-adjust: none;
      background: Highlight;
      box-shadow: none;
      color: HighlightText;
    }
    .learn :is(.what, .number) {
      color: HighlightText;
    }
  }
</style>
