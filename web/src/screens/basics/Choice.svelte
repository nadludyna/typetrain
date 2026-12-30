<script lang="ts">
  // The end of Basics, open at any time, which says what comes next once every step is done: the mini-games to choose from and, outlined in the accent, the way on to Learn.
  // The keys 1, 2 and 3 open the games, Enter opens Learn.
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

  let { corner, ended, open }: { corner: Snippet; /** every step is done */ ended: boolean; open: (game: Game) => void } = $props();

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

<Scene title={ended ? T.basics.end.title : T.games.title} how={!n ? T.server : ended ? T.basics.end.next : ""} {corner}>
  <div class={["choice tray", { ended }]}>
    {#each GAMES as game, i (game)}
      {@render tile(game, T.games.name[game], records[game] ? T.games.best(records[game]) : T.games.what[game], `${i + 1}`, () => open(game))}
    {/each}
    <span class="sep" aria-hidden="true"></span>
    {#if begun}
      {@render tile("learn", T.toLearn.go, T.letter.openOf(n, app.learn?.letters.length ?? n), "enter", learn)}
    {:else}
      {@render tile("learn", T.basics.start, T.what.learn, "enter", learn)}
    {/if}
  </div>
</Scene>

{#snippet tile(picture: Game | "learn", name: string, what: string, key: string, press: () => void)}
  <button type="button" class={["tile", { learn: picture === "learn" }]} aria-keyshortcuts={key === "enter" ? "Enter" : key} onclick={once(press)}>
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
    max-height: 152px;
    grid-template-columns: repeat(3, minmax(0, 1fr)) 1px minmax(0, 1.06fr);
    grid-auto-rows: 1fr;
    gap: 10px;
    padding: 12px 12px 16px;
  }
  .sep {
    margin: 10px 2px;
    background: var(--ghost);
    opacity: 0.65;
  }
  .tile {
    position: relative;
    display: flex;
    min-width: 0;
    flex-direction: column;
    padding: 11px 14px 9px;
    border-radius: var(--round);
    background: var(--key);
    box-shadow:
      inset 0 1px 0 var(--key-edge),
      0 4px 0 var(--key-side);
    text-align: left;
    transition:
      translate 120ms var(--ease),
      scale 120ms var(--ease);
  }
  .tile:hover {
    translate: 0 -2px;
  }
  .sketch {
    margin: 0 28px auto 0; /* beside it stands the key's shortcut chip */
  }
  .name {
    font-size: 19px;
    font-weight: 600;
    line-height: 24px;
  }
  .what,
  .number {
    color: var(--key-num);
  }
  .what {
    font-size: 14px;
    font-weight: 500;
    line-height: 19px;
  }
  .number {
    position: absolute;
    top: 10px;
    right: 12px;
    display: inline-flex;
    min-width: 22px;
    height: 22px;
    align-items: center;
    justify-content: center;
    padding-inline: 6px;
    border: 1px solid color-mix(in srgb, var(--ink) 10%, transparent);
    border-radius: 6px;
    background: color-mix(in srgb, var(--ink) 6%, transparent);
    font: 500 12px/1 var(--font-mono);
  }
  /* the way on: same keycap surface as its neighbours, singled out by an accent outline */
  .learn {
    box-shadow:
      inset 0 0 0 1.5px color-mix(in srgb, var(--accent-line) 78%, transparent),
      0 4px 0 var(--key-side);
  }
  .learn:hover {
    box-shadow:
      inset 0 0 0 1.5px var(--accent-line),
      0 4px 0 var(--key-side);
  }
  .learn .number {
    border-color: color-mix(in srgb, var(--accent-line) 42%, transparent);
    background: color-mix(in srgb, var(--accent-line) 12%, transparent);
    color: var(--accent-text);
  }
  /* a key here needs less height than a picture (Scene.svelte), and must not reach the board in a low window */
  :global(.exercise:has(.choice)) {
    min-height: 76px;
  }
  /* at the end of the steps there are two notes, one on each side: they keep a row of their own in a low window too */
  @media (min-height: 30em) and (max-height: 39.99em) and (min-width: 40em) {
    :global(.lesson:has(.choice.ended) .head) {
      display: block;
    }
  }
  /* a laptop at 200 % zoom has room for the name alone: the games and the way on to Learn stand right under it */
  @media (max-height: 29.99em) and (min-width: 40em) {
    :global(.lesson:has(.choice.ended) .how) {
      display: none;
    }
  }
  /* by the room there is for the keys: smaller words, then two rows, and no pictures where a key is too low for one */
  @container (max-width: 760px) {
    .choice {
      gap: 8px;
      padding: 8px 8px 12px;
    }
    .name {
      font-size: 17px;
      line-height: 22px;
    }
    .learn .number {
      display: none; /* it would stand on the picture */
    }
  }
  @container (max-height: 132px) {
    .sketch {
      display: none;
    }
    .choice {
      padding: 8px 8px 12px;
    }
    .tile {
      justify-content: center;
      padding-block: 4px;
    }
  }
  @container (max-height: 98px) {
    .learn .number {
      display: none; /* it would stand on the name */
    }
  }
  @container (min-width: 560.01px) and (max-width: 760px) and (max-height: 132px) {
    .learn .what {
      display: none;
    }
  }
  @container (max-width: 560px) {
    .choice {
      max-height: 272px;
      grid-template-columns: 1fr 1fr;
      gap: 12px 10px;
      padding: 10px 10px 14px;
    }
    .sep {
      display: none;
    }
  }
  @container (max-width: 320px) {
    .tile {
      padding-inline: 10px; /* the Russian words of the way on to Learn keep to its height */
    }
  }
  @container (max-width: 560px) and (max-height: 248px) {
    .sketch,
    .number {
      display: none;
    }
    .tile {
      justify-content: center;
      padding-block: 4px;
    }
  }
  @container (max-width: 320px) and (max-height: 248px) {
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
