<script module lang="ts">
  let first: number | undefined; // how many rounds there were when it was asked
</script>

<script lang="ts">
  // The first visit to Practice asks once whether the keyboard on the screen is still needed: the mode is there to type
  // without it. The question is on the keyboard's own label and stops nothing: it stays while the user types, until one of
  // its answers or the footer's keyboard button is pressed. Rounds typed past it are an answer too: the keyboard stays.
  import { app } from "../core/state.svelte";
  import { T } from "../core/texts.svelte";
  import { once } from "../ui/once";

  const PAST = 2;
  let asked = $state<HTMLElement>();
  $effect(() => {
    const rounds = app.practice?.history.count;
    if (rounds === undefined || !asked) return;
    first ??= rounds;
    // where the board has no room for it nobody has seen it (Board.svelte, cramped)
    if (!asked.checkVisibility({ visibilityProperty: true })) first = rounds;
    if (rounds >= first + PAST && !app.focus) app.answerKeys();
  });

  const KEY = "rounded-lg px-3 leading-[26px] max-sm:leading-9 font-semibold whitespace-nowrap lowercase";
</script>

<div bind:this={asked} class="-my-0.5 -mr-2 flex flex-wrap items-center gap-x-3">
  <h2 id="board-says">{T.keyboard.ask}</h2>
  <div class="flex gap-x-2 max-sm:-ml-3">
  <button type="button" class="hue {KEY} chosen" onclick={once(() => app.answerKeys())}>{T.keyboard.keep}</button>
  <button type="button" class="hue {KEY} keyed" onclick={once(() => app.toggleKeyboard("practice"))}>{T.keyboard.drop}</button>
  </div>
</div>
