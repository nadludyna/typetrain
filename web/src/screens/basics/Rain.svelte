<script lang="ts">
  // Rain: letters fall from the top of the exercise onto their own keys on the board, faster and faster, and the player
  // presses each one before it lands. Three that land end the game. Movement is the game itself, so the letters fall with
  // reduced motion too; nothing else moves then.
  import { fade } from "svelte/transition";
  import { fall, falling, newRain, press } from "../../core/games";
  import { fingerOf } from "../../core/keys";
  import { ms as lasts } from "../../core/motion";
  import { app } from "../../core/state.svelte";
  import { T } from "../../core/texts.svelte";
  import { board, Layer } from "../../typing/boardState.svelte";
  import { Clock } from "./clock.svelte";
  import Key from "./Key.svelte";
  import type { Play } from "./Play.svelte";
  import Scene from "./Scene.svelte";
  import Score from "./Score.svelte";

  let { best, scored, end, caps, leave }: Play = $props();

  const OVER_MS = 1100; // the last letter lies on its key before the game ends

  let rain = $state.raw(newRain());
  let wrong = $state.raw({ id: -1, ch: "" }); // the wrong key pressed last, written on the letter that was the lowest then
  let since = 0; // ms since the last life went

  const clock = new Clock(
    (ms) => {
      if (!places.size) return; // the server has not sent the keyboard yet
      if (rain.lives) rain = fall(rain, ms);
      else if ((since += ms) >= OVER_MS) end(rain.caught);
    },
    (ch) => {
      if (!rain.lives) return;
      const done = press(rain, ch);
      rain = done.rain;
      wrong = { id: done.wrong ?? -1, ch };
      scored(rain.caught);
    },
  );
  const lowest = $derived(rain.lives ? falling(rain)[0] : undefined);

  // the keys stand in another part of the page, scaled to the window, so their places are measured, once for each size of
  // what decides where they and the field are
  let field = $state<HTMLElement>();
  let size = $state.raw({}); // a new object for each of these sizes
  $effect(() => {
    if (!field || !app.layout) return;
    const seen = new ResizeObserver(() => (size = {}));
    // the text over the field, which moves the field down by a line where a longer score leaves it less room; and the
    // board's case: the board is scaled a frame after the window has changed (ui/fit.ts)
    for (const el of [field, field.closest(".lesson")?.querySelector(".top"), document.querySelector("[data-board] .shell")])
      if (el) seen.observe(el);
    return () => seen.disconnect();
  });
  const [SHARE, LEAST_W, LEAST_H] = [0.84, 34, 28]; // a letter is a little smaller than its key, but never too small to read
  const places = $derived.by(() => {
    void size;
    const from = field?.getBoundingClientRect();
    const zoom = field?.currentCSSZoom || 1;
    const out = new Map<string, { x: number; y: number; w: number; h: number }>();
    if (from)
      for (const key of document.querySelectorAll<HTMLElement>("[data-board] [data-key]")) {
        const { left, top, width, height } = key.getBoundingClientRect();
        const [w, h] = [Math.max((width / zoom) * SHARE, LEAST_W), Math.max((height / zoom) * SHARE, LEAST_H)];
        const [x, y] = [(left + width / 2 - from.left) / zoom, (top + height / 2 - from.top) / zoom]; // its middle
        out.set(key.dataset.key ?? "", { x: x - w / 2, y: y - h / 2, w, h });
      }
    return out;
  });

  board(Layer.screen, () => ({ caps, back: leave }));
</script>

<Scene title={T.games.name.rain} how={T.games.how.rain} paused={clock.away} lit={fingerOf(lowest?.ch ?? "")} free>
  {#snippet corner()}<Score score={rain.caught} {best} lives={rain.lives} />{/snippet}
  <div bind:this={field} class="field" role="img" aria-label={falling(rain).map((d) => d.ch).join(" ")}>
    {#each rain.drops as d (d.id)}
      {@const key = places.get(d.ch)}
      {#if key}
        <span class="drop" class:lain={d.lain !== undefined} in:fade={{ duration: lasts(200) }} out:fade={{ duration: lasts(140) }} style:width="{key.w}px" style:height="{key.h}px" style:translate="{key.x}px {key.y * d.y}px" style:--letter="{Math.min(20, key.h * 0.46)}px"
          ><Key ch={d.ch} lit wrong={d.id === wrong.id ? wrong.ch : ""} /></span
        >
      {/if}
    {/each}
  </div>
</Scene>

<style>
  .field {
    position: absolute;
    inset: 0;
    pointer-events: none;
  }
  /* over the board, which comes later in the page */
  .drop {
    position: absolute;
    z-index: 5;
    top: 0;
    left: 0;
  }
  .lain :global(.key) {
    background: var(--bad);
    box-shadow: 0 5px 0 color-mix(in srgb, var(--bad) 60%, #141417);
    color: var(--paper);
  }
</style>
