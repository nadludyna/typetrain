<script lang="ts">
  // Basics: four exercises from the first touch of F and J to whole words, then the mini-games and the way on to Learn.
  // Each exercise has its own picture (screens/basics/) and a few rounds, none like the one before; the last round opens
  // the next exercise. The rings in the corner say how far each has come and open any of them, the word after them the
  // games, and so do the left and right arrow keys. A hand on either side shows the finger to press with. Nothing here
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
  import Ring from "../ui/Ring.svelte";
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
  const ended = $derived(STEPS.every((id) => done.has(id)));
  const game = $derived(GAMES.find((id) => id === stage));
  const line = $derived(list[round] ?? "");
  const next = $derived(ticked ? "" : (line[at] ?? ""));
  // how far the step has come: its rounds, and the keys of the one on the screen
  const run = $derived((round + (ticked ? 1 : at / (line.length || 1))) / (list.length || 1));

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
  $effect(() => keep("basics", { step: step ?? "games", round: ticked && round + 1 < list.length ? round + 1 : round, done: [...done] }));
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
    // the keys of the step, each tinted in its finger's colour
    caps: step ? fullCaps(OPEN[step]) : {},
    next,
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
    {#each STEPS as id, i (id)}
      <li class={["stop", { linked: i < STEPS.length - 1, passed: done.has(id) && i < STEPS.length - 1 && done.has(STEPS[i + 1] ?? id) }]}>
        <button
          type="button"
          class={["step", { here: id === stage, done: done.has(id) && id !== stage }]}
          aria-label="{T.basics.name[id]}{done.has(id) ? `. ${T.basics.passed}` : id === stage ? `. ${round + 1} / ${list.length}` : ''}"
          aria-current={id === stage ? "step" : undefined}
          {@attach tip(() => T.basics.name[id])}
          onclick={once(() => go(id))}><span class="disc"><Ring way={id === stage ? run : done.has(id) ? 1 : 0} /><svg class="tick" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M7 12.5l3.5 3.5L17 9" /></svg></span></button
        >
      </li>
    {/each}
    <li class="games-item">
      <button type="button" class={["games", { here: stage === "games" }]} aria-current={stage === "games" ? "step" : undefined} onclick={once(() => go("games"))}>{T.games.tab}</button>
    </li>
  </ol>
{/snippet}

{#snippet again()}
  <div class="again">
    {@render way()}
    <p>{T.basics.end.again}</p>
  </div>
{/snippet}

{#if step}
  <Scene title={T.basics.name[step]} how={T.basics.how[step]} label={T.name.line} lit={fingerOf(next)} corner={way}>
    <div class="line tray" role="img" aria-label={[...line].map((ch) => (ch === " " ? T.name.space : ch)).join(" ")}>
      {#key shown}<Path {step} {line} {at} {ticked} {wrong} />{/key}
    </div>
  </Scene>
{:else if game}
  <Play {game} leave={() => go("games")} />
{:else}
  <Choice corner={ended ? again : way} {ended} open={go} />
{/if}

<style>
  .way {
    display: flex;
    flex: none;
    align-items: center;
  }
  .again {
    display: grid;
    flex: none;
    justify-items: end;
  }
  .again p {
    margin-top: 10px;
    color: var(--sub);
    font-size: 15px;
    font-weight: 500;
    line-height: 24px;
  }
  @media (max-height: 39.99em) {
    .again p {
      margin-top: 0;
    }
  }
  /* no second row in a very low or a narrow window */
  @media (max-height: 29.99em), (max-width: 39.94em) {
    .again p {
      display: none;
    }
  }
  .stop {
    position: relative;
    display: flex;
    align-items: center;
  }
  .stop.linked::after {
    content: "";
    width: 12px;
    height: 2px;
    margin-inline: -6px;
    background: var(--ghost);
    pointer-events: none;
  }
  .stop.passed::after {
    background: color-mix(in srgb, var(--progress) 55%, var(--ghost));
  }
  .games-item {
    display: flex;
    align-items: center;
  }
  .games-item::before {
    content: "";
    width: 1px;
    height: 16px;
    margin-left: 6px;
    background: var(--ghost);
  }
  .line {
    position: absolute;
    inset: 0;
  }
  /* a ring for each exercise, with room around it for the pointer. One that is done is a full disc with a tick */
  .step {
    --ring: var(--ghost);
    position: relative;
    z-index: 1;
    display: grid;
    width: 32px;
    height: 32px;
    place-items: center;
    border-radius: 9px;
  }
  .step.here {
    --ring: var(--muted);
  }
  .step:hover {
    --ring: var(--faint);
  }
  .disc {
    position: relative;
    display: grid;
    width: 20px;
    height: 20px;
    place-items: center;
    border-radius: 50%;
    background: var(--paper);
  }
  .done .disc {
    background: var(--progress);
  }
  .tick {
    display: none;
    width: 20px;
    stroke: var(--paper);
    stroke-width: 2.6;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .done .tick {
    display: block;
  }
  .games {
    height: 32px;
    margin-right: -8px;
    margin-left: 6px;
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
      width: 26px;
    }
    .stop.linked::after {
      width: 6px;
      margin-inline: -3px;
    }
    .games-item::before {
      margin-left: 4px;
    }
  }
  @media (max-width: 22.4em) {
    .step {
      width: 23px;
    }
    .stop.linked::after,
    .games-item::before {
      display: none;
    }
    .games {
      margin-left: 0;
    }
  }
  @media (forced-colors: active) {
    .done .disc {
      forced-color-adjust: none;
      background: Highlight;
    }
    .done .tick {
      stroke: HighlightText;
    }
  }
</style>
