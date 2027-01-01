<script lang="ts">
  // A level passed, in the place of the text: the one that opened, and the key that begins it.
  import { cardKeys } from "./cardKeys";
  import type { RoundResult } from "./result";

  let { result, go }: { result: RoundResult; go: () => void } = $props();
  let card = $state<HTMLElement>();
  cardKeys(() => [{ key: "Enter", go }], () => card);
</script>

<div bind:this={card} class="place" role="status" data-result>
  <div class="card">
    <h2>{result.opened?.title}</h2>
    <p>{result.opened?.what}</p>
    <button type="button" aria-keyshortcuts="Enter" onclick={go}>{result.next}<kbd class="go-key">enter</kbd></button>
  </div>
</div>

<style>
  .place {
    height: 100%;
    container-type: size;
  }
  /* in the middle, as the board under it */
  .card {
    display: flex;
    height: 100%;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 7cqh;
    color: var(--ink);
    font-size: min(calc(22px * var(--label)), 12cqh, 4cqw);
    font-weight: 500;
    line-height: 1.3;
    text-align: center;
  }
  h2 {
    font-size: min(calc(46px * var(--label)), 24cqh, 8cqw);
    font-weight: 600;
    letter-spacing: -0.02em;
    line-height: 1.1;
  }
  button {
    display: flex;
    margin-top: 3cqh;
    align-items: center;
    gap: 14px;
    font-weight: 600;
  }
  button:hover kbd {
    translate: 0 -2px;
  }
</style>
