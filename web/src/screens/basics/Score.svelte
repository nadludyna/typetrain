<script lang="ts">
  // The corner of a mini-game: the lives left, where the game has them, the score and the record. A lost heart fills up
  // again with every right answer in a row; the record goes on with the score that has beaten it.
  import { LIVES } from "../../core/games";
  import { T } from "../../core/texts.svelte";

  const HEART = "M12 20.5C7 16.6 3 13 3 8.8A4.8 4.8 0 0 1 12 6.4a4.8 4.8 0 0 1 9 2.4c0 4.2-4 7.8-9 11.7z";

  let { score, best, lives, heal = 0 }: { score: number; best: number; lives?: number; /** how much of the next life is back, 0 to 1 */ heal?: number } =
    $props();
  const beaten = $derived(best > 0 && score > best);
</script>

<div class="score">
  {#if lives !== undefined}
    <span class="lives" role="img" aria-label={T.games.lives(lives)}>
      {#each { length: LIVES } as _, i (i)}<svg class={{ lost: i >= lives }} viewBox="0 0 24 24" aria-hidden="true"><path d={HEART} />{#if i === lives}<path class="heal" d={HEART} style:clip-path="inset({(1 - heal) * 100}% 0 0 0)" />{/if}</svg>{/each}
    </span>
    <span class="sep" aria-hidden="true"></span>
  {/if}
  <span class="points" role="img" aria-label={T.games.score(score)}><small>{T.games.points}</small>{#key score}<b class={["now", { up: score }]}>{score}</b>{/key}</span>
  {#if best}<span class={["best", { beaten }]}>{T.games.best(Math.max(best, score))}</span>{/if}
</div>

<style>
  .score {
    display: grid;
    flex: none;
    grid-template-columns: auto auto auto;
    align-items: center;
    justify-items: end;
    column-gap: 14px;
  }
  .sep {
    width: 1px;
    height: 18px;
    background: var(--ghost);
  }
  .points {
    display: flex;
    grid-column: 3;
    align-items: baseline;
    gap: 8px;
  }
  .points small {
    color: var(--sub);
    font-size: 15px;
    font-weight: 500;
  }
  .now {
    min-width: 2ch;
    color: var(--ink);
    font: 600 30px/36px var(--font-mono);
    letter-spacing: -0.04em;
    text-align: right;
  }
  .up {
    animation: up 220ms var(--ease);
  }
  @keyframes up {
    35% {
      translate: 0 -4px;
    }
  }
  .best {
    grid-column: 1 / -1;
    margin-top: 2px;
    color: var(--sub);
    font-size: 15px;
    font-weight: 500;
    line-height: 22px;
  }
  .beaten {
    color: var(--ink);
  }
  .lives {
    display: flex;
    align-items: center;
    gap: 5px;
  }
  /* one heart goes out with each life */
  .lives svg {
    width: 20px;
    height: 20px;
    fill: var(--bad);
    transition: fill 260ms var(--ease);
  }
  .lives .lost {
    fill: var(--ghost);
  }
  .heal {
    fill: var(--bad);
    transition: clip-path 260ms var(--ease);
  }
  /* in one row where the name and what to do are in one, or what to do has its own */
  @media (max-height: 39.99em), (max-width: 39.94em) {
    .score {
      display: flex;
      align-items: center;
      gap: 12px;
    }
    .now {
      font-size: 26px;
      line-height: 32px;
    }
    .points small {
      display: none;
    }
    .best {
      order: -1;
      margin-top: 0;
      font-size: 15px;
    }
  }
  /* a laptop at 200 % zoom: what to do needs the room, or its third line would push the game under the board. The record is
     on the choice of games and at the end too */
  @media (max-width: 47.94em) and (max-height: 39.99em) {
    .best {
      display: none;
    }
  }
  @media (forced-colors: active) {
    .lives svg {
      fill: CanvasText;
    }
    .lives .lost {
      fill: Canvas;
      stroke: GrayText;
      stroke-width: 2;
    }
  }
</style>
