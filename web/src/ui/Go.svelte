<script lang="ts">
  // The one way on, on every screen that Enter leads from: a line that fades out and in, as in a game that has loaded. A click on it does the same.
  import { T } from "../core/texts";

  let { go }: { go: (e: MouseEvent) => void } = $props();
</script>

<button type="button" class="go" aria-keyshortcuts="Enter" onclick={go}>{T.go}</button>

<style>
  /* once in two seconds and a bit: far from a flash, and it never goes out whole */
  .go {
    flex: none;
    margin-inline: -8px; /* more to press than the words, which stand on the edges of what is around them */
    padding: 4px 8px;
    border-radius: 8px;
    animation: pulse 1100ms ease-in-out 500ms infinite alternate;
    color: var(--ink);
    font-size: calc(var(--say) * var(--label));
    font-weight: 500;
    line-height: calc(24px * var(--label));
    white-space: nowrap;
  }
  .go:hover {
    animation: none;
  }
  @keyframes pulse {
    to {
      opacity: 0.2;
    }
  }
  /* the place of a round's text, where it is low or narrow */
  @container (max-width: 40rem) or (max-height: 130px) {
    .go {
      font-size: var(--note);
    }
  }
</style>
