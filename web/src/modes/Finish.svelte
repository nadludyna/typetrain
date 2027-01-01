<script lang="ts">
  // The end of Learn, every letter mastered: the end of a round (Result.svelte) on a tray as the board's, in the whole place
  // of the text, and the way on, Reinforce. It takes the keyboard and stays until Enter or a click.
  import { app } from "../core/state.svelte";
  import { T } from "../core/texts";
  import { board, Layer } from "../typing/boardState.svelte";
  import Result from "./Result.svelte";

  const letters = $derived(app.learn?.letters ?? []);
  board(Layer.card, () => ({}));
</script>

<div class="card tray">
  <Result result={{ title: T.finish.title(letters.length), note: T.finish.note, flaws: [], next: T.finish.start }} go={() => app.next("practice")} />
</div>

<style>
  .card {
    width: 100%;
    height: 100%;
    padding: 0 28px;
  }
  @media (max-width: 47.94em) and (orientation: portrait) {
    .card {
      padding: 0 18px;
    }
  }
</style>
