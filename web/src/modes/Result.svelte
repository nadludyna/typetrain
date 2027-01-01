<script lang="ts">
  // The line under the text once the round is typed: how it went and, at the other end, the key that goes on. The text stays
  // over it with its mistakes marked. Nothing goes on by itself.
  import { cardKeys } from "./cardKeys";
  import { howOf, type RoundResult } from "./result";

  let { result, go }: { result: RoundResult; go: () => void } = $props();
  let line = $state<HTMLElement>();
  cardKeys(() => [{ key: "Enter", go }], () => line);
</script>

<div bind:this={line} class="line" role="status" data-result>
  <p>{#if result.got}<b>{result.got}</b>{/if}{howOf(result)}</p>
  <button type="button" aria-keyshortcuts="Enter" onclick={go}>{result.next}<kbd class="go-key">enter</kbd></button>
</div>

<style>
  .line {
    display: flex;
    height: var(--line-room);
    align-items: center;
    justify-content: space-between;
    padding-top: var(--line-down);
    gap: 24px;
    color: var(--ink);
    font-size: calc(18px * var(--label));
    font-weight: 500;
    line-height: calc(24px * var(--label));
  }
  b {
    margin-right: 18px;
    font-weight: 600;
  }
  button {
    display: flex;
    flex: none;
    align-items: center;
    gap: 14px;
    font-weight: 600;
  }
  button:hover kbd {
    translate: 0 -2px;
  }
</style>
