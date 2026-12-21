<script lang="ts">
  // A letter has just unlocked. The board plays the reach to it from the home row (typing/Keyboard.svelte); here are
  // the letter, its finger and the direction. The card waits for that letter, Space or Enter, which starts the round.
  import { layer, Rank } from "../core/route.svelte";
  import { fingerColor, homeKey, letterOf } from "../core/keys";
  import { app } from "../core/state.svelte";
  import { T } from "../core/texts.svelte";
  import { board, Layer } from "../typing/board.svelte";
  import { learnCaps } from "../typing/caps";
  import Cap from "../ui/Cap.svelte";

  let { letter, done }: { letter: string; done: () => void } = $props();

  // a key pressed this soon still belongs to the round before (the space after its last word)
  const SEEN_MS = 500;
  const came = performance.now();
  const rows = $derived(app.layout?.rows ?? []);
  const key = $derived(rows.flat().find((k) => k.char === letter));
  const row = $derived(rows.findIndex((r) => r.some((k) => k.char === letter)));
  const home = $derived(homeKey(rows, letter));
  const finger = $derived(key ? (T.fingers[key.finger] ?? "") : "");
  // g and h are a reach to the side: the board shows it, there is no sentence for it
  const where = $derived(
    row === 1
      ? home === letter
        ? T.letter.home(letter, letter === "f" || letter === "j")
        : ""
      : T.letter.reach(row === 0 ? "up" : "down", home),
  );

  // no other marks on the board: the new letter is the only thing to look at
  const caps = Object.fromEntries(Object.entries(learnCaps()).map(([k, c]) => [k, { ...c, work: false, ahead: false, show: false, closed: c.ahead, pick: undefined }]));

  board(Layer.card, () => ({ caps, born: letter, help: false }));

  layer(Rank.card, (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey || (e.key.length !== 1 && e.key !== "Enter")) return;
    e.preventDefault();
    if (e.repeat || e.timeStamp - came < SEEN_MS) return;
    if (letterOf(e).toLowerCase() === letter || e.key === " " || e.key === "Enter") done();
  });
</script>

<div role="status" aria-label="{T.letter.newTitle}: {letter}. {finger}. {where}">
  <div class="flex items-start gap-8 pt-(--head-room) max-md:gap-6 phone:pt-0">
    <b class="glyph finger-text" style:--finger={fingerColor(letter)} aria-hidden="true">{letter}</b>
    <div class="flex flex-col items-start">
      <p class="text-[26px] leading-tight font-semibold tracking-[-0.015em] short:text-[22px]">{T.letter.newTitle}, <span class="finger-text" style:--finger={fingerColor(letter)}>{finger}</span></p>
      {#if where}<p class="mt-1.5 text-[17px] leading-snug font-medium text-sub">{where}</p>{/if}
      <button type="button" class="ctl call -ml-2 mt-3 flex items-center gap-3 rounded-lg px-2 py-1 text-[17px] font-semibold short:mt-1.5" onclick={done}>
        <span class="size-9" aria-hidden="true"><Cap label={letter} state={{ fill: 1 }} color={key ? app.layout?.fingers[key.finger]?.color : undefined} small now /></span>
        {T.letter.press(letter)}
      </button>
    </div>
  </div>
</div>

<style>
  .glyph {
    font-size: 100px; /* its capital is 72px tall */
    font-weight: 600;
    line-height: 0.72;
    margin: 4px 0 0 -0.05em;
    text-transform: uppercase;
  }
  .call :global(.legend) {
    text-transform: uppercase;
  }
  @media (max-height: 43.74em) {
    .glyph {
      font-size: 84px;
    }
  }
</style>
