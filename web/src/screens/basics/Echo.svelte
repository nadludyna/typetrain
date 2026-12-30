<script lang="ts">
  // Memory: the keys of a chain light one after another, on the board too, and the player repeats them. Then only one more
  // key lights, and the player repeats the chain with it. A wrong key takes a life, shows the right one, and the whole
  // chain is shown again. Chains repeated without a slip give a life back.
  import { ECHO_HEAL, echoStage, heals, LIVES, longer, showMs } from "../../core/games";
  import { fingerOf } from "../../core/keys";
  import { T } from "../../core/texts.svelte";
  import { board, Layer } from "../../typing/boardState.svelte";
  import { fullCaps } from "../../typing/caps";
  import { Brief, Clock } from "./clock.svelte";
  import Key from "./Key.svelte";
  import type { Play } from "./Play.svelte";
  import Scene from "./Scene.svelte";
  import Score from "./Score.svelte";

  let { best, scored, end, leave }: Play = $props();

  const CHEER_MS = 700; // the keys of a repeated chain hop before the next one comes
  const SLIP_MS = 1600; // the right key is shown before the chain is shown again
  const HIT_MS = 300; // a right key is lit on the board for this long
  const ROW = 10; // keys in a row of a long chain

  let chain = $state(longer(""));
  let repeated = $state(0); // keys in the longest chain repeated
  let lives = $state(LIVES);
  let streak = $state(0); // chains repeated in a row, on the way to one more life
  let missed = ""; // the keys that were not remembered
  let phase = $state<"watch" | "repeat" | "right" | "slip">("watch");
  let since = 0; // ms since the phase began
  let showing = $state(-1); // the key of the chain that is lit
  let from = 0; // the first one to be shown: all of a new chain, or only the key it has more
  let at = $state(0);
  let wrong = $state("");
  let along = false; // a key was pressed as it was shown: the player taps along with the chain
  const hit = new Brief<string>(); // the right key pressed last

  function begin(next: typeof phase, first = 0) {
    phase = next;
    since = 0;
    if (next !== "watch") return;
    from = first;
    showing = first - 1;
    at = 0;
    wrong = "";
    along = false;
  }

  const clock = new Clock(
    (ms) => {
      since += ms;
      hit.tick(ms);
      if (phase === "watch") {
        showing = from + Math.floor(since / showMs(chain.length)) - 1;
        if (showing >= chain.length) begin("repeat");
      } else if (phase === "right" && since >= CHEER_MS) {
        chain = longer(chain);
        begin("watch", chain.length - 1);
      } else if (phase === "slip" && since >= SLIP_MS) {
        if (lives) begin("watch");
        else end(repeated, missed);
      }
    },
    (ch) => {
      // whoever has seen the last key may begin while it is still lit; another key is not taken as a mistake yet. Where the
      // chain ends with its first key, that key from a player who taps along begins nothing
      if (phase === "watch") {
        const shown = ch === chain[showing];
        if (showing === chain.length - 1 && ch === chain[0] && !(along && shown)) begin("repeat");
        else if (shown) along = true;
      }
      if (phase !== "repeat") return;
      const want = chain[at] ?? "";
      if (ch !== want) {
        wrong = ch;
        lives--;
        streak = 0;
        if (!missed.includes(want)) missed += want;
        begin("slip");
        return;
      }
      hit.set(ch, HIT_MS);
      at++;
      if (at < chain.length) return;
      repeated = chain.length;
      scored(repeated);
      ({ lives, streak } = heals(lives, streak, ECHO_HEAL));
      begin("right");
    },
  );
  // whoever comes back in the middle of a chain, or of an answer, sees the chain from its start
  $effect(() => {
    if (clock.away && (phase === "watch" || phase === "repeat")) begin("watch");
  });

  const next = $derived(
    phase === "watch" ? (chain[showing] ?? "") : phase === "slip" ? (chain[at] ?? "") : (hit.now ?? ""),
  );
  const how = $derived(phase === "slip" && !lives ? T.games.do.last : T.games.do[phase]);
  const rows = $derived(Math.ceil(chain.length / ROW));
  const caps = $derived(fullCaps(echoStage(chain.length).letters));
  board(Layer.screen, () => ({
    caps,
    next,
    miss: wrong,
    space: { fill: (phase === "watch" ? Math.max(0, showing + 1) : at) / chain.length, label: "" },
    back: leave,
  }));
</script>

<Scene title={T.games.name.echo} {how} others={[T.games.do.watch, T.games.do.repeat, T.games.do.right, T.games.do.slip]} paused={clock.away} lit={fingerOf(next)}>
  {#snippet corner()}<Score score={repeated} {best} {lives} heal={streak / ECHO_HEAL} />{/snippet}
  <div class={["chain tray", { ticked: phase === "right" }]} role="img" aria-label={[...chain].join(" ")} style:--rows={rows} style:--row={Math.min(ROW, chain.length)}>
    {#each chain as ch, i (i)}
      {const known = $derived(phase !== "watch" && i < at)}
      {const lit = $derived(phase === "watch" ? i === showing : phase === "slip" && i === at)}
      <span class="place" style:--i={i}><Key {ch} sided={known} {lit} blank={!known && !lit} here={phase === "repeat" && i === at} wrong={i === at ? wrong : ""} /></span>
    {/each}
  </div>
</Scene>

<style>
  /* keys as large as their rows let them be */
  .chain {
    --gap: 14px;
    --h: min(56px, (100cqh - 24px - (var(--rows) - 1) * var(--gap)) / var(--rows) - 5px);
    --w: min(64px, (100cqw - 40px - (var(--row) - 1) * 12px) / var(--row));
    --letter: min(20px, var(--h) * 0.45);
    position: absolute;
    inset: 0;
    display: flex;
    flex-wrap: wrap;
    align-content: center;
    justify-content: center;
    padding: 12px 20px;
    gap: var(--gap) min(28px, (100cqw - 40px - var(--row) * var(--w)) / var(--row));
  }
  .place {
    position: relative;
    width: var(--w);
    height: var(--h);
    margin-bottom: 4px;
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
