<script lang="ts">
  // A letter opened. It happens on the board: the rest steps back, the letter's key fills with its finger's colour
  // and comes up, and the finger goes to it from home and back (typing/Keyboard.svelte). In the text's place only the
  // words for it: the letter, its finger and the reach. It waits for a key: the next round starts when the typist is
  // ready, not on a timer.
  import { layer, Rank } from "../core/route.svelte";
  import { fingerColor, homeKey } from "../core/keys";
  import { app } from "../core/state.svelte";
  import { T } from "../core/texts.svelte";
  import Board from "../typing/Board.svelte";
  import { learnCaps } from "../typing/caps";
  import Card from "./Card.svelte";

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
    if (e.key.length === 1 || e.key === "Enter") {
      e.preventDefault();
      if (e.repeat || e.timeStamp - came < SEEN_MS) return;
      done();
    }
  });
</script>

<div class="flex w-full min-h-0 flex-1 flex-col" role="status" aria-label="{T.letter.newTitle}: {letter}. {finger}. {where}">
  <Card title={T.result.letter(letter)}>
    <p class="text-xl leading-snug font-medium text-sub">
      <span class="finger-text font-semibold" style:--finger={fingerColor(letter)}>{finger}</span>{#if where}<br />{where}{/if}
    </p>
    {#snippet keys()}<span class="flex items-center gap-2"><kbd class="kbd">{T.letter.anyKey}</kbd>{T.letter.start}</span>{/snippet}
  </Card>
  <Board {caps} born={letter} help={false} />
</div>
