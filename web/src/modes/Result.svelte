<script lang="ts">
  // The end of a round, in the place of its text: what the round got, the words that had a mistake, with the letters where
  // it was, and what comes next. The row over it, the line under it and the board stay as the round left them, and nothing
  // goes on by itself: Enter does, or the button.
  import { T } from "../core/texts.svelte";
  import { cardKeys } from "./cardKeys";
  import type { RoundResult } from "./result";

  let { result, go }: { result: RoundResult; go: () => void } = $props();
  let card = $state<HTMLElement>();
  cardKeys(() => [{ key: "Enter", go }], () => card);
</script>

<div bind:this={card} class="result appear" role="status" data-result>
  <div class="got">
    <h2>{result.title || T.result.done}</h2>
    {#if result.flaws.length}
      <p class="words">{#each result.flaws as word, i (i)}<span>{#each word as { char, bad }, j (j)}<i class={{ bad }}>{char}</i>{/each}</span>{" "}{/each}</p>
    {:else}<p class="clean">{T.result.clean}</p>{/if}
  </div>
  <button type="button" aria-keyshortcuts="Enter" onclick={go}>{result.next}<kbd class="go-key">enter</kbd></button>
</div>

<style>
  .result {
    display: flex;
    height: 100%;
    flex-direction: column;
    justify-content: space-between;
    padding-block: 6px 8px;
  }
  h2 {
    color: var(--ink);
    font-size: 30px;
    font-weight: 600;
    letter-spacing: -0.015em;
    line-height: 38px;
  }
  /* one line of them: what goes past it is on the red bars under it too */
  .words {
    height: 32px;
    margin-top: 6px;
    overflow: hidden;
    color: var(--sub);
    font: 500 21px/32px var(--font-mono);
  }
  .words span {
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
    height: 32px;
    margin-top: 6px;
    color: var(--sub);
    font-size: 17px;
    font-weight: 500;
    line-height: 32px;
  }
  button {
    display: flex;
    align-items: center;
    align-self: flex-start;
    gap: 14px;
    color: var(--ink);
    font-size: 20px;
    font-weight: 600;
    line-height: 28px;
    text-align: left;
  }
  button:hover kbd {
    translate: 0 -2px;
  }
</style>
