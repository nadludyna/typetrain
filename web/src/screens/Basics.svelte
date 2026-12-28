<script lang="ts">
  // Basics: four exercises from the first touch of F and J to whole words, then the mini-games and the way on to Learn.
  // Each exercise has its own picture (screens/basics/) and a few rounds, none like the one before; the last round opens
  // the next exercise. The bars in the corner open any of them, the word after them the games, and so do the left and
  // right arrow keys. The space bar counts the rounds. A hand on either side shows the finger to press with. Nothing here
  // is saved to the stats; the browser keeps the open exercise and the finished ones.
  import { untrack } from "svelte";
  import { OPEN, progressOf, rounds as fresh, STEPS, type Step } from "../core/basics";
  import { GAMES, type Game } from "../core/games";
  import { fingerOf, typed } from "../core/keys";
  import { app } from "../core/state.svelte";
  import { keep, kept } from "../core/stored";
  import { keys } from "../core/route.svelte";
  import { T } from "../core/texts.svelte";
  import { board, Layer, VIEW_MS } from "../typing/boardState.svelte";
  import { fullCaps } from "../typing/caps";
  import { once } from "../ui/once";
  import { tip } from "../ui/tip";
  import Choice from "./basics/Choice.svelte";
  import Path from "./basics/Path.svelte";
  import Play from "./basics/Play.svelte";
  import Scene from "./basics/Scene.svelte";

  /** what stands on the screen: a step, the choice of games, or a game */
  type Stage = Step | "games" | Game;
  const WAY: Stage[] = [...STEPS, "games"]; // what the arrow keys go through

  const CHEER_MS = 480; // the keys of a finished round hop before the next one comes
  const from = progressOf(kept("basics", null));

  // the stage asked for. With an arrow key hammered it runs ahead of the one on the screen, which changes twice a second
  // at most
  let picked: Stage = from.step;
  let stage = $state<Stage>(from.step); // on the screen
  let list = $state.raw(roundsOf(from.step));
  let round = $state(from.round); // rounds typed through since the step was opened
  let shown = $state(0); // the rounds shown so far
  let at = $state(0);
  let wrong = $state(""); // the wrong key pressed last at the one to press
  let ticked = $state(false); // the round is through, and the next one is about to come
  let done = $state(new Set(from.done)); // the steps typed through
  let pending: ReturnType<typeof setTimeout> | undefined; // the next round, or a stage that waits for its turn
  let openedAt = Number.NEGATIVE_INFINITY;

  const step = $derived(STEPS.find((id) => id === stage));
  const game = $derived(GAMES.find((id) => id === stage));
  const line = $derived(list[round] ?? "");
  const next = $derived(ticked ? "" : (line[at] ?? ""));
  // how far the step has come: its rounds, and the keys of the one on the screen
  const run = $derived((round + (ticked ? 1 : at / (line.length || 1))) / (list.length || 1));
  const said = $derived(Math.min(round + 1, list.length));

  function roundsOf(what: Stage) {
    const id = STEPS.find((s) => s === what);
    return id ? fresh(id) : [];
  }

  /** go picks a stage and opens it, at once or VIEW_MS after the one before. */
  function go(to: Stage) {
    picked = to;
    clearTimeout(pending);
    const wait = openedAt + VIEW_MS - performance.now();
    if (wait > 0) pending = setTimeout(open, wait);
    else open();
  }

  /** open shows the picked stage, a step from its first round. */
  function open() {
    openedAt = performance.now();
    stage = picked;
    list = roundsOf(stage);
    round = 0;
    show();
  }

  function show() {
    clearTimeout(pending);
    shown++;
    at = 0;
    wrong = "";
    ticked = false;
  }

  // a game is not come back to: the choice of games is
  $effect(() => keep("basics", { step: step ?? "games", round, done: [...done] }));
  $effect(() => () => clearTimeout(pending));
  // everything was reset: no step is done, and the first one is open
  let begun = app.replaced.basics;
  $effect(() => {
    if (app.replaced.basics === begun) return;
    begun = app.replaced.basics;
    untrack(() => {
      done = new Set();
      go("hands");
    });
  });

  // the games and the choice of them show their own boards over this one
  board(Layer.screen, () => ({
    // the keys of the step, each with its finger's colour on its side
    caps: step ? fullCaps(OPEN[step]) : {},
    next,
    space: step ? { fill: run, label: T.basics.rounds(said, list.length) } : undefined,
    pulse: step === "hands" && round === 0 && at === 0,
  }));

  keys(onKey);
  function onKey(e: KeyboardEvent) {
    const way = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (way && !e.altKey && !e.ctrlKey && !e.metaKey) {
      e.preventDefault();
      // none out of a game, open or about to be: Esc leaves it
      const from = game ? -1 : WAY.indexOf(picked);
      const to = from < 0 ? undefined : WAY[from + way];
      if (!e.repeat && to) go(to);
      return;
    }
    if (!step) return; // the keys of a game and of the choice are their own
    const ch = typed(e);
    if (!ch || picked !== stage) return; // the round on the screen is about to go
    // a key while the round goes counts on the next one, if it is its first
    if (ticked) {
      if (round + 1 >= list.length) return;
      onward();
      if (ch !== line[at]) return;
    }
    if (ch !== line[at]) {
      wrong = ch;
      return;
    }
    wrong = "";
    at++;
    if (at < line.length) return;
    ticked = true;
    if (round + 1 >= list.length) done = new Set([...done, step]);
    pending = setTimeout(onward, CHEER_MS);
  }

  /** onward opens the next round, or after the last one the next stage. */
  function onward() {
    if (round + 1 >= list.length) return go(WAY[WAY.indexOf(stage) + 1] ?? "games");
    round++;
    show();
  }
</script>

{#snippet way()}
  <ol class="way" aria-label={T.page.steps}>
    {#each STEPS as id (id)}
      <li>
        <button
          type="button"
          class="step"
          class:here={id === stage}
          aria-label="{T.basics.name[id]}{done.has(id) ? `. ${T.basics.passed}` : ''}"
          aria-current={id === stage ? "step" : undefined}
          use:tip={T.basics.name[id]}
          onclick={once(() => go(id))}><i style:scale="{id === stage ? run : done.has(id) ? 1 : 0} 1"></i></button
        >
      </li>
    {/each}
    <li>
      <button type="button" class="games" class:here={stage === "games"} aria-current={stage === "games" ? "step" : undefined} onclick={once(() => go("games"))}>{T.games.tab}</button>
    </li>
  </ol>
{/snippet}

{#if step}
  <Scene title={T.basics.name[step]} how={T.basics.how[step]} label={T.name.line} lit={fingerOf(next)} corner={way}>
    <div class="line" role="img" aria-label={[...line].map((ch) => (ch === " " ? T.name.space : ch)).join(" ")}>
      {#key shown}<Path {step} {line} {at} {ticked} {wrong} />{/key}
    </div>
  </Scene>
{:else if game}
  <Play {game} leave={() => go("games")} />
{:else}
  <Choice corner={way} open={go} />
{/if}

<style>
  .way {
    display: flex;
    flex: none;
    align-items: center;
  }
  .line {
    position: absolute;
    inset: 0;
  }
  /* one bar for each exercise, with room around it for the pointer */
  .step {
    display: grid;
    width: 36px;
    height: 32px;
    padding-inline: 4px;
    align-items: center;
    border-radius: 6px;
  }
  .step::before,
  .step i {
    grid-area: 1 / 1;
    height: 5px;
    border-radius: 3px;
    background: var(--ghost);
    content: "";
  }
  .step.here::before {
    background: var(--muted);
  }
  .step:hover::before {
    background: var(--faint);
  }
  .step i {
    z-index: 1;
    background: var(--accent-line);
    transform-origin: left;
    transition: scale 140ms var(--ease);
  }
  .games {
    height: 32px;
    margin-right: -8px;
    margin-left: 4px;
    padding-inline: 8px;
    border-radius: 6px;
    color: var(--faint);
    font-size: 17px;
    font-weight: 600;
  }
  .games:hover,
  .games.here {
    color: var(--ink);
  }
  @media (max-width: 39.94em) {
    .step {
      width: 24px;
      padding-inline: 3px;
    }
  }
  @media (max-width: 22.4em) {
    .step {
      width: 20px;
    }
    .games {
      margin-left: 0;
    }
  }
  @media (forced-colors: active) {
    .step::before {
      background: GrayText;
    }
    .step.here::before {
      background: CanvasText;
    }
    .step i {
      forced-color-adjust: none;
      background: Highlight;
    }
  }
</style>
