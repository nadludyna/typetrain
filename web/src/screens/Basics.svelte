<script lang="ts">
  // Basics: three exercises, from the home keys to all three rows and then to every letter from memory. All three are a lap.
  // Its end shows the pace beside the laps before it, and lights the way on: one more lap until the pace is enough for
  // words, then Learn. While a lap is typed nothing says its time.
  // Each exercise has its own picture (screens/basics/) and a few rounds, none like the one before; the last round opens
  // the next exercise. The rings in the corner say how far each has come and open any of them, and so do the left and
  // right arrow keys. The board shows where each finger goes. Nothing here is saved to the stats; the
  // browser keeps the open exercise and the finished ones.
  // The last one, Keys, makes its rounds as it goes (core/drill.ts): the board starts grey and without letters but for
  // the bumps, a key fills with its finger's colour as its letter is found without help, and has its letter again once it is
  // full. Help is the key lit on the board with its letter, for who stops before one or misses it.
  import { untrack } from "svelte";
  import { lapped, type Place, progressOf, READY, ready, rounds as fresh, STEPS, timed } from "../core/basics";
  import { type Found, foundOf, full, need, round as drill, share } from "../core/drill";
  import { fingerOf, typed } from "../core/keys";
  import { app } from "../core/state.svelte";
  import { LETTERS } from "../core/letters";
  import { kept } from "../core/stored";
  import { keys } from "../core/route.svelte";
  import { T } from "../core/texts";
  import { VIEW_MS } from "../core/calm.svelte";
  import { board, Layer } from "../typing/boardState.svelte";
  import { dismiss, toast } from "../ui/messages.svelte";
  import { once } from "../ui/once";
  import Ring from "../ui/Ring.svelte";
  import { tip } from "../ui/tip";
  import End from "./basics/End.svelte";
  import Path from "./basics/Path.svelte";
  import Scene from "./basics/Scene.svelte";

  const CHEER_MS = 400; // the keys of a finished round hop before the next one comes
  const HELP_MS = 2000; // a letter of Keys not found for so long has its key lit
  const from = progressOf(kept("basics", null));

  // the place asked for. With an arrow key hammered it runs ahead of the one on the screen, which changes twice a second
  // at most
  let picked: Place = from.step;
  let stage = $state<Place>(from.step); // on the screen
  let found = $state.raw<Found>(from.found); // the letters of Keys
  let again: string[] = []; // those that took help in the round
  let met = new Set<string>(); // those that have come in the round
  let helped = $state(false); // the letter to press has its key lit
  let laps = $state.raw(from.laps); // the pace of every lap so far
  let lap = $state.raw(from.lap); // the time of the one that goes on
  let pressed = 0; // when the last right key of the round was pressed
  const times = $derived(need(laps.length)); // how often Keys asks for a letter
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
  const line = $derived(list[round] ?? "");
  const next = $derived(ticked ? "" : (line[at] ?? ""));
  // how far the step has come: its rounds, and the keys of the one on the screen
  const run = $derived(
    step === "keys" ? share(found, times) : (round + (ticked ? 1 : at / (line.length || 1))) / (list.length || 1),
  );
  /** through: the round on the screen is the last one of its step */
  const through = () => (stage === "keys" ? share(found, times) === 1 : round + 1 >= list.length);

  // Keep the starting position until both index fingers have found their bumps.
  const finger = $derived(next && (step === "hands" ? round === 0 && at >= 2 : helped) ? fingerOf(next) : "");

  function roundsOf(what: Place) {
    if (what === "keys") {
      const line = drill(found, times, again, Math.random);
      again = [];
      met = new Set();
      return [line];
    }
    const id = STEPS.find((s) => s === what);
    return id ? fresh(id, laps.length) : [];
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
    found = {};
    again = [];
    list = roundsOf(stage);
    round = 0;
    show();
  }

  /** another begins the next lap. */
  function another() {
    done = new Set();
    lap = { ms: 0, keys: 0 };
    go("hands");
  }

  function show() {
    clearTimeout(pending);
    shown++;
    at = 0;
    wrong = "";
    ticked = false;
  }

  $effect(() =>
    app.setBasics({ step: stage, round: ticked && round + 1 < list.length ? round + 1 : round, done: [...done], found, laps, lap }),
  );
  // every letter of Keys begins without help
  $effect(() => {
    void [shown, at];
    helped = false;
    if (step !== "keys" || !next) return;
    const timer = setTimeout(() => (helped = true), HELP_MS);
    return () => clearTimeout(timer);
  });
  $effect(() => () => clearTimeout(pending));
  // everything was reset: no step is done, and the first one is open
  let begun = app.replaced.basics;
  $effect(() => {
    if (app.replaced.basics === begun) return;
    begun = app.replaced.basics;
    untrack(() => {
      laps = [];
      another();
    });
  });

  board(Layer.screen, () =>
    step === "keys"
      ? {
          next: helped ? next : "",
          pulse: false,
          fills: Object.fromEntries([...LETTERS].map((ch) => [ch, Math.min(foundOf(found, ch) / times, 1)])),
          unnamed: [...LETTERS].filter((ch) => foundOf(found, ch) < times && !(helped && ch === next)).join(""),
        }
      : { next, pulse: step === "hands" ? round === 0 && at === 0 : undefined },
  );

  keys(onKey);
  function onKey(e: KeyboardEvent) {
    const by = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (by && picked !== "end" && !e.altKey && !e.ctrlKey && !e.metaKey) {
      e.preventDefault();
      const to = STEPS[STEPS.findIndex((id) => id === picked) + by];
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
      if (through()) return;
      onward();
      if (ch !== line[at]) return;
    }
    if (ch !== line[at]) {
      wrong = ch;
      if (step === "keys") helped = true;
      return;
    }
    if (step === "keys") {
      if (helped) again.push(ch);
      else if (!met.has(ch)) found = { ...found, [ch]: foundOf(found, ch) + 1 };
      met.add(ch);
    }
    if (at > 0) lap = timed(lap, e.timeStamp - pressed);
    pressed = e.timeStamp;
    wrong = "";
    at++;
    if (at < line.length) return;
    ticked = true;
    if (through()) done = new Set([...done, step]);
    pending = setTimeout(onward, CHEER_MS);
  }

  /** leave goes on from a step that is through: to the next one not done, back to one passed over, or to the end of the lap. */
  function leave() {
    const left = STEPS.filter((id) => !done.has(id));
    const next = left.find((id) => STEPS.indexOf(id) > STEPS.findIndex((s) => s === stage)) ?? left[0];
    if (!next) laps = lapped(laps, lap);
    go(next ?? "end");
  }

  /** onward opens the next round, or after the last one what comes after the step. */
  function onward() {
    if (through()) return leave();
    if (stage === "keys") list = roundsOf(stage);
    else round++;
    show();
  }
</script>

{#snippet rings()}
  <div class="steps">
    {#if laps.length}<span class="lap">{T.basics.lap(laps.length + 1)}</span>{/if}
    <ol class="way" aria-label={T.page.steps}>
      {#each STEPS as id, i (id)}
        <li class={["stop", { linked: i < STEPS.length - 1, passed: done.has(id) && i < STEPS.length - 1 && done.has(STEPS[i + 1] ?? id) }]}>
          <button
            type="button"
            class={["step", { here: id === stage, done: done.has(id) && id !== stage }]}
            aria-label="{T.basics.name[id]}{done.has(id) ? `. ${T.basics.passed}` : id !== stage ? '' : id === 'keys' ? `. ${full(found, times)} / ${LETTERS.length}` : `. ${round + 1} / ${list.length}`}"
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
  <Scene title={T.basics.end.pace(laps.at(-1) ?? 0)} how={ready(laps) ? T.basics.end.ready : T.basics.end.soon(READY)}>
    <End {laps} again={another} />
  </Scene>
{/if}

<style>
  .steps {
    display: flex;
    align-items: center;
    gap: 14px;
    flex: none;
  }
  .lap {
    color: var(--sub);
    font-size: calc(var(--say) * var(--label));
    font-weight: 500;
    white-space: nowrap;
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
