<script lang="ts">
  // The row over Reinforce's text. On the left the kind of round: so many words, or a chase, which lasts until another caret
  // catches the typist. On the right where the typist is: the word level, how many of the most common words the text has,
  // and the speed goal once the first rounds have measured it. The rounds move both (internal/modes/practice), so they are
  // not buttons. While a round is typed the choice steps back and takes no click: a pick begins a new round, so a stray
  // one would lose this one.
  import { app, type Kind } from "../core/state.svelte";
  import { T } from "../core/texts.svelte";
  import Option from "../ui/Option.svelte";
  import { setKind, speedGoal, WORDS } from "./practice";

  let {}: { fresh: string } = $props(); // no letter opens here

  const kinds: { kind: Kind; id: string; label: string }[] = $derived([
    { kind: "", id: "words", label: `${WORDS} ${T.round.unit(WORDS)}` },
    { kind: "chase", id: "chase", label: T.chase.name },
  ]);
  const level = $derived(app.practice?.wordLevels[app.practice.standing.level - 1]);
  const goal = $derived(speedGoal());
</script>

<div class="options">
  <div class={["kinds", { away: app.calm }]} role="radiogroup" aria-label={T.settings.round} aria-disabled={app.calm}>
    {#each kinds as o (o.id)}<Option group="round" value={o.id} label={o.label} on={o.kind === app.kind} pick={() => setKind(o.kind)} />{/each}
  </div>
  <div class="now">
    {#if level !== undefined}<span data-level>{T.level.name(level)}</span>{/if}
    {#if goal !== undefined}<span><span class="lowercase">{T.settings.goal}</span> <b data-goal>{goal}</b> {T.live.wpm}</span>{/if}
  </div>
</div>

<style>
  .options {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 0 14px;
  }
  .kinds,
  .now {
    display: flex;
    align-items: center;
    white-space: nowrap;
  }
  .kinds {
    gap: 4px;
    transition: opacity 300ms var(--ease);
  }
  .away {
    opacity: 0.3;
  }
  .now {
    gap: 20px;
    color: var(--sub);
    font: 500 15px/20px var(--font-ui);
    font-variant-numeric: tabular-nums;
  }
  /* in the colour of the words typed at this speed */
  b {
    color: var(--speed);
    font-weight: 600;
  }
</style>
