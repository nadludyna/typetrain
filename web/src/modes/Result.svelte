<script lang="ts">
  // The end of a round, in the place of its text, the same in Learn and Reinforce: what the round got on the left, over the
  // words that had a mistake, and the button that goes on at the right end of the text. The row over it, the line under it
  // and the board stay as the round left them, and nothing goes on by itself: Enter does, or the button.
  import { linear } from "svelte/easing";
  import { fade } from "svelte/transition";
  import { ms } from "../core/motion";
  import { cardKeys } from "./cardKeys";
  import type { RoundResult } from "./result";

  let { result, go, open }: {
    result: RoundResult;
    go: () => void;
    /** false once the next text is there: the result only fades out over it */
    open: () => boolean;
  } = $props();

  const OUT_MS = 100;

  let card = $state<HTMLElement>();
  cardKeys(() => [{ key: "Enter", go }], () => card, () => open());
</script>

<div bind:this={card} class="place" role="status" data-result out:fade|global={{ duration: ms(OUT_MS), easing: linear }}><div class="result">
  <div class="got">
    <h2>{result.title}</h2>
    {#if result.flaws.length}<p class="words">{#each result.flaws as word, i (i)}<span class="flaw">{#each word as { char, bad, extra }, j (j)}<i class={extra ? "extra" : { bad }}>{extra ? "+" : ""}{char}</i>{/each}</span>{" "}{/each}</p>{/if}
  </div>
  <button type="button" aria-keyshortcuts="Enter" onclick={go}><span>{result.next}</span><kbd aria-hidden="true">Enter</kbd></button>
</div></div>

<style>
  .place {
    height: 100%;
    container-type: size;
    /* from the moment the text has gone (typing/Text.svelte, away): the two are never seen together */
    animation: fade 180ms 130ms var(--ease) backwards;
  }
  .result {
    display: flex;
    height: 100%;
    align-items: center;
    justify-content: space-between;
    gap: 32px;
  }
  .got {
    min-width: 0;
  }
  h2 {
    color: var(--ink);
    font-size: calc(28px * var(--label));
    font-weight: 600;
    letter-spacing: -0.015em;
    line-height: calc(36px * var(--label));
    text-wrap: balance;
  }
  /* two lines: the words that have no room in them stay out */
  .words {
    max-height: calc(72px * var(--label));
    margin-top: 6px;
    overflow: hidden;
    color: var(--sub);
    font: 500 calc(24px * var(--label))/calc(36px * var(--label)) var(--font-mono);
  }
  .flaw {
    display: inline-block;
    margin-right: 1ch;
  }
  .words i {
    font-style: normal;
  }
  .bad {
    border-radius: 3px;
    background: var(--bad-soft-ink);
    color: var(--bad);
  }
  /* beside the word, not in it: no patch, as over the text */
  .extra {
    margin-left: 0.4ch;
    color: var(--bad);
  }
  button {
    display: flex;
    flex: none;
    align-items: baseline;
    gap: 14px;
    padding: 14px 20px;
    border-radius: var(--round);
    background: var(--key);
    color: var(--ink);
    font-size: calc(18px * var(--label));
    font-weight: 600;
    line-height: calc(24px * var(--label));
    transition: background-color 90ms var(--ease);
  }
  button:hover {
    background: color-mix(in srgb, var(--ink) 8%, var(--key));
  }
  kbd {
    color: var(--sub);
    font: 500 calc(14px * var(--label)) / 1 var(--font-ui);
  }
  /* a narrow window: the button under the words */
  @container (max-width: 40rem) and (min-height: 130.01px) {
    .result {
      flex-direction: column;
      align-items: flex-start;
      gap: 8px;
    }
    .words {
      max-height: calc(36px * var(--label));
    }
    button {
      padding: 10px 16px;
    }
  }
  /* the place of two lines of text */
  @container (max-height: 130px) {
    .result {
      gap: 20px;
    }
    h2 {
      font-size: 22px;
      line-height: 28px;
    }
    .words {
      max-height: 32px;
      margin-top: 2px;
      font-size: 20px;
      line-height: 32px;
    }
    button {
      padding: 10px 16px;
      font-size: 17px;
    }
  }
  @container (max-height: 130px) and (max-width: 30rem) {
    h2 {
      font-size: 18px;
      line-height: 24px;
    }
    button {
      padding: 8px 12px;
      font-size: 15px;
    }
    kbd {
      display: none;
    }
  }
  /* of one: what the round got, and the way on */
  @container (max-height: 80px) {
    .words {
      display: none;
    }
  }
  @media (forced-colors: active) {
    .bad {
      outline: 1px solid CanvasText;
      outline-offset: -1px;
    }
    button {
      outline: 1px solid ButtonText;
    }
  }
</style>
