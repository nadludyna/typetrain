<script lang="ts">
  // The screen of a mode with rounds: the typing screen and, between two rounds, a card over it (a new letter, the end
  // of Learn). What belongs to the mode is its entry in MODES (modes/modes.ts). A changed choice (level, kind,
  // difficulty) makes a new source, which starts a new round.
  import type { Mode } from "../core/state.svelte";
  import Finish from "../modes/Finish.svelte";
  import { sourceOf } from "../modes/kept";
  import { MODES } from "../modes/modes";
  import NewLetter from "../modes/NewLetter.svelte";
  import type { RoundResult } from "../modes/result";
  import Skilled from "../modes/Skilled.svelte";
  import type { Card } from "../modes/source";
  import ToLearn from "../modes/ToLearn.svelte";
  import { settled, VIEW_MS } from "../typing/board.svelte";
  import Typing from "../typing/Typing.svelte";
  import { stack } from "../ui/stack";

  let { mode }: { mode: Mode } = $props();

  const view = $derived(MODES[mode]);
  // a wheel over a setting changes it many times a second: the text follows as the board does, twice a second at most
  const choices = settled(() => JSON.stringify(view.choices()), VIEW_MS);
  // the same choices give back the source of a round kept while another mode was open (modes/kept.ts)
  const source = $derived(sourceOf(mode, choices() ?? "", view.source));

  let card = $state<Card | { show: "finish" } | null>(null);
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
</script>

{#snippet switches(landed: RoundResult | null)}<view.switches {landed} />{/snippet}
{#snippet brief()}<view.brief />{/snippet}

<div class="stack h-full" use:stack>
  <div class={card ? "under" : ""}>
    <Typing
      {source}
      caps={view.caps}
      about={view.about}
      pairs={view.pairs}
      {after}
      note={view.note}
      guide={view.guide}
      switches={view.switches && switches}
      brief={view.brief && brief}
    />
  </div>
  {#if card}
    <div>
      {#if card.show === "letter"}
        <NewLetter
          letter={card.letter}
          done={() => {
            if (card?.show === "letter" && card.finish) card = { show: "finish" };
            else release();
          }}
        />
      {:else if card.show === "skilled"}<Skilled done={release} />
      {:else if card.show === "toLearn"}<ToLearn done={release} />
      {:else}<Finish done={release} />{/if}
    </div>
  {/if}
</div>
