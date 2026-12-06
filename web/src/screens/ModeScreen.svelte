<script lang="ts">
  // One mode's screen: its bar, the text and, between rounds, a card (a new
  // letter, the finish). Its source is built again whenever a choice it reads
  // (kind, level) changes, which starts a new round.
  import { app, type Mode } from "../core/state.svelte";
  import Checkin from "../modes/Checkin.svelte";
  import Finish from "../modes/Finish.svelte";
  import GoalDone from "../modes/GoalDone.svelte";
  import LearnLetters from "../modes/LearnLetters.svelte";
  import LearnProgress from "../modes/LearnProgress.svelte";
  import { learnFocus } from "../modes/learn";
  import { learnSource } from "../modes/learn";
  import NewLetter from "../modes/NewLetter.svelte";
  import ReinforceBar from "../modes/ReinforceBar.svelte";
  import { reinforceSource } from "../modes/reinforce";
  import { sourceOf } from "../modes/kept";
  import type { Card, Source } from "../modes/source";
  import Typing from "../typing/Typing.svelte";

  let { mode }: { mode: Mode } = $props();

  const make: Record<Mode, () => Source> = {
    learn: learnSource,
    reinforce: reinforceSource,
  };
  // the choices each source reads, and the data under them: a change makes a new one, the same ones give back the
  // source a kept round reads from (modes/kept.ts)
  const choices = $derived(
    mode === "reinforce" ? [app.kind.reinforce, app.level, app.difficulty, app.sprint, app.replaced] : [app.learnPick, app.replaced],
  );
  const source = $derived(sourceOf(mode, JSON.stringify(choices), make[mode]));

  // a card, or Learn's finish after its last letter's card
  let card = $state<Card | { show: "finish" } | null>(null);
  let release = $state(() => {});

  function after(c: Card): Promise<void> {
    card = c;
    return new Promise((resolve) => {
      release = () => {
        card = null;
        resolve();
      };
    });
  }

  const waiting = $derived(mode === "learn" && app.learn ? (app.learn.letters[app.learn.unlocked]?.char ?? "") : "");
  // the letter Learn's words lean on this round (the newest, or one that slipped back): the text marks it wherever it comes
  const focus = $derived(mode === "learn" ? learnFocus() : "");
  const open = $derived(
    mode === "learn" && app.learn ? new Set(app.learn.letters.filter((l) => l.open).map((l) => l.char)) : null,
  );
</script>

{#if mode === "learn" && app.asking}
  <Checkin />
{:else}
  <!-- the mode's line (Learn's: its letters): the upper part of the text's block, of one height in every mode, so
       the text under it stands at one height. Typing draws it on the text; over a card, which takes the text's
       place, it is drawn here -->
  {#snippet line()}
    <div class="calm -mx-4 flex h-[52px] flex-none items-center rounded-2xl border border-line bg-bar px-4 max-md:-mx-2 max-md:h-auto max-md:px-2 max-md:py-2.5 {app.calm ? 'away' : ''}" data-mode-line>
      {#if mode === "reinforce"}<ReinforceBar />{:else}<LearnLetters />{/if}
    </div>
  {/snippet}
  {#if card || app.goalReached}{@render line()}{/if}

  {#if app.goalReached && !card}
    <GoalDone done={() => (app.goalReached = false)} />
  {:else if card?.show === "letter"}
    <NewLetter
      letter={card.letter}
      done={() => {
        if (card?.show === "letter" && card.finish) card = { show: "finish" };
        else release();
      }}
    />
  {:else if card}
    <Finish done={release} />
  {/if}

  <div class={card || app.goalReached ? "hidden" : "contents"}>
    <Typing {source} {open} {waiting} {focus} {after} top={line}>
      {#snippet lead()}{#if mode === "learn"}<LearnProgress />{/if}{/snippet}
    </Typing>
  </div>
{/if}
