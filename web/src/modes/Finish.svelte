<script lang="ts">
  // The end of Learn, every letter mastered: one card above the board, on a tray as the board's and in the whole place of
  // the text, and the way on, Reinforce. It takes the keyboard and stays until Enter or a click.
  import { app } from "../core/state.svelte";
  import { T } from "../core/texts";
  import { board, Layer } from "../typing/boardState.svelte";
  import { cardKeys } from "./cardKeys";

  let card = $state<HTMLElement>();
  const letters = $derived(app.learn?.letters ?? []);
  board(Layer.card, () => ({}));

  const on = () => app.next("practice");
  cardKeys(() => [{ key: "Enter", go: on }], () => card);
</script>

<div bind:this={card} class="card tray" role="status">
  <div class="words">
    <h2>{T.finish.title(letters.length)}</h2>
    <button type="button" aria-keyshortcuts="Enter" onclick={on}>{T.finish.start}<kbd class="go-key">enter</kbd></button>
  </div>
</div>

<style>
  .card {
    width: 100%;
    height: 100%;
    container-type: size;
  }
  .words {
    display: flex;
    height: 100%;
    flex-direction: column;
    justify-content: space-between;
    padding: 32px 36px 34px;
  }
  h2 {
    color: var(--ink);
    font-size: 28px;
    font-weight: 600;
    letter-spacing: -0.01em;
    line-height: 36px;
  }
  button {
    display: flex;
    align-items: center;
    gap: 14px;
    align-self: flex-start;
    border-radius: 8px;
    color: var(--ink);
    font-size: calc(20px * var(--label));
    font-weight: 600;
    line-height: calc(28px * var(--label));
  }
  button:hover kbd {
    translate: 0 -2px;
  }
  @container (max-height: 190px) {
    .words {
      padding: 20px 28px 22px;
    }
    h2 {
      font-size: calc(24px * var(--label));
      line-height: calc(30px * var(--label));
    }
  }
  @container (max-width: 520px) {
    .words {
      padding-inline: 22px;
    }
    button {
      gap: 10px;
      font-size: 16px;
      line-height: 20px;
    }
  }
  @container (max-height: 124px) {
    .words {
      padding-block: 12px 14px;
    }
    h2 {
      font-size: 19px;
      line-height: 24px;
    }
    button {
      font-size: 15px;
      line-height: 20px;
    }
  }
  @container (max-width: 520px) and (max-height: 124px) {
    kbd {
      display: none;
    }
  }
</style>
