<script lang="ts">
  // The one button that goes on, on every screen that Enter leads from: what comes next, and under it the key for it, which
  // glows slowly until it is pressed. Nothing is behind them but a soft fill under the pointer.
  let { label, go }: { label: string; go: (e: MouseEvent) => void } = $props();
</script>

<button type="button" class="go" aria-keyshortcuts="Enter" onclick={go}><span>{label}</span><kbd class="go-key" aria-hidden="true">enter</kbd></button>

<style>
  .go {
    --reach: 14px; /* of the button around its words, which stand on the edges of what is around them */
    display: flex;
    flex: none;
    flex-direction: column;
    align-items: center;
    gap: 10px;
    margin-inline: calc(-1 * var(--reach));
    padding: 10px var(--reach) 13px; /* the side of the key is under it */
    border-radius: var(--round);
    color: var(--ink);
    font-size: calc(18px * var(--label));
    font-weight: 600;
    line-height: calc(24px * var(--label));
    white-space: nowrap;
  }
  .go:hover {
    background: color-mix(in srgb, var(--ink) 9%, transparent);
  }
  /* slow: about once in three seconds, so it waits and does not hurry */
  kbd {
    animation: glow 1400ms ease-in-out 600ms infinite alternate;
  }
  @keyframes glow {
    to {
      opacity: 0.68; /* the word on the key keeps its 4.5:1 in both themes */
    }
  }
  /* the place of a round's text, where it has two lines or is narrow */
  @container (max-height: 130px) {
    .go {
      gap: 8px;
      font-size: 17px;
    }
  }
  /* no room for the key under the words: it is beside them */
  @container (max-width: 40rem) or (max-height: 80px) {
    .go {
      --reach: 10px;
      flex-direction: row;
      gap: 12px;
      padding-block: 4px 7px;
      font-size: 16px;
    }
  }
  @media (max-height: 30em) {
    .go {
      flex-direction: row;
      gap: 12px;
      padding-block: 4px 7px;
    }
  }
  @media (forced-colors: active) {
    .go {
      outline: 1px solid ButtonText;
    }
  }
</style>
