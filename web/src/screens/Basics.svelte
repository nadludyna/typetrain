<script lang="ts">
  // Basics: six exercises from the first touch of F and J to whole words, then Learn. Each has its own picture
  // (screens/basics/) and a few rounds, none like the one before; the last round opens the next exercise. The bars in the
  // corner open any of them, and so do the left and right arrow keys. The space bar counts the rounds. A hand on either
  // side shows the finger to press with. Nothing here is saved to the stats; the browser keeps the open exercise and the finished ones.
  import { untrack } from "svelte";
  import { OPEN, progressOf, rounds as fresh, STEPS } from "../core/basics";
  import { fingerOf, letterOf } from "../core/keys";
  import { app } from "../core/state.svelte";
  import { keep, kept } from "../core/stored";
  import { keys } from "../core/route.svelte";
  import { T } from "../core/texts.svelte";
  import { board, Layer, VIEW_MS } from "../typing/boardState.svelte";
  import Card from "../modes/Card.svelte";
  import { fullCaps } from "../typing/caps";
  import Hand from "../ui/Hand.svelte";
  import { once } from "../ui/once";
  import { tip } from "../ui/tip";
  import Path from "./basics/Path.svelte";

  const END = STEPS.length;
  const CHEER_MS = 480; // the keys of a finished round hop before the next one comes
  const SHOW_MS = 640; // each key of a sequence to remember, and the moment before the first one
  const from = progressOf(kept("basics", null));

  // the step asked for. With an arrow key hammered it runs ahead of the one on the screen, which changes twice a second
  // at most
  let picked = from.step;
  let stage = $state(from.step); // the step on the screen
  let list = $state.raw(roundsOf(from.step));
  let round = $state(from.round); // rounds typed through since the step was opened
  let shown = $state(0); // the rounds shown so far
  let at = $state(0);
  let wrong = $state(""); // the wrong key pressed last at the one to press
  let ticked = $state(false); // the round is through, and the next one is about to come
  let showing = $state(-2); // the key of a sequence being shown: -1 before the first, -2 when it is the user's turn
  let done = $state(new Set(from.done)); // the steps typed through
  let pending: ReturnType<typeof setTimeout> | undefined; // the next round, a step that waits for its turn, the next key shown
  let openedAt = Number.NEGATIVE_INFINITY;

  const step = $derived(STEPS[stage]); // none at the end
  const line = $derived(list[round] ?? "");
  const next = $derived.by(() => {
    if (!step || ticked) return "";
    if (step === "echo") return line[showing] ?? "";
    return line[at] ?? "";
  });
  // the letters Learn starts with, not all that are open: the user may come back to Basics late
  const firstLetters = $derived((app.learn?.letters ?? []).slice(0, app.learn?.start ?? 0).map((l) => l.char));
  // how far the step has come: its rounds, and the keys of the one on the screen
  const run = $derived((round + (ticked ? 1 : at / (line.length || 1))) / (list.length || 1));
  const said = $derived(Math.min(round + 1, list.length));

  function roundsOf(n: number) {
    const id = STEPS[n];
    return id ? fresh(id) : [];
  }

  /** go picks a step (END is the card after the last one) and opens it, at once or VIEW_MS after the one before. */
  function go(to: number) {
    picked = Math.min(to, END);
    clearTimeout(pending);
    const wait = openedAt + VIEW_MS - performance.now();
    if (wait > 0) pending = setTimeout(open, wait);
    else open();
  }

  /** open shows the picked step from its first round. */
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
    showing = -2;
    if (step === "echo") demo();
  }

  /** demo lights the keys of the sequence one after another, and then it is the user's turn. */
  function demo() {
    clearTimeout(pending);
    at = 0;
    showing = -1;
    const light = () => {
      showing++;
      wrong = "";
      if (showing >= line.length) showing = -2;
      else pending = setTimeout(light, SHOW_MS);
    };
    pending = setTimeout(light, SHOW_MS);
  }

  function start() {
    app.go("learn");
  }

  $effect(() => keep("basics", { step: stage, round, done: [...done] }));
  // the end of the last step is the way to Learn: once another mode is opened from it, Basics begins at its first step
  // again. A page closed there comes back to it
  $effect(() => () => {
    clearTimeout(pending);
    if (stage >= END) keep("basics", { step: 0, round: 0, done: [...done] });
  });
  if (STEPS[from.step] === "echo") demo();
  // everything was reset: no step is done, and the first one is open
  let begun = app.replaced.basics;
  $effect(() => {
    if (app.replaced.basics === begun) return;
    begun = app.replaced.basics;
    untrack(() => {
      done = new Set();
      go(0);
    });
  });

  board(Layer.screen, () => ({
    // the keys of the step, each with its finger's colour on its side; after the last one the letters Learn begins with,
    // and none of their way is behind yet
    caps: step ? fullCaps(OPEN[step]) : fullCaps(firstLetters, 0),
    next,
    space: step ? { fill: run, label: T.basics.rounds(said, list.length) } : undefined,
    pulse: step === "hands" && round === 0 && at === 0,
  }));

  keys(onKey);
  function onKey(e: KeyboardEvent) {
    if (e.altKey || e.ctrlKey || e.metaKey) return; // a shortcut, never a key of the lesson
    const way = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (way) {
      e.preventDefault();
      if (!e.repeat && picked + way >= 0) go(picked + way);
      return;
    }
    if (e.key.length !== 1) return;
    e.preventDefault(); // space is a key of the lesson, not a page scroll
    if (e.repeat) return; // a key held down types once, as on the typing screen
    // the focus goes back to the lesson: a button that keeps it takes the space, and no key is lit meanwhile
    if (document.activeElement instanceof HTMLElement && document.activeElement !== document.body) document.activeElement.blur();
    if (!step || picked !== stage || showing > -2) return; // the round on the screen is about to go, or a sequence is shown
    // a key while the round goes counts on the next one, if it is its first
    if (ticked) {
      if (round + 1 >= list.length) return;
      onward();
      if (showing > -2 || press(e) !== line[at]) return;
    }
    if (press(e) !== line[at]) {
      wrong = press(e);
      if (step !== "echo") return;
      // the sequence is shown again from its start, after a moment to see the slip
      showing = -1;
      pending = setTimeout(demo, SHOW_MS);
      return;
    }
    wrong = "";
    at++;
    if (at < line.length) return;
    ticked = true;
    if (round + 1 >= list.length) done = new Set([...done, stage]);
    pending = setTimeout(onward, CHEER_MS);
  }
  const press = (e: KeyboardEvent) => letterOf(e).toLowerCase();

  /** onward opens the next round, or after the last one the next step. */
  function onward() {
    if (round + 1 >= list.length) return go(stage + 1);
    round++;
    show();
  }
</script>

{#if step}
  <section class="lesson flex h-full flex-col" aria-label={T.name.line}>
    <div class="flex items-start justify-between gap-6">
      {#key stage}
        <div class="head appear min-w-0">
          <h2 class="title">{T.basics.name[step]}</h2>
          <p class="how">{T.basics.how[step]}</p>
        </div>
      {/key}
      <ol class="flex flex-none" aria-label={T.page.steps}>
        {#each STEPS as id, i (id)}
          <li>
            <button
              type="button"
              class="step"
              class:here={i === stage}
              aria-label="{T.basics.name[id]}{done.has(i) ? `. ${T.basics.passed}` : ''}"
              aria-current={i === stage ? "step" : undefined}
              use:tip={T.basics.name[id]}
              onclick={once(() => go(i))}><i style:scale="{i === stage ? run : done.has(i) ? 1 : 0} 1"></i></button
            >
          </li>
        {/each}
      </ol>
    </div>
    <div class="exercise">
      <span class="side"><Hand lit={fingerOf(next)} /></span>
      <div class="picture" role="img" aria-label={[...line].map((ch) => (ch === " " ? T.name.space : ch)).join(" ")}>
        {#key shown}<Path {step} {line} {at} {ticked} {wrong} {showing} />{/key}
      </div>
      <span class="side"><Hand right lit={fingerOf(next)} /></span>
    </div>
  </section>
{:else}
  <Card
    title={T.basics.doneTitle}
    actions={[
      { keys: ["Enter", "Escape"], chip: "enter", label: T.basics.start, go: start },
      { keys: ["ArrowLeft"], chip: "←", label: T.stats.back, go: () => go(END - 1) },
    ]}>{#if firstLetters.length}{T.basics.doneText(firstLetters.length)}<span class="block short:hidden">{T.basics.doneKeys}</span>{:else}{T.server}{/if}</Card
  >
{/if}

<style>
  .title {
    font-size: 32px;
    font-weight: 600;
    line-height: 38px;
    letter-spacing: -0.02em;
  }
  .how {
    margin-top: 4px;
    color: var(--sub);
    font-size: 17px;
    font-weight: 500;
    line-height: 24px;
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
  li:last-child .step {
    margin-right: -4px;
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
  /* shifted down by --lower, into the gap above the board, to keep the keys away from the instruction above them */
  .exercise {
    --lower: calc(var(--kb-gap) / 4);
    position: relative;
    display: flex;
    min-height: 96px;
    flex: 1;
    margin-top: calc(10px + var(--lower));
    margin-bottom: calc(-1 * var(--lower));
    align-items: center;
    gap: 44px;
  }
  .side {
    flex: none;
  }
  /* beside the column where the window has the room, so the exercise is as wide as the keyboard */
  @media (min-width: 77em) {
    .side {
      position: absolute;
      top: 50%;
      right: calc(100% + 44px);
      translate: 0 -50%;
    }
    .picture + .side {
      right: auto;
      left: calc(100% + 44px);
    }
  }
  /* the keyboard says the same: in a narrow window the exercise has the whole width. No shift down there: the container
     scrolls and would cut it off */
  @media (max-width: 47.94em) {
    .side {
      display: none;
    }
    .exercise {
      --lower: 0px;
    }
  }
  .picture {
    position: relative;
    align-self: stretch;
    flex: 1;
  }
  /* a low window: the name and what to do in one row, and the picture may reach over the gap above the board */
  @media (max-height: 39.99em) and (min-width: 40em) {
    .head {
      display: flex;
      align-items: baseline;
      gap: 14px;
    }
    .title {
      font-size: 26px;
      line-height: 32px;
    }
    .how {
      margin-top: 0;
      font-size: 16px;
    }
    .exercise {
      margin-top: calc(6px + var(--lower));
    }
    :global(.scrolls:has(> .lesson)) {
      overflow: visible;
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
