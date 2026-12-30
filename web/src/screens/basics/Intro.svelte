<script lang="ts">
  // How to play a mini-game, before its first round: three steps with a picture each, and the space bar
  // that starts it, whole in the accent. The board is already as the game begins with it.
  import { LETTERS } from "../../core/basics";
  import { echoStage, type Game, LIVES, newBlind, rainStage } from "../../core/games";
  import { fingerOf, typed } from "../../core/keys";
  import { keys } from "../../core/route.svelte";
  import { T } from "../../core/texts.svelte";
  import { board, Layer } from "../../typing/boardState.svelte";
  import { fullCaps, unlabelled } from "../../typing/caps";
  import Scene from "./Scene.svelte";
  import Score from "./Score.svelte";
  import Sketch from "./Sketch.svelte";

  let { game, best, start, leave }: { game: Game; best: number; start: () => void; leave: () => void } = $props();

  const CAPS = {
    echo: fullCaps(echoStage(0).letters),
    rain: fullCaps(rainStage(0).letters),
    blind: unlabelled(fullCaps(LETTERS), newBlind().blank),
  };

  keys((e) => {
    const go = e.key === "Enter" || typed(e) === " ";
    if (!go || e.repeat || e.altKey || e.ctrlKey || e.metaKey) return;
    e.preventDefault();
    start();
  });
  board(Layer.screen, () => ({
    caps: CAPS[game],
    space: { label: T.games.go, strong: true, pick: start },
    back: leave,
  }));
</script>

<Scene title={T.games.name[game]} how={T.games.what[game]} lit={fingerOf(" ")}>
  {#snippet corner()}<Score score={0} {best} lives={game === "blind" ? undefined : LIVES} />{/snippet}
  <ol class="steps tray">
    {#each T.games.steps[game] as text, i (i)}
      <li>
        <div class="head">
          <span class="sketch"><Sketch picture="{game}{i as 0 | 1 | 2}" /></span>
          <b aria-hidden="true">0{i + 1}</b>
        </div>
        <span class="text">{text}</span>
      </li>
    {/each}
  </ol>
</Scene>

<style>
  .steps {
    position: absolute;
    inset: 0;
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 10px;
    padding: 12px;
    border-radius: 20px;
    background: var(--tray);
    box-shadow: var(--board-shadow);
  }
  li {
    display: flex;
    min-width: 0;
    flex-direction: column;
    justify-content: space-between;
    gap: 10px;
    padding: 12px 14px;
    border-radius: var(--round);
    background: var(--key);
    box-shadow: inset 0 1px 0 var(--key-edge);
  }
  .head {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 8px;
  }
  .text {
    font-size: 15px;
    font-weight: 500;
    line-height: 20px;
    text-wrap: pretty;
  }
  b {
    display: inline-flex;
    flex: none;
    align-items: center;
    padding: 4px 7px;
    border-radius: 6px;
    background: color-mix(in srgb, var(--ink) 7%, transparent);
    color: var(--sub);
    font: 600 12px/1 var(--font-mono);
  }
  /* by the room there is: no pictures in a low place, smaller words in a narrow one */
  @container (max-height: 132px) {
    .steps {
      padding: 8px;
      gap: 8px;
    }
    li {
      justify-content: center;
      gap: 6px;
      padding: 8px 12px;
    }
    .sketch {
      display: none;
    }
  }
  @container (max-width: 700px) {
    .steps {
      gap: 8px;
      padding: 8px;
    }
    li {
      padding: 10px;
    }
    .text {
      font-size: 14px;
      line-height: 18px;
    }
  }
  @container (max-width: 480px) {
    .sketch {
      display: none;
    }
    .steps {
      grid-template-columns: 1fr;
      gap: 6px;
      padding: 8px;
    }
    li {
      flex-direction: row;
      align-items: center;
      justify-content: flex-start;
      padding: 6px 10px;
    }
  }
  @media (forced-colors: active) {
    .steps {
      outline: 1px solid GrayText;
    }
    li {
      outline: 1px solid CanvasText;
    }
  }
</style>
