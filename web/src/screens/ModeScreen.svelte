<script lang="ts">
  // The screen of a mode with rounds: the typing screen and, between two rounds, a card over it (a new letter, new
  // words, the end of Learn). What belongs to the mode is its entry in MODES (modes/modes.ts). A changed choice (level,
  // kind, difficulty) makes a new source, which starts a new round.
  import { untrack } from "svelte";
  import { app, type Mode } from "../core/state.svelte";
  import Finish from "../modes/Finish.svelte";
  import { sourceOf } from "../modes/kept";
  import { MODES } from "../modes/modes";
  import KeyLine from "../modes/KeyLine.svelte";
  import KeysQuestion from "../modes/KeysQuestion.svelte";
  import NewLetter from "../modes/NewLetter.svelte";
  import NewWords from "../modes/NewWords.svelte";
  import { speedGoal } from "../modes/practice";
  import Skilled from "../modes/Skilled.svelte";
  import type { Card } from "../modes/source";
  import ToLearn from "../modes/ToLearn.svelte";
  import { settled, VIEW_MS } from "../typing/boardState.svelte";
  import Typing from "../typing/Typing.svelte";
  import { unspoken } from "../ui/messages.svelte";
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

  const free = unspoken();
  const asks = $derived(mode === "practice" && !app.keysAsked);
  // while the first rounds measure for a goal, the lines on the keys lead nowhere yet: there is nothing to say of them
  const leads = $derived(mode === "learn" || !!speedGoal());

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

{#snippet brief()}<view.brief />{/snippet}
{#snippet ask()}<KeysQuestion />{/snippet}
{#snippet line()}<KeyLine {mode} />{/snippet}

<div class="stack h-full" use:stack>
  <div class={card ? "under" : ""}>
    <Typing
      {source}
      numbers={view.numbers}
      caps={view.caps}
      {after}
      guide={view.guide()}
      settings={view.settings}
      note={view.note}
      brief={view.brief && brief}
      label={!free() ? undefined : asks ? ask : leads ? line : undefined}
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
      {:else if card.show === "words"}<NewWords level={card.level} done={release} />
      {:else if card.show === "skilled"}<Skilled done={release} />
      {:else if card.show === "toLearn"}<ToLearn done={release} />
      {:else}<Finish done={release} />{/if}
    </div>
  {/if}
</div>
