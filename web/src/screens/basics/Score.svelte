<script lang="ts">
  // The corner of a mini-game: the lives left, where the game has them, the score and the record.
  import { LIVES } from "../../core/games";
  import { T } from "../../core/texts.svelte";

  let { score, best, lives }: { score: number; best: number; lives?: number } = $props();
</script>

<div class="score">
  {#if lives !== undefined}
    <span class="lives" role="img" aria-label={T.games.lives(lives)}>
      {#each { length: LIVES } as _, i (i)}<i class:lost={i >= lives}></i>{/each}
    </span>
  {/if}
  <b class="now" role="img" aria-label={T.games.score(score)}>{score}</b>
  {#if best}<span class="best">{T.games.best(best)}</span>{/if}
</div>

<style>
  .score {
    display: grid;
    flex: none;
    grid-template-columns: auto auto;
    align-items: center;
    justify-items: end;
    column-gap: 16px;
  }
  .now {
    grid-column: 2;
    min-width: 2ch;
    color: var(--accent-line);
    font: 600 32px/38px var(--font-mono);
    letter-spacing: -0.04em;
    text-align: right;
  }
  .best {
    grid-column: 1 / -1;
    margin-top: 4px;
    color: var(--sub);
    font-size: 17px;
    font-weight: 500;
    line-height: 24px;
  }
  .lives {
    display: flex;
    gap: 5px;
  }
  /* small keys: one goes out with each life */
  .lives i {
    width: 14px;
    height: 13px;
    border-radius: 4px;
    background: var(--accent-line);
    transition: background-color 260ms var(--ease);
  }
  .lives .lost {
    background: var(--ghost);
  }
  /* in one row where the name and what to do are in one, or what to do has its own */
  @media (max-height: 39.99em), (max-width: 39.94em) {
    .score {
      display: flex;
      align-items: baseline;
    }
    .now {
      font-size: 26px;
      line-height: 32px;
    }
    .best {
      order: -1;
      margin-top: 0;
      font-size: 16px;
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
    .lives i {
      forced-color-adjust: none;
      background: CanvasText;
    }
    .lives .lost {
      background: Canvas;
      outline: 1px solid GrayText;
    }
  }
</style>
