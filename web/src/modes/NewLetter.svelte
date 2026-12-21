<script lang="ts">
  // A letter opened. It happens on the board: the rest steps back, the letter's key fills with its finger's colour
  // and comes up, and the finger goes to it from home and back (typing/Keyboard.svelte). In the text's place the letter
  // itself, large, with its finger and the reach. It waits for the letter's own key: the first press of it is the
  // lesson, and it starts the next round (space and enter do too).
  import { layer, Rank } from "../core/route.svelte";
  import { fingerColor, homeKey, letterOf } from "../core/keys";
  import { app } from "../core/state.svelte";
  import { T } from "../core/texts.svelte";
  import Board from "../typing/Board.svelte";
  import { learnCaps } from "../typing/caps";
  import Cap from "../ui/Cap.svelte";

  let { letter, done }: { letter: string; done: () => void } = $props();

  // a key this soon after the card came was meant for the round before (the space after its last word), not
  // for a card no one has read yet: it starts nothing
  const SEEN_MS = 500;
  const came = performance.now();
  const rows = $derived(app.layout?.rows ?? []);
  const key = $derived(rows.flat().find((k) => k.char === letter));
  const row = $derived(rows.findIndex((r) => r.some((k) => k.char === letter)));
  const home = $derived(homeKey(rows, letter));
  const finger = $derived(key ? (T.fingers[key.finger] ?? "") : "");
  // a key of the home row beside its finger's own (g, h) is a reach too, but neither up nor down: its key says it all
  const where = $derived(
    row === 1
      ? home === letter
        ? T.letter.home(letter, letter === "f" || letter === "j")
        : ""
      : T.letter.reach(row === 0 ? "up" : "down", home),
  );

  // the board without its marks: the letter that opens is the one thing on it
  const caps = Object.fromEntries(Object.entries(learnCaps()).map(([k, c]) => [k, { ...c, work: false, ahead: false, show: false, closed: c.ahead, pick: undefined }]));

  layer(Rank.card, (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey || (e.key.length !== 1 && e.key !== "Enter")) return;
    e.preventDefault();
    if (e.repeat || e.timeStamp - came < SEEN_MS) return;
    if (letterOf(e).toLowerCase() === letter || e.key === " " || e.key === "Enter") done();
  });
</script>

<div class="flex w-full min-h-0 flex-1 flex-col" role="status" aria-label="{T.letter.newTitle}: {letter}. {finger}. {where}">
  <div class="flex h-(--text-room) flex-none items-center gap-12 pt-(--head-room) phone:h-auto phone:pt-0 max-md:gap-6">
    <b class="glyph finger-text rise" style:--finger={fingerColor(letter)} aria-hidden="true">{letter}</b>
    <div class="enter flex flex-col items-start [animation-delay:120ms]">
      <p class="text-[34px] leading-tight font-semibold tracking-[-0.015em] short:text-[26px]">{T.letter.newTitle}, <span class="finger-text" style:--finger={fingerColor(letter)}>{finger}</span></p>
      {#if where}<p class="mt-1.5 text-[17px] leading-snug font-medium text-sub">{where}</p>{/if}
      <!-- the call: the key itself, lit, and what a press of it does; a click for a mouse -->
      <button type="button" class="call mt-6 flex items-center gap-3.5 text-[19px] font-semibold short:mt-2.5 short:text-[17px]" onclick={done}>
        <span class="h-[46px] w-[46px] short:h-9 short:w-9" aria-hidden="true"><Cap label={letter} state={{ fill: 1 }} color={key ? app.layout?.fingers[key.finger]?.color : undefined} small now /></span>
        {T.letter.press(letter)}
      </button>
    </div>
  </div>
  <Board {caps} born={letter} help={false} />
</div>

<style>
  /* the letter as tall as the text's lines: its cap's height, not its box */
  .glyph {
    font-size: 216px;
    font-weight: 600;
    line-height: 0.72;
    letter-spacing: -0.04em;
    margin-left: -0.05em;
    text-transform: uppercase;
  }
  .call :global(.legend) {
    top: calc(50% - 9px);
    bottom: auto;
    font: 600 18px/1 var(--font-ui);
    text-transform: uppercase;
  }
  @media (max-height: 43.74em) {
    .glyph {
      font-size: 150px;
    }
  }
  @media (max-width: 767px) {
    .glyph {
      font-size: 120px;
    }
  }
</style>
