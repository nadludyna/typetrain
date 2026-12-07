<script lang="ts">
  // A new letter opened: in the text's place the letter, big in its finger's colour on a station of the rail, one
  // line saying which finger and where it goes for it, and the keyboard with its key lit. A thin line runs out in a
  // few seconds before the next round; any key starts at once, Esc holds it.
  import { layer, Rank } from "../core/route.svelte";
  import { fingerColor, homeKey } from "../core/keys";
  import { app } from "../core/state.svelte";
  import { T } from "../core/texts.svelte";
  import Board from "../typing/Board.svelte";

  let { letter, done }: { letter: string; done: () => void } = $props();

  const SHOWN_MS = 4000;
  const rows = $derived(app.layout?.rows ?? []);
  const key = $derived(rows.flat().find((k) => k.char === letter));
  const row = $derived(rows.findIndex((r) => r.some((k) => k.char === letter)));
  const home = $derived(homeKey(rows, letter));
  const color = $derived(fingerColor(letter));
  const open = $derived(new Set(app.learn?.letters.filter((l) => l.open).map((l) => l.char) ?? []));
  const finger = $derived(key ? (T.fingers[key.finger] ?? "").replace(/^./, (c) => c.toUpperCase()) : "");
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
      // Esc holds the card here; it must not also open the settings
      e.preventDefault();
      held = true;
    } else if (e.key.length === 1 || e.key === "Enter") {
      e.preventDefault();
      done();
    }
  });
</script>

<!-- in the places of the typing screen: the letter where the text stands, the keyboard where it stands -->
<div class="enter flex w-full flex-1 flex-col gap-7" role="status" aria-label="{T.letter.newTitle}: {letter}">
  <div class="flex flex-1 flex-col items-center justify-center gap-3 text-center">
    <span class="font-mono text-sm font-medium text-sub lowercase"
      ><span class="text-accent-text">{T.letter.newTitle}</span> · {T.letter.openOf(open.size, app.learn?.letters.length ?? 26)}</span
    >
    <!-- the letter on its station: the dot it has on the rail, grown -->
    <span class="pop flex flex-col items-center gap-2">
      <b class="finger-text font-mono text-[64px] leading-none font-semibold [--finger-deep:60%]" style:--finger={color}>{letter}</b>
      <i class="size-3.5 rounded-full" style:background={color} style:box-shadow="0 0 0 4px var(--paper), 0 0 0 5px var(--color-accent)" aria-hidden="true"></i>
    </span>
    <p class="mt-1 max-w-[560px] text-[17px] font-medium text-balance text-sub">
      <b class="finger-text font-semibold [--finger-deep:60%]" style:--finger={color}>{finger}.</b>
      {where}
    </p>
    <span class="flex items-center gap-5 font-mono text-[13px] font-medium text-sub max-md:flex-wrap max-md:justify-center">
      <!-- the time left before the round: a line that runs out, scaled on the compositor -->
      <span class="flex items-center gap-3">
        <span class="h-0.5 w-24 overflow-hidden rounded-full bg-ghost">
          {#if !held}<span class="block h-full origin-left rounded-full bg-accent" style:animation="tt-run {SHOWN_MS}ms linear forwards"></span>{/if}
        </span>
        <span class="font-ui text-sm">{held ? T.letter.held : T.letter.soon}</span>
      </span>
      <span class="flex items-center gap-1.5"><kbd class="kbd">{T.letter.anyKey}</kbd>{T.letter.start}</span>
      {#if !held}<span class="flex items-center gap-1.5"><kbd class="kbd">esc</kbd>{T.letter.hold}</span>{/if}
    </span>
  </div>

  <Board next={letter} {open} />
</div>

<style>
  @keyframes -global-tt-run {
    from {
      scale: 1 1;
    }
    to {
      scale: 0 1;
    }
  }
</style>
