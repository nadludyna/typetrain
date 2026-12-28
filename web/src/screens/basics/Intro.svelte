<script lang="ts">
  // How to play a mini-game, before its first round: what to reach, three steps with a picture each, and the space bar
  // that starts it, whole in the accent. The board is already as the game begins with it.
  import { LETTERS } from "../../core/basics";
  import { BLIND_MS, echoStage, type Game, LIVES, newBlind, rainStage } from "../../core/games";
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
  const goal = $derived(game === "blind" ? T.games.goal.blind(BLIND_MS / 1000) : T.games.goal[game]);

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

<Scene title={T.games.name[game]} how={goal} lit={fingerOf(" ")}>
  {#snippet corner()}<Score score={0} {best} lives={game === "blind" ? undefined : LIVES} />{/snippet}
  <ol class="steps">
    {#each T.games.steps[game] as text, i (i)}
      <li>
        <span class="sketch"><Sketch picture="{game}{i as 0 | 1 | 2}" /></span>
        <span class="text"><b aria-hidden="true">{i + 1}</b>{text}</span>
      </li>
    {/each}
  </ol>
</Scene>

<style>
  .steps {
    position: absolute;
    inset: 0;
    display: grid;
    align-content: center;
    grid-template-columns: repeat(3, 1fr);
    gap: 28px;
  }
  li {
    display: flex;
    min-width: 0;
    flex-direction: column;
    gap: 14px;
  }
  .text {
    display: grid;
    grid-template-columns: auto 1fr;
    gap: 10px;
    font-size: 17px;
    font-weight: 500;
    line-height: 23px;
    text-wrap: pretty;
  }
  b {
    color: var(--accent-line);
    font: 600 17px/23px var(--font-mono);
  }
  /* by the room there is: no pictures in a low place, smaller words in a narrow one */
  @container (max-height: 125px) {
    .sketch {
      display: none;
    }
  }
  @container (max-width: 700px) {
    .steps {
      gap: 16px;
    }
    .text {
      gap: 7px;
      font-size: 15px;
      line-height: 19px;
    }
    b {
      font-size: 15px;
      line-height: 19px;
    }
  }
  @container (max-width: 480px) {
    .sketch {
      display: none;
    }
    .steps {
      grid-template-columns: 1fr;
      gap: 6px;
    }
  }
</style>
