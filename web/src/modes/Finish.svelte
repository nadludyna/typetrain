<script lang="ts">
  // The end of Learn, every letter mastered: the end of a round (Result.svelte) where every round has it, with the frame
  // around the text filled as the board's tray, and the way on, Reinforce. It takes the keyboard and stays until Enter or a click.
  import type { RoundResult } from "./result";
  import { app } from "../core/state.svelte";
  import { T } from "../core/texts";
  import { board, Layer } from "../typing/boardState.svelte";
  import Result from "./Result.svelte";

  let { result }: { /** of the round that finished it */ result: RoundResult } = $props();

  const letters = $derived(app.learn?.letters ?? []);
  board(Layer.card, () => ({}));
</script>

<div class="place @container">
  <div class="card tray">
    <Result result={{ ...result, title: T.finish.title(letters.length) }} go={() => app.next("practice")} />
  </div>
</div>

<style>
  .place {
    height: 100%;
    padding-bottom: var(--line-room); /* there is no line: nothing is counted any more */
  }
  /* the frame around the text (typing/Typing.svelte) */
  .card {
    height: calc(100% + 16px);
    margin-block: -8px;
    padding: 8px var(--text-inset);
  }
</style>
