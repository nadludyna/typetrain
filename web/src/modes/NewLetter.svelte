<script lang="ts">
  // A new letter opened: in the text's place the letter, big in its finger's colour on a station of the rail, and
  // its finger named in a word; the keyboard shows the rest, its key lit and, for a reach, the key the finger rests
  // on ringed. The sentences of it go to a screen reader. A thin line runs out in a few seconds before the next
  // round; any key starts at once, Esc holds it (the line stops, empty).
  import { onMount, type Snippet } from "svelte";
  import { EASE, reduced } from "../core/motion";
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

  // The letter grows out of its station on the rail: the card's letter and dot start at the station's dot, as small
  // as the station's letter, and grow into place (FLIP: measured at both ends, played as a transform)
  const GROW_MS = 460;
  let grown: HTMLElement | undefined = $state();
  let dot: HTMLElement | undefined = $state();
  onMount(() => {
    const card = grown?.closest("[role=status]");
    const station = [...(card?.querySelectorAll<HTMLElement>(".rail .st") ?? [])].find(
      (st) => st.querySelector(":scope > span")?.textContent === letter,
    );
    const from = station?.querySelector("i")?.getBoundingClientRect();
    const label = station?.querySelector(":scope > span");
    const to = dot?.getBoundingClientRect();
    const big = grown?.querySelector("b");
    if (reduced() || !grown || !from || !to || !label || !big) return;
    const box = grown.getBoundingClientRect();
    // measured on the screen, moved in the frame's own px: the frame is zoomed to the window (ui/fit.ts)
    const zoom = Number(getComputedStyle(grown.closest("[data-frame]") ?? grown).zoom) || 1;
    // the dot's middle is the point that travels, so the motion is scaled around it
    const [ox, oy] = [(to.left + to.width / 2 - box.left) / zoom, (to.top + to.height / 2 - box.top) / zoom];
    const dx = (from.left + from.width / 2 - (to.left + to.width / 2)) / zoom;
    const dy = (from.top + from.height / 2 - (to.top + to.height / 2)) / zoom;
    const s = parseFloat(getComputedStyle(label).fontSize) / parseFloat(getComputedStyle(big).fontSize);
    grown.style.transformOrigin = `${ox}px ${oy}px`;
    grown.animate(
      [
        { translate: `${dx}px ${dy}px`, scale: s },
        { translate: "0 0", scale: 1 },
      ],
      { duration: GROW_MS, easing: EASE },
    );
  });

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
  <!-- The letter grows from the rail; the card's words fade in once it has passed them. The rail and keyboard do not move -->
  <div class="flex flex-col items-center justify-center gap-3 text-center">
    <!-- the letter on its station: the dot it has on the rail, grown -->
    <span bind:this={grown} class="flex flex-col items-center gap-2">
      <b class="finger-text font-mono text-[64px] leading-none font-semibold" style:--finger={color}>{letter}</b>
      <i bind:this={dot} class="halo size-3.5 rounded-full" style:background={color} aria-hidden="true"></i>
    </span>
    <span class="appear finger-text font-mono [animation-delay:280ms] text-sm font-medium lowercase" style:--finger={color} aria-hidden="true">{finger}</span>
    <span class="appear mt-3 flex items-center gap-5 [animation-delay:280ms] font-mono text-[13px] font-medium text-sub max-md:flex-wrap max-md:justify-center">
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
