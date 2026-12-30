<script lang="ts">
  // Rain: letters fall through the tray, each over its own key on the board, faster and faster, and the player presses
  // each one before it lands. The lowest letter, its key and its finger are lit. Now and then one is a gust, whole in the
  // accent: caught, it blows the others up. Letters caught without a slip give a life back. The board has only the letters
  // of the stage open, and the space bar says which stage it is. Three letters that land end the game. Movement is the
  // game itself, so the letters fall with reduced motion too; nothing else moves then.
  import { fade } from "svelte/transition";
  import { fall, falling, newRain, press, RAIN_HEAL, rainStage } from "../../core/games";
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
  const OVER_MS = 1100; // the last letter lies on the ground before the game ends

  let rain = $state.raw(newRain());
  const wrong = new Brief<{ id: number; ch: string }>(); // the wrong key pressed last and the letter that was the lowest then
  let red = $state(""); // its key on the board, until its letter falls: a right key is never red
  let since = 0; // ms since the last life went

  const clock = new Clock(
    (ms) => {
      if (!places.size) return; // the server has not sent the keyboard yet
      wrong.tick(ms);
      if (rain.lives) rain = fall(rain, ms);
      else if ((since += ms) >= OVER_MS) return end(rain.caught, rain.missed);
      if (!wrong.now || rain.drops.some((d) => d.ch === red)) red = "";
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

  // The letters fall over their keys, which stand in another part of the page, scaled to the window: so where each one is
  // from the left, and how wide, is measured, once for each size of what decides it
  let field = $state<HTMLElement>();
  let high = $state(0);
  let size = $state.raw({}); // a new object for each of these sizes
  $effect(() => {
    if (!field || !app.layout) return;
    const seen = new ResizeObserver(() => (size = {}));
    // the board is scaled a frame after the window has changed (ui/fit.ts)
    for (const el of [field, document.querySelector("[data-board] .shell")]) if (el) seen.observe(el);
    return () => seen.disconnect();
  });
  const [SHARE, LEAST_W] = [0.84, 26]; // a letter is a little smaller than its key, but never too small to read
  const GROUND = 12; // px under a letter that has landed
  const OVER = 0.6; // how much of a letter is still over the upper edge when it comes in
  const tall = $derived(Math.max(28, Math.min(44, high * 0.3)));
  const places = $derived.by(() => {
    void size;
    const from = field?.getBoundingClientRect();
    const zoom = field?.currentCSSZoom || 1;
    const out = new Map<string, { x: number; w: number }>();
    if (from)
      for (const key of document.querySelectorAll<HTMLElement>("[data-board] [data-key]")) {
        const { left, width } = key.getBoundingClientRect();
        const w = Math.max((width / zoom) * SHARE, LEAST_W);
        out.set(key.dataset.key ?? "", { x: (left + width / 2 - from.left) / zoom - w / 2, w });
      }
    return out;
  });

  // in the list itself, not under a condition in it: only so does a letter fade in and out
  const drops = $derived(
    rain.drops.flatMap((d) => {
      const key = places.get(d.ch);
      return key ? [{ d, key, y: d.y * (high - GROUND - tall * (1 - OVER)) - tall * OVER }] : [];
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

<Scene title={T.games.name.rain} how={T.games.do.catch} paused={clock.away} lit={fingerOf(next)}>
  {#snippet corner()}<Score score={rain.caught} {best} lives={rain.lives} heal={rain.streak / RAIN_HEAL} />{/snippet}
  <div bind:this={field} bind:clientHeight={high} class="field tray" role="img" aria-label={falling(rain).map((d) => d.ch).join(" ")}>
    {#each drops as { d, key, y } (d.id)}
      <span class={["drop hue", { lain: d.lain !== undefined, gust: d.gust }]} in:fade={{ duration: lasts(200) }} out:gone style:--c={app.layout?.fingers[fingerOf(d.ch)]?.color} style:width="{key.w}px" style:height="{tall}px" style:translate="{key.x}px {y}px" style:--letter="{Math.min(20, tall * 0.46)}px"
        ><Key ch={d.ch} lit={d === lowest} sided={d.lain === undefined} wrong={d.id === wrong.now?.id ? wrong.now.ch : ""} /></span
      >
    {/each}
  </div>
</Scene>

<style>
  .field {
    position: absolute;
    inset: 0;
    overflow: hidden; /* a letter comes in over the upper edge */
    pointer-events: none;
  }
  .drop {
    position: absolute;
    top: 0;
    left: 0;
    will-change: translate; /* it moves in every frame */
  }
  /* its way, in its colour */
  .drop::before {
    content: "";
    position: absolute;
    bottom: calc(100% + 4px);
    left: calc(50% - 1px);
    width: 2px;
    height: 100%;
    border-radius: 1px;
    background: linear-gradient(transparent, var(--lit-face));
    opacity: 0.45;
  }
  .lain::before {
    display: none;
  }
  .gust:not(.lain) :global(.key) {
    background: var(--accent);
    box-shadow: 0 4px 0 var(--accent-side);
    color: var(--on-accent);
  }
  .gust {
    --lit-face: var(--accent);
  }
  .lain :global(.key) {
    background: var(--bad);
    box-shadow: 0 4px 0 color-mix(in srgb, var(--bad) 60%, #141417);
    color: var(--paper);
  }
</style>
