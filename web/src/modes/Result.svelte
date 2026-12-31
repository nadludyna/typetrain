<script lang="ts">
  // The end of a round, in the place of its text: what the round got, the words that had a mistake, with the letters where
  // it was, and what comes next. The row over it, the line under it and the board stay as the round left them, and nothing
  // goes on by itself: Enter does, or the button.
  import { inkOf } from "./learn";
  import { T } from "../core/texts.svelte";
  import { cardKeys } from "./cardKeys";
  import { whole } from "./look";
  import type { RoundResult } from "./result";

  let { result, go }: { result: RoundResult; go: () => void } = $props();
  let card = $state<HTMLElement>();
  cardKeys(() => [{ key: "Enter", go }], () => card);
</script>

{#snippet accuracy()}
  <span class="score" aria-hidden="true">{T.result.accuracy} <b>{whole(result.round.accuracy)}%</b></span>
{/snippet}

<div bind:this={card} class="place appear" role="status" data-result><div class={["result",{ study: !!result.study }]}>
  <div class="got">
    {#if result.study}
      {const study = $derived(result.study)}
      <div class="summary" style:--accent={inkOf(study.letter)}>
        <h2><span class="letter">{study.letter.toUpperCase()}</span><span class="outcome">{result.title}</span></h2>
        <div class="metrics">
          <span>{T.result.first} <b class={{ short: study.goal && study.first < study.goal }}>{study.first}/{study.total}</b></span>
          {#if study.goal}<span>{T.result.goal} <b>{study.goal}/{study.total}</b></span>{/if}
          <span class="precision">{T.result.accuracy} <b>{whole(result.round.accuracy)}%</b></span>
        </div>
      </div>
      {#if study.review}
        {const review = $derived(study.review)}
        <p class="review">
          <b>{review.target.toUpperCase()}</b>
          <span>{review.misses ? T.result.prior(review.misses, review.seen) : T.result.slow}</span>
          <span>{T.result.cleanNow} <strong>{review.clean}/{review.count}</strong></span>
        </p>
      {/if}
    {:else}
      <h2>{result.title || T.result.done}</h2>
    {/if}
    {#if result.flaws.length}
      <p class="words">
        {#if result.showAccuracy}{@render accuracy()}{/if}
        <strong>{T.result.review}</strong>{#each result.flaws as word, i (i)}<span>{#each word as { char, bad }, j (j)}<i class={{ bad }}>{char}</i>{/each}</span>{" "}{/each}</p>
    {:else if !result.study}
      <p class="clean">{#if result.showAccuracy}{@render accuracy()}{:else}{T.result.clean}{/if}</p>
    {/if}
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
  .study {
    justify-content: center;
    gap: clamp(10px, 11cqh, 24px);
    padding-block: 0;
  }
  .study:has(.review):has(.words) { gap: min(6cqh, 12px); }
  .study button { font-size: clamp(16px, 2.2cqw, 20px); }
  .review {
    display: flex;
    align-items: center;
    gap: 12px;
    color: var(--sub);
    font-size: clamp(14px, 1.9cqw, 17px);
    line-height: 24px;
    margin-top: 8px;
  }
  .review b {
    padding: 0 7px;
    background: var(--key);
    border-radius: 5px;
    color: var(--ink);
    font-family: var(--font-mono);
  }
  .review span + span {
    margin-left: auto;
    white-space: nowrap;
  }
  .review strong { color: var(--ink); }
  .summary, .summary h2, .metrics {
    display: flex;
    align-items: center;
    gap: clamp(10px, 2cqw, 24px);
  }
  .summary {
    justify-content: space-between;
    padding-bottom: min(1.2cqw, 7cqh);
    border-bottom: 1px solid var(--groove);
  }
  .summary h2 { font-size: clamp(17px, 2.8cqw, 26px); line-height: 1.15; }
  .letter {
    display: grid;
    place-items: center;
    width: 1.8em;
    height: 1.8em;
    background: color-mix(in srgb, var(--accent) 16%, transparent);
    color: var(--accent);
    border-radius: 9px;
  }
  .metrics { color: var(--sub); white-space: nowrap; font-size: clamp(13px, 1.8cqw, 16px); }
  .metrics .precision { text-transform: capitalize; }
  .metrics span { display: flex; flex-direction: column-reverse; gap: 3px; align-items: end; line-height: 1.15; }
  .metrics b { font-size: clamp(18px, 2.55cqw, 24px); margin-left: .3em; font-weight: 600; color: var(--ink); font-variant-numeric: tabular-nums; }
  .metrics .short { color: var(--bad); }
  @container (max-width: 36rem) {
    .review span + span {display: none;}
    .review {font-size: 13px; gap: 6px;}
    .study button {max-width: 100%; line-height: 1.2;}
  }
  @container (max-height: 180px) {
    .study:has(.review):has(.words) .summary { padding-bottom: 5px; }
    .study:has(.review) .words { margin-top: 3px; height: 27px; line-height: 27px; font-size: 18px; }
    .review { margin-top: 5px; }
  }
  @container (max-height: 160px) {
    .study:has(.review):has(.words) .summary { padding-bottom: 0; border: 0; }
    .study:has(.review):has(.words) .summary h2 { font-size: 18px; }
    .study:has(.review):has(.words) .metrics span { display: block; }
    .study:has(.review):has(.words) .metrics b { font-size: inherit; }
  }
  @container (max-height: 134px) {
    .summary {border: none; padding: 0;}
    .metrics span {display: block;}
    .metrics b {font-size: inherit;}
    .study {gap: 5px;}
    .study:has(.words) .review {display:none;}
    .study .words, .review {margin-top: 2px;}
  }
  @container (max-height: 80px) {
    .study .review, .study .outcome {display: none;}
    .study {justify-content: space-between;}
  }
  @container (max-width: 46rem) { .metrics .precision { display: none; } }
  @container (max-width: 28rem) { .outcome { display: none; } .letter { font-size: 16px; } }
  @container (max-height: 130px) { .summary { border: 0; padding: 0; } .summary h2 { font-size: 17px; } }
  @container (max-height: 80px) { .metrics { display: none; } }
  .score {
    display: inline-block;
    color: var(--sub);
    font: 500 calc(17px * var(--label))/1 var(--font-ui);
  }
  .score::first-letter { text-transform: uppercase; }
  .score b {
    color: var(--ink);
    font-variant-numeric: tabular-nums;
  }
  .words .score {
    padding-right: 14px;
    margin-right: 14px;
    border-right: 1px solid var(--groove);
  }
  /* A single line fits above the next-round button. */
  .words {
    height: calc(32px * var(--label));
    margin-top: 6px;
    overflow: hidden;
    color: var(--sub);
    font: 500 calc(21px * var(--label))/calc(32px * var(--label)) var(--font-mono);
  }
  .words strong {
    margin-right: 14px;
    font: 500 calc(16px * var(--label))/1 var(--font-ui);
  }
  @container (max-width: 35rem) {
    .words strong { display: none; }
  }
  @container (max-width: 24rem) {
    .words .score { display: none; }
  }
  .words > span:not(.score) {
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
  .clean {
    height: calc(32px * var(--label));
    margin-top: 6px;
    color: var(--sub);
    font-size: calc(17px * var(--label));
    font-weight: 500;
    line-height: calc(32px * var(--label));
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
    .words,
    .clean {
      height: 28px;
      margin-top: 2px;
      font-size: 17px;
      line-height: 28px;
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
    .words,
    .clean {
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
