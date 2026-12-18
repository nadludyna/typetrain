<script lang="ts">
  // One mode's screen: its rail, the text and, between rounds, a card (a new
  // letter, the finish). Its source is built again whenever a choice it reads
  // (kind, level) changes, which starts a new round.
  import { app, type Mode } from "../core/state.svelte";
  import Finish from "../modes/Finish.svelte";
  import LearnLine from "../modes/LearnLine.svelte";
  import { fingerColor } from "../core/keys";
  import { learnFocus, learnSource, learnTarget, liveLevel } from "../modes/learn";
  import NewLetter from "../modes/NewLetter.svelte";
  import Skilled from "../modes/Skilled.svelte";
  import ToLearn from "../modes/ToLearn.svelte";
  import ReinforceLine from "../modes/ReinforceLine.svelte";
  import RoundSwitches from "../modes/RoundSwitches.svelte";
  import { T } from "../core/texts.svelte";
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

<!-- the mode's rail: under the text, over the keyboard; a card, which takes the text's place, draws it under itself.
     A tiny window (a laptop zoomed to 200 %) has no room for it beside the text and the keyboard: Learn says it in a
     line beside the round's count instead (brief), and the stats show it whole -->
{#snippet line()}
  <div class="flex-none tiny:hidden" data-mode-line>
    {#if mode === "reinforce"}<ReinforceLine quiet={app.calm} />{:else}<LearnLine quiet={app.calm} />{/if}
  </div>
{/snippet}
{#snippet brief()}
  {#if mode === "learn" && app.learn}
    {@const t = learnTarget()}
    <button
      type="button"
      class="ctl -my-1 flex items-center gap-2 rounded-md px-2 py-1 text-base whitespace-nowrap"
      aria-label="{T.letter.openOf(app.learn.unlocked, app.learn.letters.length)}. {T.nav.stats}"
      onclick={() => (app.statsOpen = true)}
    >
      {#if t}<b class="finger-text font-semibold" style:--finger={fingerColor(t.letter.char)}>{t.letter.char}</b
        ><span>{liveLevel(t.letter)}%</span><span aria-hidden="true">·</span>{/if}<span>{T.letter.openOf(app.learn.unlocked, app.learn.letters.length)}</span>
    </button>
  {/if}
{/snippet}
<!-- under the text until a round's first key: Reinforce's switches for the round; Learn's way on, once every letter is open -->
{#snippet under()}
  {#if mode === "reinforce"}<RoundSwitches
    />{:else if app.learn && app.learn.unlocked >= app.learn.letters.length}<span class="font-ui">{T.stats.allOpen}. {T.stats.toReinforce}</span>{/if}
{/snippet}

{#if card?.show === "letter"}
  <NewLetter
    letter={card.letter}
    rail={line}
    done={() => {
      if (card?.show === "letter" && card.finish) card = { show: "finish" };
      else release();
    }}
  />
{:else if card?.show === "skilled"}
  <Skilled done={release} rail={line} />
{:else if card?.show === "toLearn"}
  <ToLearn done={release} rail={line} />
{:else if card}
  <Finish done={release} rail={line} />
{/if}

<div class={card ? "hidden" : "contents"}>
  <Typing {source} {open} {waiting} {focus} {after} top={line} {under} {brief} />
</div>
