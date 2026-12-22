<script lang="ts">
  // The screen of a mode with rounds: the typing screen and, between two rounds, a card over it (a new letter, the end
  // of Learn). A mode is an entry in MODES: where its text comes from, what the keys show, and its controls. A changed
  // choice (level, kind, difficulty) makes a new source, which starts a new round.
  import type { Snippet } from "svelte";
  import { fingerColor } from "../core/keys";
  import { app, type Mode } from "../core/state.svelte";
  import { T } from "../core/texts.svelte";
  import Finish from "../modes/Finish.svelte";
  import { sourceOf } from "../modes/kept";
  import { learnSource, learnTarget, liveLevel, openNote } from "../modes/learn";
  import NewLetter from "../modes/NewLetter.svelte";
  import { practiceSource } from "../modes/practice";
  import type { RoundResult } from "../modes/result";
  import RoundSwitches from "../modes/RoundSwitches.svelte";
  import Skilled from "../modes/Skilled.svelte";
  import type { Card, Source } from "../modes/source";
  import ToLearn from "../modes/ToLearn.svelte";
  import { settled, VIEW_MS } from "../typing/board.svelte";
  import { type Caps, learnCaps, practiceCaps } from "../typing/caps";
  import Typing from "../typing/Typing.svelte";
  import { stack } from "../ui/stack";

  let { mode }: { mode: Mode } = $props();

  interface ModeView {
    make: () => Source;
    /** the choices the source depends on */
    choices: () => unknown[];
    caps: (landed: RoundResult | null, numbers: boolean, started: boolean) => Caps;
    /** the tip of the space bar: the count of the whole mode */
    note?: () => string;
    /** lights the next key while the user types; Practice trains typing without looking, so it does not */
    guide?: boolean;
    switches?: Snippet<[RoundResult | null]>;
    /** the state of the mode in a few words, where the board is hidden or too small to read the keys */
    brief?: Snippet;
  }
  const MODES: Record<Mode, ModeView> = {
    learn: {
      make: learnSource,
      choices: () => [app.learnPick, app.replaced],
      caps: learnCaps,
      note: openNote,
      guide: true,
      brief: letterInWork,
    },
    practice: {
      make: practiceSource,
      choices: () => [app.kind.practice, app.level, app.difficulty, app.sprint, app.replaced],
      caps: practiceCaps,
      switches: roundSwitches,
    },
  };
  const view = $derived(MODES[mode]);
  // a wheel over a setting changes it many times a second: the text follows as the board does, twice a second at most
  const choices = settled(() => JSON.stringify(view.choices()), VIEW_MS);
  // the same choices give back the source of a round kept while another mode was open (modes/kept.ts)
  const source = $derived(sourceOf(mode, choices() ?? "", view.make));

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

{#snippet roundSwitches(landed: RoundResult | null)}<RoundSwitches {landed} />{/snippet}
{#snippet letterInWork()}
  {@const t = learnTarget()}
  {#if t && app.learn}
    <button
      type="button"
      class="ctl -m-1 -ml-2 flex items-center gap-2 rounded-md px-2 py-1 text-base whitespace-nowrap"
      aria-label="{T.letter.openOf(app.learn.unlocked, app.learn.letters.length)}. {T.nav.stats}"
      onclick={() => (app.statsOpen = true)}
    >
      <b class="finger-text font-semibold" style:--finger={fingerColor(t.letter.char)}>{t.letter.char.toUpperCase()}</b><span>{liveLevel(t.letter)}%</span>
      <span class="hidden tiny:inline" aria-hidden="true">·</span><span class="hidden tiny:inline">{T.letter.openOf(app.learn.unlocked, app.learn.letters.length)}</span>
    </button>
  {/if}
{/snippet}

<div class="stack h-full" use:stack>
  <div class={card ? "under" : ""}>
    <Typing {source} caps={view.caps} {after} note={view.note} guide={view.guide} switches={view.switches} brief={view.brief} />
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
