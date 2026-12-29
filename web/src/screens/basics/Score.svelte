<script lang="ts">
  // The corner of a mini-game: the lives left, where the game has them, the score and the record.
  import { LIVES } from "../../core/games";
  import { T } from "../../core/texts.svelte";

  const HEART = "M12 20.5C7 16.6 3 13 3 8.8A4.8 4.8 0 0 1 12 6.4a4.8 4.8 0 0 1 9 2.4c0 4.2-4 7.8-9 11.7z";

  let { score, best, lives }: { score: number; best: number; lives?: number } = $props();
</script>

<div class="score">
  {#if lives !== undefined}
    <span class="lives" role="img" aria-label={T.games.lives(lives)}>
      {#each { length: LIVES } as _, i (i)}<svg class={{ lost: i >= lives }} viewBox="0 0 24 24" aria-hidden="true"><path d={HEART} /></svg>{/each}
    </span>
  {/if}
  <span class="points" role="img" aria-label={T.games.score(score)}><small>{T.games.points}</small><b class="now">{score}</b></span>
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
  .points {
    display: flex;
    grid-column: 2;
    align-items: baseline;
    gap: 10px;
  }
  .points small {
    color: var(--sub);
    font-size: 17px;
    font-weight: 500;
  }
  .now {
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
  /* one heart goes out with each life */
  .lives svg {
    width: 22px;
    height: 22px;
    fill: var(--bad);
    transition: fill 260ms var(--ease);
  }
  .lives .lost {
    fill: var(--ghost);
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
    .points small {
      display: none;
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
