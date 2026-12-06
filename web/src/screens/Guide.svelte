<script lang="ts">
  // The guide: a light moves over the page from part to part, the rest
  // dimmed, with a short card beside it. Enter or → goes on, ← back, Esc ends
  // it; while it is open no key reaches the page. A part not on the screen
  // (the keyboard hidden, a narrow window) is left out.
  import { onMount } from "svelte";
  import { browserKey, layer, Rank } from "../core/route.svelte";
  import { app } from "../core/state.svelte";
  import { T } from "../core/texts.svelte";

  const PAD = 8; // the light reaches this far round its part
  const EDGE = 4; // and stays this far inside the window, so its ring is whole
  const CARD_W = 360;
  const PARTS = [
    { key: "modes", at: "nav[aria-label='Modes']" },
    { key: "top", at: "[data-guide='top']" },
    { key: "keyboard", at: "section[aria-label='Keyboard']" },
    { key: "day", at: "[data-guide='day']" },
    { key: "keys", at: "[data-guide='keys']" },
  ] as const;

  type Box = { left: number; top: number; width: number; height: number };
  let parts = $state<{ key: (typeof PARTS)[number]["key"]; box: Box }[]>([]);
  let at = $state(0);
  let cardH = $state(160);

  function measure() {
    parts = PARTS.flatMap((p) => {
      // the first one shown: a part can stand in two places, one for a phone and one for a wide window
      const r = [...document.querySelectorAll(p.at)].map((e) => e.getBoundingClientRect()).find((b) => b.width && b.height);
      if (!r) return [];
      const left = Math.max(EDGE, r.left - PAD);
      const top = Math.max(EDGE, r.top - PAD);
      const width = Math.min(innerWidth - EDGE, r.right + PAD) - left;
      const height = Math.min(innerHeight - EDGE, r.bottom + PAD) - top;
      return [{ key: p.key, box: { left, top, width, height } }];
    });
    // a narrower window may hide parts: stay on one that is there, or end when none is
    if (!parts.length) close();
    else at = Math.min(at, parts.length - 1);
  }

  onMount(() => {
    measure();
    // a part's words are wider in the page's own font: measured again once it is in
    document.fonts.ready.then(measure, () => {});
  });

  const part = $derived(parts[at]);
  const step = $derived(part && T.guide[part.key]);
  // the card under its part, or over it where there is no room under; never off the window
  const cardAt = $derived.by(() => {
    if (!part) return { left: 0, top: 0 };
    const b = part.box;
    const below = b.top + b.height + 12;
    const top = below + cardH < innerHeight - 8 ? below : Math.max(8, b.top - 12 - cardH);
    const left = Math.min(Math.max(8, b.left), innerWidth - CARD_W - 8);
    return { left, top };
  });

  const close = () => app.see("guide");

  function go(by: number) {
    const n = at + by;
    if (n >= parts.length) close();
    else if (n >= 0) at = n;
  }
  layer(Rank.first, (e) => {
    if (browserKey(e)) return;
    e.preventDefault();
    if (e.key === "Escape") close();
    else if (e.key === "Enter" || e.key === "ArrowRight" || e.key === " ") go(1);
    else if (e.key === "ArrowLeft") go(-1);
  });
</script>

<svelte:window onresize={measure} />

{#if part && step}
  <!-- the page under it takes no clicks while the guide is open -->
  <div class="fixed inset-0 z-40" role="presentation"></div>
  <div
    aria-hidden="true"
    data-guide="light"
    class="pointer-events-none fixed z-40 rounded-2xl shadow-[0_0_0_9999px_rgb(0_0_0/.62)] ring-2 ring-accent/70 transition-all duration-160 ease-out"
    style:left="{part.box.left}px"
    style:top="{part.box.top}px"
    style:width="{part.box.width}px"
    style:height="{part.box.height}px"
  ></div>
  <div
    bind:clientHeight={cardH}
    role="dialog"
    aria-label={step.title}
    class="card fixed z-50 flex flex-col gap-3 p-5 transition-all duration-160 ease-out"
    style:width="{CARD_W}px"
    style:left="{cardAt.left}px"
    style:top="{cardAt.top}px"
  >
    <!-- it reads as a guide, and where in it you are: its name and step, a bar a step -->
    <div class="flex flex-col gap-2">
      <span class="caption text-accent-text">{T.guide.step(at + 1, parts.length)}</span>
      <h2 class="text-lg font-bold">{step.title}</h2>
      <span class="flex gap-1" aria-hidden="true">
        {#each parts as _, i (i)}<span class="h-1 flex-1 rounded-full transition-colors duration-140 {i <= at ? 'bg-accent' : 'bg-track'}"></span>{/each}
      </span>
    </div>
    <p class="text-[15px] leading-snug text-pretty text-sub">{step.text}</p>
    <div class="flex items-center justify-between text-[13px] text-dim">
      <button type="button" class="ghost" onclick={close}
        ><kbd class="kbd">esc</kbd>{T.guide.skip}</button
      >
      <span class="flex items-center gap-1">
        {#if at > 0}
          <button type="button" class="ghost" onclick={() => go(-1)}
            ><kbd class="kbd">←</kbd>{T.guide.back}</button
          >
        {/if}
        <!-- the way on is the one filled button -->
        <button type="button" class="rounded-lg bg-accent px-3 py-1.5 font-semibold text-on-accent" onclick={() => go(1)}
          >{at + 1 < parts.length ? T.guide.next : T.guide.done} →</button
        >
      </span>
    </div>
  </div>
{/if}
