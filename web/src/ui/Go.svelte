<script lang="ts">
  // The one way on, on every screen that Enter leads from: a line that glows slowly, as in a game. A click on it does the same.
  import { T } from "../core/texts";

  let { go }: { go: (e: MouseEvent) => void } = $props();
</script>

<button type="button" class="go" aria-keyshortcuts="Enter" onclick={go}>{T.go}</button>

<style>
  /* slow: about once in three seconds, so it waits and does not hurry */
  .go {
    flex: none;
    margin-inline: -8px; /* more to press than the words, which stand on the edges of what is around them */
    padding: 4px 8px;
    border-radius: 8px;
    animation: glow 1400ms ease-in-out 600ms infinite alternate;
    color: var(--ink);
    font-size: calc(17px * var(--label));
    font-weight: 500;
    line-height: calc(24px * var(--label));
    white-space: nowrap;
  }
  .go:hover {
    animation: none;
  }
  @keyframes glow {
    to {
      opacity: 0.6; /* the words keep their 4.5:1 in both themes */
    }
  }
  /* the place of a round's text, where it is low or narrow */
  @container (max-width: 40rem) or (max-height: 130px) {
    .go {
      font-size: 16px;
    }
  }
</style>
