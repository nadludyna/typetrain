<script lang="ts">
  // The place of an exercise, or of the end of Basics, above the board: its name and what to do on the left, a corner on
  // the right, and under them the picture.
  import type { Snippet } from "svelte";

  let { title, how, label = title, corner, children }: {
    title: string;
    how?: string;
    /** the accessible name of the whole place */
    label?: string;
    /** what else opens from here; the end of Basics has it all in its picture */
    corner?: Snippet;
    children: Snippet;
  } = $props();
</script>

<section class="lesson flex h-full flex-col" aria-label={label}>
  <div class="top">
    {#key title}
      <div class={["head appear", { alone: !how }]}>
        <h2 class="title">{title}</h2>
        {#if how}<p class="how">{how}</p>{/if}
      </div>
    {/key}
    {@render corner?.()}
  </div>
  <div class="exercise">
    <div class="picture">{@render children()}</div>
  </div>
</section>

<style>
  .top {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 24px;
  }
  .head {
    min-width: 0;
  }
  .title {
    font-size: calc(var(--name) * var(--label));
    font-weight: 600;
    line-height: calc(36px * var(--label));
    letter-spacing: -0.02em;
    white-space: nowrap;
  }
  /* with nothing under it the name stands right over the picture, which keeps its place from one screen to the next */
  .alone .title {
    margin-top: calc(66px - 36px * var(--label));
  }
  .how {
    margin-top: 4px;
    color: var(--sub);
    font-size: calc(var(--say) * var(--label));
    font-weight: 500;
    line-height: calc(26px * var(--label));
  }
  /* shifted down by --lower, into the gap above the board, to keep the keys away from the instruction above them */
  .exercise {
    --lower: calc(var(--kb-gap) / 4);
    position: relative;
    display: flex;
    min-height: 96px;
    flex: 1;
    margin-top: calc(10px + var(--lower));
    margin-bottom: calc(-1 * var(--lower));
    align-items: center;
  }
  /* no shift down in a narrow window: the container scrolls and would cut it off */
  @media (max-width: 47.94em) and (min-height: 41em), (max-width: 47.94em) and (orientation: portrait) {
    .exercise {
      --lower: 0px;
    }
  }
  .picture {
    position: relative;
    align-self: stretch;
    flex: 1;
    min-width: 0;
    container-type: size;
  }
  /* a narrow window: what to do has the whole width, under the name and the corner */
  @media (max-width: 39.94em) and (orientation: portrait) {
    .top {
      display: grid;
      grid-template-columns: 1fr auto;
      align-items: center;
      gap: 0 12px;
    }
    .head {
      display: contents;
    }
    .title {
      font-size: var(--name);
    }
    .how {
      grid-row: 2;
      grid-column: 1 / -1;
    }
  }
  /* the narrowest: a long name takes two rows beside the corner */
  @media (max-width: 22.4em) and (orientation: portrait) {
    .top {
      grid-template-columns: minmax(0, 1fr) auto;
    }
    .title {
      line-height: 30px;
      white-space: normal;
    }
  }
</style>
