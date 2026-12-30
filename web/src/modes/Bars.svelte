<script lang="ts" module>
  /** Bar is one word, or one step of a letter of Learn to 100 %. */
  export interface Bar {
    /** of the whole height, 0 to 1 */
    high: number;
    miss: boolean;
    /** right, but it does not count */
    slow?: boolean;
    word?: string;
    tip?: string;
  }
</script>

<script lang="ts">
  // The bars in the line under the text: as high as a word was fast, red with a
  // mistake, grey when it was right but does not count. Each one still to come has its low place.
  import { tip } from "../ui/tip";

  const LEAST = 0.14; // the slowest has a bar too

  let { bars, slots, ink }: { bars: Bar[]; slots: number; /** the colour of those with no mistake */ ink?: string } = $props();
</script>

<div class="bars" style:--ink-bar={ink} aria-hidden="true">
  {#each bars as bar, i (i)}
    <span class={["slot", { miss: bar.miss, slow: bar.slow }]} data-word={bar.word} {@attach tip(() => bar.tip ?? "")}
      ><i style:--high={Math.min(1, Math.max(LEAST, bar.high))}></i></span
    >
  {/each}
  {#each { length: slots - bars.length } as _, i (i)}<span class="slot empty"></span>{/each}
</div>

<style>
  /* on the line the numbers stand on, from them to the end of the text and the board: its places are the words of the
     round, so how full it is says how far the round is */
  .bars {
    display: flex;
    flex: 1;
    min-width: 0;
    height: calc(var(--digits) * 0.74); /* the digits themselves, without the room over them */
  }
  /* as wide as its share, so the pointer finds one of them everywhere along the bars */
  .slot {
    position: relative;
    flex: 1;
    overflow: hidden;
  }
  .slot i {
    position: absolute;
    inset: 0 24%;
    border-radius: 3px 3px 0 0;
    background: var(--ink-bar, var(--good-round));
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
  .miss i {
    background: var(--bad);
  }
  .slow i {
    background: var(--off);
  }
  /* the place of a word still to come */
  .empty::after {
    content: "";
    position: absolute;
    inset: auto 24% 0;
    height: 3px;
    border-radius: 1px;
    background: var(--ghost);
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
