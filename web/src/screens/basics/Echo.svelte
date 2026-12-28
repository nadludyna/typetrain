<script lang="ts">
  // Memory: the keys of a chain light one after another, and the player repeats them. Each chain is the one before with
  // one key more. The first wrong key ends the game and shows the right one.
  import { longer, showMs } from "../../core/games";
  import { fingerOf } from "../../core/keys";
  import { T } from "../../core/texts.svelte";
  import { board, Layer } from "../../typing/boardState.svelte";
  import { Clock } from "./clock.svelte";
  import Key from "./Key.svelte";
  import type { Play } from "./Play.svelte";
  import Scene from "./Scene.svelte";
  import Score from "./Score.svelte";

  let { best, scored, end, caps, leave }: Play = $props();

  const CHEER_MS = 480; // the keys of a repeated chain hop before the next one comes
  const SLIP_MS = 1100; // the right key is shown before the game ends
  const ROW = 10; // keys in a row of a long chain

  let chain = $state(longer(""));
  let repeated = $state(0); // keys in the longest chain repeated
  let phase = $state<"watch" | "repeat" | "through" | "over">("watch");
  let since = 0; // ms since the phase began
  let showing = $state(-1); // the key of the chain that is lit
  let at = $state(0);
  let wrong = $state("");

  function begin(next: typeof phase) {
    phase = next;
    since = 0;
    if (next !== "watch") return;
    showing = -1;
    at = 0;
  }

  const clock = new Clock(
    (ms) => {
      since += ms;
      if (phase === "watch") {
        showing = Math.floor(since / showMs(chain.length)) - 1;
        if (showing >= chain.length) begin("repeat");
      } else if (phase === "through" && since >= CHEER_MS) {
        chain = longer(chain);
        begin("watch");
      } else if (phase === "over" && since >= SLIP_MS) end(repeated);
    },
    (ch) => {
      // whoever has seen the last key may begin while it is still lit; another key is not taken as a mistake yet
      if (phase === "watch" && showing === chain.length - 1 && ch === chain[0]) begin("repeat");
      if (phase !== "repeat") return;
      if (ch !== chain[at]) {
        wrong = ch;
        begin("over");
        return;
      }
      at++;
      if (at < chain.length) return;
      repeated = chain.length;
      scored(repeated);
      begin("through");
    },
  );
  // whoever comes back in the middle of a chain, or of an answer, sees the chain from its start
  $effect(() => {
    if (clock.away && (phase === "watch" || phase === "repeat")) begin("watch");
  });

  const next = $derived(phase === "watch" ? (chain[showing] ?? "") : phase === "over" ? (chain[at] ?? "") : "");
  const rows = $derived(Math.ceil(chain.length / ROW));
  board(Layer.screen, () => ({
    caps,
    next,
    space: {
      fill: (phase === "watch" ? Math.max(0, showing + 1) : at) / chain.length,
      label: phase === "watch" ? T.games.watch : T.games.repeat,
    },
    back: leave,
  }));
</script>

<Scene title={T.games.name.echo} how={T.games.how.echo} paused={clock.away} lit={fingerOf(next)}>
  {#snippet corner()}<Score score={repeated} {best} />{/snippet}
  <div class="chain" class:ticked={phase === "through"} role="img" aria-label={[...chain].join(" ")} style:--rows={rows} style:--row={Math.min(ROW, chain.length)}>
    {#each chain as ch, i (i)}
      {@const past = phase !== "watch" && i < at}
      {@const lit = phase === "watch" ? i === showing : phase === "over" && i === at}
      <span class="place" style:--i={i}><Key {ch} {past} {lit} blank={!past && !lit} wrong={i === at ? wrong : ""} /></span>
    {/each}
  </div>
</Scene>

<style>
  /* keys as large as their rows let them be */
  .chain {
    --gap: 16px;
    --h: min(58px, (100cqh - (var(--rows) - 1) * var(--gap)) / var(--rows) - 5px);
    --w: min(68px, (100cqw - (var(--row) - 1) * 12px) / var(--row));
    --letter: min(20px, var(--h) * 0.45);
    position: absolute;
    inset: 0;
    display: flex;
    flex-wrap: wrap;
    align-content: center;
    justify-content: center;
    gap: var(--gap) min(36px, (100cqw - var(--row) * var(--w)) / var(--row));
  }
  .place {
    position: relative;
    width: var(--w);
    height: var(--h);
    margin-bottom: 5px;
  }
  @media (max-height: 39.99em) {
    .chain {
      --gap: 8px;
    }
    /* clear of the instruction, which is just above the first row */
    .chain :global(.wrong) {
      top: -6px;
    }
  }
</style>
