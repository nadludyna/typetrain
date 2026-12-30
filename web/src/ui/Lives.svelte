<script lang="ts">
  // The lives left, as hearts: in a mini-game and in a check of Learn. The next one to come back fills up from below.
  import { T } from "../core/texts.svelte";

  const HEART = "M12 20.5C7 16.6 3 13 3 8.8A4.8 4.8 0 0 1 12 6.4a4.8 4.8 0 0 1 9 2.4c0 4.2-4 7.8-9 11.7z";

  let { left, of, extra = 0, heal = 0 }: { left: number; of: number; /** how many of them were added, after a plus */ extra?: number; /** how much of the next life is back, 0 to 1 */ heal?: number } = $props();
</script>

<span class="lives" role="img" aria-label={T.games.lives(left)}>
  {#each { length: of } as _, i (i)}{#if extra && i === of - extra}<svg class="plus" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>{/if}<svg class={{ lost: i >= left }} viewBox="0 0 24 24" aria-hidden="true"><path d={HEART} />{#if i === left}<path class="heal" d={HEART} style:clip-path="inset({(1 - heal) * 100}% 0 0 0)" />{/if}</svg>{/each}
</span>

<style>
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
  .lives .plus {
    width: 14px;
    fill: none;
    stroke: var(--sub);
    stroke-linecap: round;
    stroke-width: 3;
  }
  .heal {
    fill: var(--bad);
    transition: clip-path 260ms var(--ease);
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
