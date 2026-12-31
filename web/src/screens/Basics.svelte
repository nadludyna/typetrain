<script lang="ts">
  // Basics: two exercises from the home keys to all three rows, then the way on to Learn.
  // Each exercise has its own picture (screens/basics/) and a few rounds, none like the one before; the last round opens
  // the next exercise. The rings in the corner say how far each has come and open any of them, and so do the left and
  // right arrow keys. The board shows where each finger goes. Nothing here is saved to the stats; the
  // browser keeps the open exercise and the finished ones.
  import { untrack } from "svelte";
  import { LAST, OPEN, type Place, progressOf, rounds as fresh, STEPS } from "../core/basics";
  import { fingerOf, typed } from "../core/keys";
  import { app } from "../core/state.svelte";
  import { kept } from "../core/stored";
  import { keys } from "../core/route.svelte";
  import { T } from "../core/texts.svelte";
  import { board, Layer, VIEW_MS } from "../typing/boardState.svelte";
  import { fullCaps } from "../typing/caps";
  import { dismiss, toast } from "../ui/messages.svelte";
  import { once } from "../ui/once";
  import Ring from "../ui/Ring.svelte";
  import { tip } from "../ui/tip";
  import End from "./basics/End.svelte";
  import Path from "./basics/Path.svelte";
  import Scene from "./basics/Scene.svelte";

  const CHEER_MS = 480; // the keys of a finished round hop before the next one comes
  const from = progressOf(kept("basics", null));

  // the place asked for. With an arrow key hammered it runs ahead of the one on the screen, which changes twice a second
  // at most
  let picked: Place = from.step;
  let stage = $state<Place>(from.step); // on the screen
  let list = $state.raw(roundsOf(from.step));
  let round = $state(from.round); // rounds typed through since the step was opened
  let shown = $state(0); // the rounds shown so far
  let at = $state(0);
  let wrong = $state(""); // the wrong key pressed last at the one to press
  let ticked = $state(false); // the round is through, and the next one is about to come
  let done = $state(new Set(from.done)); // the steps typed through
  let pending: ReturnType<typeof setTimeout> | undefined; // the next round, or a place that waits for its turn
  let openedAt = Number.NEGATIVE_INFINITY;

  const step = $derived(STEPS.find((id) => id === stage));
  const way = $derived<Place[]>(done.has(LAST) ? [...STEPS, "end"] : [...STEPS]); // what the arrow keys go through
  const line = $derived(list[round] ?? "");
  const next = $derived(ticked ? "" : (line[at] ?? ""));
  // how far the step has come: its rounds, and the keys of the one on the screen
  const run = $derived((round + (ticked ? 1 : at / (line.length || 1))) / (list.length || 1));

  // Keep the starting position until both index fingers have found their bumps.
  const finger = $derived(step === "hands" && round === 0 && at >= 2 && next ? fingerOf(next) : "");

  function roundsOf(what: Place) {
    const id = STEPS.find((s) => s === what);
    return id ? fresh(id) : [];
  }

  /** go picks a place and opens it, at once or VIEW_MS after the one before. */
  function go(to: Place) {
    picked = to;
    clearTimeout(pending);
    const wait = openedAt + VIEW_MS - performance.now();
    if (wait > 0) pending = setTimeout(open, wait);
    else open();
  }

  /** open shows the picked place, a step from its first round. */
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

  $effect(() => app.setBasics({ step: stage, round: ticked && round + 1 < list.length ? round + 1 : round, done: [...done] }));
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

  board(Layer.screen, () => ({
    // the keys of the step, each tinted in its finger's colour
    caps: fullCaps(OPEN[step ?? LAST]),
    next,
    fingers: true,
    pulse: step === "hands" ? round === 0 && at === 0 : undefined,
  }));

  keys(onKey);
  function onKey(e: KeyboardEvent) {
    const by = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (by && !e.altKey && !e.ctrlKey && !e.metaKey) {
      e.preventDefault();
      const to = way[way.indexOf(picked) + by];
      if (!e.repeat && to) go(to);
      return;
    }
    if (!step) return; // the end has its own keys
    const ch = typed(e);
    if (!ch || picked !== stage) return; // the round on the screen is about to go
    if (e.getModifierState?.("CapsLock")) {
      toast(T.warn.caps);
      return;
    }
    dismiss(T.warn.caps);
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

  /** onward opens the next round, or after the last one the next step or the end. */
  function onward() {
    if (round + 1 >= list.length) return go(way[way.indexOf(stage) + 1] ?? "end");
    round++;
    show();
  }
</script>

{#snippet rings()}
  <div class="steps">
    <span class="round">{T.basics.round(round + 1, list.length)}</span>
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
    </ol>
  </div>
{/snippet}

{#if step}
  <Scene title={T.basics.name[step]} how={next === " " ? T.basics.thumb : finger ? T.aim.by(next, finger) : T.basics.how[step]} label={T.name.line} corner={rings}>
    <div class="line tray" role="img" aria-label={[...line].map((ch) => (ch === " " ? T.name.space : ch)).join(" ")}>
      {#key shown}<Path {step} {line} {at} {ticked} {wrong} />{/key}
    </div>
  </Scene>
{:else}
  <Scene title={T.basics.end.title}><End open={go} /></Scene>
{/if}

<style>
  .steps {
    display: flex;
    align-items: center;
    gap: 14px;
    flex: none;
  }
  .round {
    color: var(--sub);
    font-size: calc(15px * var(--label));
    font-weight: 500;
    font-variant-numeric: tabular-nums;
  }
  @media (max-width: 39.99em) {
    .round { display: none; }
  }
  .way {
    display: flex;
    flex: none;
    margin-right: -6px; /* the last ring ends where the board does: its button is wider */
    align-items: center;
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
  @media (max-width: 39.94em) and (orientation: portrait) {
    .way {
      margin-right: -3px;
    }
    .step {
      width: 26px;
    }
    .stop.linked::after {
      width: 6px;
      margin-inline: -3px;
    }
  }
  @media (max-width: 22.4em) and (orientation: portrait) {
    .way {
      margin-right: -1px;
    }
    .step {
      width: 23px;
    }
    .stop.linked::after {
      display: none;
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
