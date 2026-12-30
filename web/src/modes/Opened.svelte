<script lang="ts">
  // A round opened a letter: a hero keycap in its finger's colour, the reach from its home key, flanking hands and a
  // tactile start button. Pressing the letter, Enter or Escape begins the next round. Space does not: it is the key most
  // often pressed out of habit after a last word.
  import { fingerColor, fingerOf, homeKey, letterOf } from "../core/keys";
  import { layer, Rank } from "../core/route.svelte";
  import { app } from "../core/state.svelte";
  import { T } from "../core/texts.svelte";
  import { board, Layer } from "../typing/boardState.svelte";
  import { learnCaps, quiet } from "../typing/caps";
  import Hand from "../ui/Hand.svelte";

  let { letter, done }: { letter: string; done: () => void } = $props();

  const QUIET_MS = 500;
  let actsFrom = performance.now() + QUIET_MS;
  let startBtn = $state<HTMLButtonElement>();

  const finger = $derived(fingerOf(letter));
  const color = $derived(app.layout?.fingers[finger]?.color);
  const home = $derived(app.layout ? homeKey(app.layout.rows, letter) : "");
  const unlocked = $derived(app.learn?.unlocked ?? 0);
  const total = $derived(app.learn?.letters.length ?? 0);
  const showHands = $derived(app.hands && app.keyboard.learn);

  const caps = $derived({ ...quiet(learnCaps()), [letter]: { arrived: true } });
  const event = {};
  board(Layer.card, () => ({
    caps,
    next: letter,
    event,
    shown: app.keyboard.learn,
    toggle: () => app.toggleKeyboard("learn"),
    hands: { shown: app.hands, toggle: () => app.toggleHands() },
  }));

  function onKey(e: KeyboardEvent) {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === "Tab") {
      e.preventDefault();
      startBtn?.focus();
      return;
    }
    const char = e.key.length === 1;
    const key = char ? letterOf(e).toLowerCase() : e.key;
    const match = key === letter || key === "Enter" || key === "Escape";
    if (!match && !char) return;
    e.preventDefault();
    if (!match) {
      actsFrom = Math.max(actsFrom, e.timeStamp + QUIET_MS);
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    } else if (!e.repeat && e.timeStamp >= actsFrom) done();
  }
  layer(Rank.card, onKey);
</script>

<div class="unlock hue" style:--c={color} role="status">
  {#if showHands}<span class="side learn-hands"><Hand lit={finger} /></span>{/if}
  <div class="box tray">
    <div class="hero" aria-hidden="true">
      <b>{letter.toUpperCase()}</b>
      {#if unlocked && total}<span>{unlocked} / {total}</span>{/if}
    </div>
    <div class="mid">
      <h2 class="headline">{T.letter.newTitle} <span class="finger-text uppercase" style:--finger={fingerColor(letter)}>{letter}</span></h2>
      <p class="note">{T.letter.by(finger)}</p>
      {#if home && home !== letter}
        <div class="reach" aria-hidden="true">
          <span class="rk">{home.toUpperCase()}</span>
          <span class="rarrow">→</span>
          <span class="rk lit">{letter.toUpperCase()}</span>
        </div>
      {/if}
    </div>
    <div class="go">
      <button bind:this={startBtn} type="button" class="btn hue chosen" style:--c={color} onclick={done}>
        <kbd class="kbd">{letter.toUpperCase()}</kbd>{T.letter.start}
      </button>
    </div>
  </div>
  {#if showHands}<span class="side right learn-hands"><Hand right lit={finger} /></span>{/if}
</div>

<style>
  .unlock {
    position: relative;
    display: flex;
    height: 100%;
    align-items: center;
  }
  .box {
    position: relative;
    display: grid;
    width: 100%;
    min-height: 164px;
    grid-template-columns: auto 1fr auto;
    align-items: center;
    gap: 24px;
    padding: 20px 26px 20px 28px;
    border-radius: 20px;
    background: var(--tray);
    box-shadow: var(--board-shadow);
    overflow: hidden;
  }
  .box::before {
    content: "";
    position: absolute;
    inset: 0 auto 0 0;
    width: 4px;
    background: var(--lit-face);
  }
  .hero {
    display: flex;
    width: 88px;
    height: 84px;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 4px;
    border-radius: 15px;
    background: var(--lit-face);
    box-shadow: 0 5px 0 var(--lit-side);
    color: var(--on-key);
  }
  .hero b {
    font: 700 36px/1 var(--font-mono);
  }
  .hero span {
    font: 600 11px/1 var(--font-mono);
    opacity: 0.72;
  }
  .mid {
    display: flex;
    min-width: 0;
    flex-direction: column;
    gap: 4px;
  }
  .mid .headline {
    line-height: 40px;
  }
  .reach {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    margin-top: 6px;
  }
  .rk {
    display: inline-grid;
    width: 30px;
    height: 28px;
    place-items: center;
    border-radius: 7px;
    background: var(--key);
    box-shadow: inset 0 1px 0 var(--key-edge), 0 3px 0 var(--key-side);
    color: var(--sub);
    font: 600 13px/1 var(--font-mono);
  }
  .rk.lit {
    background: var(--lit-face);
    box-shadow: 0 3px 0 var(--lit-side);
    color: var(--on-key);
  }
  .rarrow {
    color: var(--faint);
    font: 500 14px/1 var(--font-mono);
  }
  .go {
    display: flex;
    flex: none;
    align-items: center;
  }
  .btn {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 8px 16px 8px 10px;
    border-radius: 10px;
    font-size: 16px;
    font-weight: 600;
    line-height: 24px;
    white-space: nowrap;
  }
  .side {
    position: absolute;
    top: 50%;
    right: calc(100% + 44px);
    translate: 0 -50%;
    pointer-events: none;
  }
  .side.right {
    right: auto;
    left: calc(100% + 44px);
  }
  @media (max-width: 73.99em) {
    .side {
      display: none;
    }
  }
  @media (min-width: 74em) {
    :global(.scrolls:has(.learn-hands)) {
      overflow: visible;
    }
  }
  @media (max-width: 47.94em) {
    .box {
      grid-template-columns: auto 1fr;
      gap: 14px 18px;
      padding: 16px 18px 16px 22px;
      min-height: 0;
    }
    .hero {
      width: 66px;
      height: 64px;
      border-radius: 12px;
    }
    .hero b {
      font-size: 28px;
    }
    .go {
      grid-column: 1 / -1;
    }
  }
  @media (max-height: 34.99em) {
    .box {
      min-height: 0;
      padding: 12px 18px 12px 22px;
      gap: 16px;
    }
    .hero {
      width: 60px;
      height: 58px;
      border-radius: 11px;
    }
    .hero b {
      font-size: 24px;
    }
    .hero span,
    .reach {
      display: none;
    }
    .mid .headline {
      line-height: 32px;
    }
  }
  @media (max-height: 26.24em) {
    .hero {
      display: none;
    }
    .box {
      grid-template-columns: 1fr auto;
      gap: 12px;
      padding: 8px 16px 8px 20px;
    }
    .go {
      grid-column: auto;
    }
    .mid {
      gap: 2px;
    }
    .mid .headline {
      line-height: 28px;
    }
  }
  @media (forced-colors: active) {
    .box {
      outline: 1px solid GrayText;
    }
    .hero {
      forced-color-adjust: none;
      background: Highlight;
      box-shadow: none;
      color: HighlightText;
    }
  }
</style>
