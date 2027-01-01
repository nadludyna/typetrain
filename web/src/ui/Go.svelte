<script lang="ts">
  // The one button that goes on, on every screen that Enter leads from: what comes next, and the key for it.
  let { label, go }: { label: string; go: (e: MouseEvent) => void } = $props();
</script>

<button type="button" class="go" aria-keyshortcuts="Enter" onclick={go}><span>{label}</span><kbd class="go-key" aria-hidden="true">enter</kbd></button>

<style>
  .go {
    display: flex;
    height: calc(50px * var(--label));
    flex: none;
    align-items: center;
    gap: 16px;
    padding: 0 14px 0 20px;
    border-radius: var(--round);
    background: color-mix(in srgb, var(--ink) 9%, transparent);
    color: var(--ink);
    font-size: calc(18px * var(--label));
    font-weight: 600;
    line-height: calc(24px * var(--label));
    white-space: nowrap;
  }
  .go:hover {
    background: color-mix(in srgb, var(--ink) 16%, transparent);
  }
  /* the place of a round's text, where it has two lines or is narrow */
  @container (max-height: 130px) {
    .go {
      height: 44px;
      font-size: 17px;
    }
  }
  @container (max-width: 30rem) {
    .go {
      height: 40px;
      gap: 12px;
      padding: 0 10px 0 14px;
      font-size: 16px;
    }
  }
  @container (max-height: 130px) and (max-width: 30rem) {
    .go {
      height: 36px;
      padding-right: 14px;
      font-size: 15px;
    }
    kbd {
      display: none;
    }
  }
  @media (forced-colors: active) {
    .go {
      outline: 1px solid ButtonText;
    }
  }
</style>
