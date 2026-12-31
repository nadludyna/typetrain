<script lang="ts">
  // The end of Learn, every letter mastered: one card above the board, on a tray as the board's and in the whole place of
  // the text. Reinforce is the way on, its key lit; to stay in Learn is the quiet way beside it. It takes the keyboard and
  // stays until one of them is chosen by its key or with the mouse.
  import { app } from "../core/state.svelte";
  import { T } from "../core/texts.svelte";
  import { board, Layer } from "../typing/boardState.svelte";
  import { fullCaps } from "../typing/caps";
  import { cardKeys } from "./cardKeys";

  let { done }: { done: () => void } = $props();

  let card = $state<HTMLElement>();
  const letters = $derived(app.learn?.letters ?? []);
  const all = $derived(fullCaps(letters.map((l) => l.char)));
  board(Layer.card, () => ({ caps: all }));

  const on = () => app.go("practice");
  // svelte-ignore state_referenced_locally
  cardKeys(() => [{ key: "Enter", go: on }, { key: "Escape", go: done }], () => card);
</script>

<div bind:this={card} class="card tray" role="status">
  <div class="words">
    <h2>{T.finish.title(letters.length)}</h2>
    <div class="ways">
      <button type="button" class="on" aria-keyshortcuts="Enter" onclick={on}>{T.finish.start}<kbd class="go-key">enter</kbd></button>
      <button type="button" class="stay" aria-keyshortcuts="Escape" onclick={done}>{T.finish.stay}<kbd>esc</kbd></button>
    </div>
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
  .ways {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 24px;
  }
  button {
    display: flex;
    align-items: center;
    gap: 14px;
    border-radius: 8px;
    color: var(--sub);
    font-size: calc(17px * var(--label));
    font-weight: 600;
    line-height: calc(28px * var(--label));
    text-align: left;
    transition: color 120ms var(--ease);
  }
  .on {
    color: var(--ink);
    font-size: calc(20px * var(--label));
  }
  .stay:hover {
    color: var(--ink);
  }
  .on:hover kbd {
    translate: 0 -2px;
  }
  .stay kbd {
    padding: 6px 8px;
    border: 1px solid var(--ghost);
    border-radius: 6px;
    font: 500 12px/1 var(--font-mono);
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
    .ways {
      gap: 14px;
    }
    button,
    .on {
      gap: 10px;
      font-size: 16px;
      line-height: 20px;
    }
    .stay kbd {
      display: none;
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
    button,
    .on {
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
