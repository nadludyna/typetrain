<script lang="ts">
  // Rain: letters fall from the top of the exercise onto their own keys on the board, faster and faster, and the player
  // presses each one before it lands. The lowest letter, its key and its finger are lit. The board has only the letters
  // of the stage open, and the space bar says which stage it is. Three letters that land end the game. Movement is the
  // game itself, so the letters fall with reduced motion too; nothing else moves then.
  import { fade } from "svelte/transition";
  import { fall, falling, newRain, press, rainStage } from "../../core/games";
  import { fingerOf } from "../../core/keys";
  import { ms as lasts, reduced } from "../../core/motion";
  import { app } from "../../core/state.svelte";
  import { T } from "../../core/texts.svelte";
  import { board, Layer } from "../../typing/boardState.svelte";
  import { fullCaps } from "../../typing/caps";
  import { Brief, Clock } from "./clock.svelte";
  import Key from "./Key.svelte";
  import type { Play } from "./Play.svelte";
  import Scene from "./Scene.svelte";
  import Score from "./Score.svelte";

  let { best, scored, end, leave }: Play = $props();

  const WRONG_MS = 1000; // a wrong key is shown for this long
  const OVER_MS = 1100; // the last letter lies on its key before the game ends

  let rain = $state.raw(newRain());
  const wrong = new Brief<{ id: number; ch: string }>(); // the wrong key pressed last and the letter that was the lowest then
  let red = $state(""); // its key on the board, until a letter falls onto it: a right key is never red
  let since = 0; // ms since the last life went

  const clock = new Clock(
    (ms) => {
      if (!places.size) return; // the server has not sent the keyboard yet
      wrong.tick(ms);
      if (rain.lives) rain = fall(rain, ms);
      if (!wrong.now || rain.drops.some((d) => d.ch === red)) red = "";
      else if ((since += ms) >= OVER_MS) end(rain.caught, rain.missed);
    },
    (ch) => {
      if (!rain.lives) return;
      const done = press(rain, ch);
      rain = done.rain;
      if (done.wrong !== undefined) {
        wrong.set({ id: done.wrong, ch }, WRONG_MS);
        red = ch;
      }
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

  // in the list itself, not under a condition in it: only so does a letter fade in and out
  const drops = $derived(
    rain.drops.flatMap((d) => {
      const key = places.get(d.ch);
      return key ? [{ d, key }] : [];
    }),
  );

  // the rain is another object in every frame; a number between it and the board spares the board that work
  const caught = $derived(rain.caught);
  const stage = $derived(rainStage(caught));
  const caps = $derived(fullCaps(stage.letters));
  const next = $derived(lowest?.ch ?? "");
  board(Layer.screen, () => ({
    caps,
    next,
    miss: red,
    space: { fill: stage.done, label: T.games.stages[stage.n] ?? "" },
    back: leave,
  }));

  /** gone takes a letter off: a caught one grows a little as it fades. */
  function gone(node: Element) {
    const grows = !node.classList.contains("lain") && !reduced();
    return { duration: lasts(160), css: (t: number) => `opacity: ${t};${grows ? ` scale: ${1 + (1 - t) * 0.3};` : ""}` };
  }
</script>

<Scene title={T.games.name.rain} how={T.games.do.catch} paused={clock.away} lit={fingerOf(next)} free>
  {#snippet corner()}<Score score={rain.caught} {best} lives={rain.lives} />{/snippet}
  <div bind:this={field} class="field" role="img" aria-label={falling(rain).map((d) => d.ch).join(" ")}>
    {#each drops as { d, key } (d.id)}
      {#if d.lain === undefined}
        <span
          class={["lane hue", { active: d === lowest }]}
          style:--c={app.layout?.fingers[fingerOf(d.ch)]?.color}
          style:left="{key.x + key.w / 2}px"
          style:height="{key.y}px"
          aria-hidden="true"
        ></span>
      {/if}
      <span class={["drop", { lain: d.lain !== undefined }]} in:fade={{ duration: lasts(200) }} out:gone style:width="{key.w}px" style:height="{key.h}px" style:translate="{key.x}px {key.y * d.y}px" style:--letter="{Math.min(20, key.h * 0.46)}px"
        ><Key ch={d.ch} lit={d === lowest} sided={d.lain === undefined} wrong={d.id === wrong.now?.id ? wrong.now.ch : ""} /></span
      >
    {/each}
  </div>
</Scene>

<style>
  .field {
    position: absolute;
    inset: 0;
    border-radius: 20px 20px 0 0;
    background: linear-gradient(180deg, var(--tray) 0%, transparent 100%);
    pointer-events: none;
  }
  .lane {
    position: absolute;
    top: 0;
    width: 1px;
    background: linear-gradient(180deg, transparent, color-mix(in srgb, var(--lit-face) 24%, transparent), transparent);
    pointer-events: none;
  }
  .lane.active {
    background: linear-gradient(180deg, transparent, color-mix(in srgb, var(--lit-face) 42%, transparent), color-mix(in srgb, var(--lit-face) 10%, transparent));
  }
  /* over the board, which comes later in the page */
  .drop {
    position: absolute;
    z-index: 5;
    top: 0;
    left: 0;
    will-change: translate; /* it moves in every frame: no repaint of the board under it */
  }
  .lain :global(.key) {
    background: var(--bad);
    box-shadow: 0 4px 0 color-mix(in srgb, var(--bad) 60%, #141417);
    color: var(--paper);
  }
</style>
