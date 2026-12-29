<script lang="ts">
  // The screen of a mode with rounds: the typing screen and, between two rounds, a card over it (the end of a
  // lesson, a new letter, new words). What belongs to the mode is its entry in MODES (modes/modes.ts). A changed choice (level,
  // kind, length) makes a new source, which starts a new round.
  import { untrack } from "svelte";
  import { app, type Mode } from "../core/state.svelte";
  import Finish from "../modes/Finish.svelte";
  import { sourceOf } from "../modes/kept";
  import Lesson from "../modes/Lesson.svelte";
  import { MODES } from "../modes/modes";
  import NewWords from "../modes/NewWords.svelte";
  import Opened from "../modes/Opened.svelte";
  import Skilled from "../modes/Skilled.svelte";
  import type { Card } from "../modes/source";
  import ToLearn from "../modes/ToLearn.svelte";
  import { settled, VIEW_MS } from "../typing/boardState.svelte";
  import Typing from "../typing/Typing.svelte";
  import { stack } from "../ui/stack";

  let props: { mode: Mode } = $props();

  // App.svelte makes a new screen for every mode, so this one keeps the mode it was made for: read later, the prop may
  // name the next mode already while this screen leaves, and the round to keep would go to that mode
  const mode = untrack(() => props.mode);
  const view = MODES[mode];
  // settings may be picked one right after another: the text follows as the board does, twice a second at most
  const choices = settled(() => JSON.stringify(view.choices()), VIEW_MS);
  // the same choices give back the source of a round kept while another mode was open (modes/kept.ts)
  const source = $derived(sourceOf(mode, choices(), view.source));

  let card = $state<Card | null>(null);
  let release = $state(() => {});

  /** after shows a card and resolves when it is closed. */
  function after(c: Card): Promise<void> {
    card = c;
    return new Promise((resolve) => {
      release = () => {
        card = null;
        resolve();
      };
    });
  }

  function closeLetter() {
    if (card?.show === "opened" && card.skilled) card = { show: "skilled" };
    else release();
  }

  // a card is about data that is gone once the mode's data was replaced (a reset, an import). Before the page is drawn:
  // the card would be drawn once more, with nothing to show
  let made = app.replaced[mode];
  $effect.pre(() => {
    if (app.replaced[mode] === made) return;
    made = app.replaced[mode];
    untrack(() => card && release());
  });
</script>

<!-- the row over the text stays while a card stands in the text's place -->
<div class="mode flex h-full flex-col">
  <div class="flex h-(--top-row) flex-none flex-col justify-start"><view.top fresh={card?.show === "opened" ? card.letter : ""} /></div>
  <div class="place stack min-h-0 flex-1" use:stack>
    <div class={card ? "under" : ""}>
      <Typing {source} {view} {after} />
    </div>
    {#if card}
      <div>
        {#if card.show === "lesson"}<Lesson accuracy={card.accuracy} before={card.before} done={release} />
        {:else if card.show === "opened"}<Opened letter={card.letter} done={closeLetter} />
        {:else if card.show === "words"}<NewWords level={card.level} done={release} />
        {:else if card.show === "skilled"}<Skilled done={release} />
        {:else if card.show === "toLearn"}<ToLearn done={release} />
        {:else}<Finish done={release} />{/if}
      </div>
    {/if}
  </div>
</div>

<style>
  /* a card's first line stands where the text's does: the row over both is the space */
  .mode {
    --card-top: 0px;
  }
</style>
