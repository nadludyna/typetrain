<script lang="ts" module>
  /** Bar is one word of Reinforce or one press of Learn. */
  export interface Bar {
    /** of the whole height, 0 to 1 */
    high: number;
    /** the colour of one that was fast enough, "" for one that was not */
    lit: string;
    miss: boolean;
    word?: string;
    tip?: string;
  }
</script>

<script lang="ts">
  // The bars in the line under the text: as high as a word or a press was fast, in colour where that was enough, red for a
  // mistake. Each one still to come has its low place.
  import { tip } from "../ui/tip";

  const LEAST = 0.14; // the slowest has a bar too

  let { bars, slots }: { bars: Bar[]; slots: number } = $props();
</script>

<div class="bars" style:--n={slots} aria-hidden="true">
  {#each bars as bar, i (i)}
    <span class={["slot", { miss: bar.miss, lit: bar.lit }]} data-word={bar.word} style:--lit={bar.lit || undefined} {@attach tip(() => bar.tip ?? "")}
      ><i style:--high={Math.min(1, Math.max(LEAST, bar.high))}></i></span
    >
  {/each}
  {#each { length: slots - bars.length } as _, i (i)}<span class="slot empty"></span>{/each}
</div>

<style>
  /* on the line the numbers stand on, and as high as they are. As wide as all the words of the round, so what stands after
     the bars does not move */
  .bars {
    --pitch: min(10px, 300px / var(--n));
    display: flex;
    flex: none;
    width: calc(var(--n) * var(--pitch));
    height: calc(var(--digits) * 0.74);
  }
  /* as wide as its share, so the pointer finds one of them everywhere along the bars */
  .slot {
    --air: min(2px, var(--pitch) / 6);
    position: relative;
    flex: 0 0 var(--pitch);
    overflow: hidden;
  }
  .slot i {
    position: absolute;
    inset: 0 var(--air);
    border-radius: min(3px, var(--pitch) / 4) min(3px, var(--pitch) / 4) 0 0;
    background: var(--accent-line);
    translate: 0 calc((1 - var(--high)) * 100%);
    transition:
      translate 380ms var(--ease),
      background-color 380ms var(--ease);
    animation: grow 380ms var(--ease) backwards;
  }
  @keyframes grow {
    from {
      translate: 0 100%;
    }
  }
  .lit i {
    background: var(--lit);
  }
  .miss i {
    background: var(--bad);
  }
  /* the place of a word still to come */
  .empty::after {
    content: "";
    position: absolute;
    inset: auto var(--air) 0;
    height: 3px;
    border-radius: 1px;
    background: var(--ghost);
  }
  /* the numbers and the news need the room */
  @container (max-width: 43.75rem) {
    .bars {
      display: none;
    }
  }
  @media (forced-colors: active) {
    .slot i {
      forced-color-adjust: none;
      background: CanvasText;
    }
    .miss i {
      background: none;
      border: 1px solid CanvasText;
    }
    .empty::after {
      forced-color-adjust: none;
      background: GrayText;
    }
  }
</style>
