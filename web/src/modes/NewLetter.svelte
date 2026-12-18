<script lang="ts">
  // A new letter opened: in the text's place the letter, big in its finger's colour on a station of the rail, and
  // its finger named in a word; the keyboard shows the rest, its key lit and, for a reach, the key the finger rests
  // on ringed. The sentences of it go to a screen reader. A thin line runs out in a few seconds before the next
  // round; any key starts at once, Esc holds it (the line stops, empty).
  import type { Snippet } from "svelte";
  import { layer, Rank } from "../core/route.svelte";
  import { fingerColor, homeKey } from "../core/keys";
  import { app } from "../core/state.svelte";
  import { T } from "../core/texts.svelte";
  import Board from "../typing/Board.svelte";

  let { letter, done, rail }: { letter: string; done: () => void; rail?: Snippet } = $props();

  const SHOWN_MS = 4000;
  // a key this soon after the card came was meant for the round before (the space after its last word), not
  // for a card no one has read yet: it starts nothing
  const SEEN_MS = 500;
  const came = performance.now();
  const rows = $derived(app.layout?.rows ?? []);
  const key = $derived(rows.flat().find((k) => k.char === letter));
  const row = $derived(rows.findIndex((r) => r.some((k) => k.char === letter)));
  const home = $derived(homeKey(rows, letter));
  const color = $derived(fingerColor(letter));
  const open = $derived(new Set(app.learn?.letters.filter((l) => l.open).map((l) => l.char) ?? []));
  const finger = $derived(key ? (T.fingers[key.finger] ?? "") : "");
  const where = $derived(
    row === 1
      ? T.letter.home(letter, letter === "f" || letter === "j")
      : T.letter.reach(row === 0 ? "up" : "down", home),
  );
  let held = $state(false);

  $effect(() => {
    if (held) return;
    const t = setTimeout(done, SHOWN_MS);
    return () => clearTimeout(t);
  });
  layer(Rank.card, (e) => {
    if (e.key === "Escape") {
      // Esc holds the card here
      e.preventDefault();
      held = true;
    } else if (e.key.length === 1 || e.key === "Enter") {
      e.preventDefault();
      if (e.repeat || e.timeStamp - came < SEEN_MS) return;
      done();
    }
  });
</script>

<!-- in the places of the typing screen: the letter where the text stands, the keyboard where it stands -->
<div class="flex w-full flex-1 flex-col gap-7" role="status" aria-label="{T.letter.newTitle}: {letter}. {finger}. {where}">
  <!-- the card and the mode's rail under it, one group in the middle of the room over the keyboard, as a round's text
       and its rail stand -->
  <div class="flex flex-1 flex-col justify-center gap-14 max-md:gap-8">
  <!-- Animate only the card: the rail and keyboard must not move when it appears -->
  <div class="enter flex flex-col items-center justify-center gap-3 text-center">
    <!-- the letter on its station: the dot it has on the rail, grown -->
    <span class="pop flex flex-col items-center gap-2">
      <b class="finger-text font-mono text-[64px] leading-none font-semibold" style:--finger={color}>{letter}</b>
      <i class="halo size-3.5 rounded-full" style:background={color} aria-hidden="true"></i>
    </span>
    <span class="finger-text font-mono text-sm font-medium lowercase" style:--finger={color} aria-hidden="true">{finger}</span>
    <span class="mt-3 flex items-center gap-5 font-mono text-[13px] font-medium text-sub max-md:flex-wrap max-md:justify-center">
      <!-- Countdown to the round: a line that runs out, scaled on the compositor. Removed once Esc holds the card -->
      {#if !held}<span class="h-0.5 w-24 overflow-hidden rounded-full bg-ghost">
          <span class="run block h-full origin-left rounded-full" style:animation="tt-run {SHOWN_MS}ms linear forwards"></span>
        </span>{/if}
      <span class="flex items-center gap-1.5"><kbd class="kbd">{T.letter.anyKey}</kbd>{T.letter.start}</span>
      {#if !held}<span class="flex items-center gap-1.5"><kbd class="kbd">esc</kbd>{T.letter.hold}</span>{/if}
    </span>
  </div>
  {@render rail?.()}
  </div>

  <Board next={letter} {open} from={row === 1 ? "" : home} />
</div>

<style>
  /* Same accent marks as the rail (ui/Rail.svelte): --accent-edge on the light theme */
  .halo {
    box-shadow:
      0 0 0 4px var(--paper),
      0 0 0 5px var(--color-accent);
  }
  .run {
    background: var(--color-accent);
  }
  :global([data-theme="light"]) .halo {
    box-shadow:
      0 0 0 4px var(--paper),
      0 0 0 5px var(--accent-edge);
  }
  :global([data-theme="light"]) .run {
    background: var(--accent-edge);
  }
  @keyframes -global-tt-run {
    from {
      scale: 1 1;
    }
    to {
      scale: 0 1;
    }
  }
</style>
