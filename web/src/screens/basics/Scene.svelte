<script lang="ts">
  // The place of an exercise or a mini-game above the board: its name and what to do on the left, a corner on the right,
  // and under them the picture, with a hand on either side that shows the finger to press with.
  import type { Snippet } from "svelte";
  import { T } from "../../core/texts.svelte";
  import { paced } from "../../typing/boardState.svelte";
  import Hand from "../../ui/Hand.svelte";

  let { title, how, others = [], paused, label = title, lit, free = false, corner, children }: {
    title: string;
    how: string;
    /** what a game says at its other moments: they keep their room, so nothing moves when the text changes */
    others?: string[];
    /** the game waits, and says so in place of what to do; undefined: nothing here waits */
    paused?: boolean;
    /** the accessible name of the whole place */
    label?: string;
    /** the finger to press with, by its code, "" for none; undefined: no hands */
    lit?: string;
    /** the picture may be drawn over the board */
    free?: boolean;
    corner: Snippet;
    children: Snippet;
  } = $props();

  const says = $derived(paused ? T.games.paused : how);
  const texts = $derived([...new Set([how, ...others, ...(paused === undefined ? [] : [T.games.paused])])]);
  const finger = paced(() => lit ?? ""); // as the lit key on the board
</script>

<section class={["lesson flex h-full flex-col", { free }]} aria-label={label}>
  <div class="top">
    {#key title}
      <div class="head appear">
        <h2 class="title">{title}</h2>
        <p class={["how", { live: paused !== undefined }]}>{#each texts as text (text)}<span class={{ off: text !== says }}>{text}</span>{/each}</p>
      </div>
    {/key}
    {@render corner()}
  </div>
  <div class="exercise">
    {#if lit !== undefined}<span class="side"><Hand lit={finger()} /></span>{/if}
    <div class="picture">{@render children()}</div>
    {#if lit !== undefined}<span class="side"><Hand right lit={finger()} /></span>{/if}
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
    font-size: 32px;
    font-weight: 600;
    line-height: 38px;
    letter-spacing: -0.02em;
    white-space: nowrap;
  }
  .how {
    display: grid;
    margin-top: 4px;
    color: var(--sub);
    font-size: 17px;
    font-weight: 500;
    line-height: 24px;
  }
  /* what to do right now in a game: it changes, so it is read again and again */
  .how.live {
    color: var(--ink);
  }
  .how > span {
    grid-area: 1 / 1;
  }
  .how > .off {
    visibility: hidden;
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
    gap: 44px;
  }
  .side {
    flex: none;
  }
  /* beside the column where the window has the room, so the exercise is as wide as the keyboard */
  @media (min-width: 77em) {
    .side {
      position: absolute;
      top: 50%;
      right: calc(100% + 44px);
      translate: 0 -50%;
    }
    .picture + .side {
      right: auto;
      left: calc(100% + 44px);
    }
  }
  /* the keyboard says the same: in a narrow window the exercise has the whole width. No shift down there: the container
     scrolls and would cut it off */
  @media (max-width: 53.94em) {
    .side {
      display: none;
    }
  }
  @media (max-width: 47.94em) {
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
  /* containment would keep what is drawn over the board under it */
  .free .picture {
    container-type: normal;
  }
  /* a narrow window: what to do has the whole width, under the name and the corner */
  @media (max-width: 39.94em) {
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
      font-size: 26px;
    }
    .how {
      grid-row: 2;
      grid-column: 1 / -1;
    }
  }
  /* a low window: the name and what to do in one row, and the picture may reach over the gap above the board */
  @media (max-height: 39.99em) and (min-width: 40em) {
    .head {
      display: flex;
      align-items: baseline;
      gap: 14px;
    }
    .title {
      font-size: 26px;
      line-height: 32px;
    }
    .how {
      margin-top: 0;
      font-size: 16px;
    }
    .exercise {
      margin-top: calc(6px + var(--lower));
    }
    :global(.scrolls:has(> .lesson)) {
      overflow: visible;
    }
  }
  :global(.scrolls:has(> .lesson.free)) {
    overflow: visible;
  }
</style>
