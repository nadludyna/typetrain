<script lang="ts">
  // The end of a round, in the place of its text, the same in Learn and Reinforce: what the round got, how many words were
  // right the first time and which were not, why some of the words were there, and what comes next. The row over it, the
  // line under it and the board stay as the round left them, and nothing goes on by itself: Enter does, or the button.
  import { T } from "../core/texts";
  import { cardKeys } from "./cardKeys";
  import type { RoundResult } from "./result";

  let { result, go }: { result: RoundResult; go: () => void } = $props();

  let card = $state<HTMLElement>();
  cardKeys(() => [{ key: "Enter", go }], () => card);
</script>

<div bind:this={card} class="place appear" role="status" data-result><div class="result">
  <div class="got">
    <h2>{result.title}</h2>
    <p class="words"><span class="first">{result.flaws.length ? T.result.first(result.first, result.total) : T.result.clean}</span>{#each result.flaws as word, i (i)}<span class="flaw">{#each word as { char, bad }, j (j)}<i class={{ bad }}>{char}</i>{/each}</span>{" "}{/each}</p>
    {#if result.note}<p class="note">{result.note}</p>{/if}
  </div>
  <button type="button" aria-keyshortcuts="Enter" onclick={go}><span>{result.next}</span><kbd class="go-key">enter</kbd></button>
</div></div>

<style>
  .place {
    height: 100%;
    container-type: size;
  }
  .result {
    display: flex;
    height: 100%;
    flex-direction: column;
    justify-content: space-between;
    padding-block: 6px 8px;
  }
  h2 {
    color: var(--ink);
    font-size: calc(30px * var(--label));
    font-weight: 600;
    letter-spacing: -0.015em;
    line-height: calc(38px * var(--label));
  }
  /* one line, over the button: the words that have no room in it stay out */
  .words {
    height: calc(32px * var(--label));
    margin-top: 6px;
    overflow: hidden;
    font: 500 calc(21px * var(--label))/calc(32px * var(--label)) var(--font-mono);
  }
  .words,
  .note {
    color: var(--sub);
  }
  .first {
    margin-right: 22px;
    font: 500 calc(17px * var(--label))/1 var(--font-ui);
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
  .note {
    overflow: hidden;
    font-size: calc(17px * var(--label));
    font-weight: 500;
    line-height: calc(26px * var(--label));
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  button {
    display: flex;
    align-items: center;
    align-self: flex-start;
    gap: 14px;
    color: var(--ink);
    font-size: calc(20px * var(--label));
    font-weight: 600;
    line-height: calc(28px * var(--label));
    text-align: left;
  }
  button:hover kbd {
    translate: 0 -2px;
  }
  /* where the sentence would not be whole, it is left out */
  @container (max-width: 40rem) {
    .note {
      display: none;
    }
  }
  @media (max-height: 39.49em) and (orientation: landscape), (max-height: 40.99em) and (max-width: 55.49em) and (orientation: landscape) {
    .note {
      display: none;
    }
  }
  /* a low laptop window: less room over the words, so that the button keeps its own */
  @container (max-height: 155px) {
    .result {
      padding-block: 2px 8px;
    }
    h2 {
      font-size: calc(26px * var(--label));
      line-height: calc(32px * var(--label));
    }
    .words {
      margin-top: 2px;
    }
  }
  @container (max-width: 30rem) {
    h2 {
      font-size: 24px;
      line-height: 30px;
    }
    button {
      font-size: 17px;
      line-height: 24px;
    }
  }
  /* the place of two lines of text */
  @container (max-height: 130px) {
    .result {
      padding-block: 0 4px;
    }
    h2 {
      font-size: 24px;
      line-height: 30px;
    }
    .words {
      height: 28px;
      margin-top: 2px;
      font-size: 17px;
      line-height: 28px;
    }
    .note {
      display: none;
    }
    button {
      max-width: 100%;
      font-size: 18px;
    }
    button span {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
  }
  /* of one: what the round got, and the way on */
  @container (max-height: 80px) {
    .result {
      flex-direction: row;
      align-items: center;
      gap: 24px;
    }
    .words {
      display: none;
    }
    button {
      align-self: center;
    }
  }
  @media (forced-colors: active) {
    .bad {
      outline: 1px solid CanvasText;
      outline-offset: -1px;
    }
  }
</style>
