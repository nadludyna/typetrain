<script lang="ts" module>
  export const NAME = "typetrain";
  // the outlines of Onest SemiBold (SIL OFL 1.1), with its plain t in both places and its y that stands upright as the
  // letters beside it do. Set by hand: the white between two letters is even, and the y goes as deep as the p
  const WORD =
    "M8.82 0Q6.68 0 5.33 -0.57Q3.97 -1.14 3.34 -2.4Q2.71 -3.67 2.71 -5.81V-13.99H0V-17.6H2.71V-22.51H6.78V-17.6H10.89V-13.99H6.78V-6.35Q6.78 -5.01 7.25 -4.32Q7.71 -3.64 9.35 -3.64H10.75V0ZM21.13 6.78Q19.2 6.78 17.29 6.31Q15.39 5.85 13.75 4.75L15.22 2Q16.36 2.76 17.81 3.22Q19.26 3.68 21.03 3.68Q23.67 3.68 24.79 2.53Q25.91 1.38 25.91 -0.67V-1.97Q25.31 -1.2 24.44 -0.7Q23.57 -0.2 22.57 0.03Q21.57 0.23 20.53 0.23Q17.96 0.23 16.44 -0.78Q14.92 -1.84 14.26 -3.69Q13.59 -5.54 13.59 -7.91V-17.6H17.66V-8.82Q17.66 -7.85 17.78 -6.88Q17.9 -5.91 18.28 -5.13Q18.66 -4.34 19.45 -3.86Q20.23 -3.37 21.54 -3.37Q23.24 -3.37 24.17 -4.21Q25.11 -5.04 25.48 -6.38Q25.84 -7.71 25.84 -9.22V-17.6H29.92V-1.67Q29.92 0.48 29.43 1.98Q28.95 3.49 27.91 4.56Q26.88 5.63 25.21 6.2Q23.54 6.78 21.13 6.78ZM33.92 6.48V-17.6H37.73L37.93 -15.23Q38.96 -16.6 40.4 -17.23Q41.83 -17.87 43.57 -17.87Q46.17 -17.87 47.88 -16.66Q49.58 -15.46 50.42 -13.43Q51.25 -11.39 51.25 -8.82Q51.25 -6.25 50.38 -4.19Q49.51 -2.14 47.76 -0.95Q46.01 0.23 43.37 0.23Q42.13 0.23 41.12 -0.03Q40.1 -0.3 39.31 -0.8Q38.53 -1.3 37.99 -1.94V6.48ZM42.73 -3.44Q44.44 -3.44 45.41 -4.19Q46.38 -4.94 46.81 -6.16Q47.24 -7.38 47.24 -8.75Q47.24 -10.19 46.79 -11.42Q46.34 -12.66 45.34 -13.43Q44.34 -14.19 42.67 -14.19Q41.13 -14.19 40.08 -13.44Q39.03 -12.69 38.49 -11.46Q37.96 -10.22 37.96 -8.78Q37.96 -7.31 38.46 -6.09Q38.96 -4.88 40.03 -4.16Q41.1 -3.44 42.73 -3.44ZM62.6 0.23Q59.86 0.23 57.94 -0.9Q56.02 -2.04 55.03 -4.06Q54.05 -6.08 54.05 -8.75Q54.05 -11.42 55.07 -13.48Q56.09 -15.53 58.01 -16.7Q59.93 -17.87 62.63 -17.87Q64.64 -17.87 66.14 -17.15Q67.64 -16.43 68.66 -15.2Q69.68 -13.96 70.18 -12.39Q70.68 -10.82 70.65 -9.08Q70.61 -8.68 70.58 -8.3Q70.55 -7.91 70.48 -7.48H58.12Q58.22 -6.31 58.74 -5.34Q59.26 -4.37 60.21 -3.81Q61.16 -3.24 62.6 -3.24Q63.43 -3.24 64.2 -3.46Q64.97 -3.67 65.55 -4.11Q66.14 -4.54 66.34 -5.21H70.41Q69.98 -3.31 68.81 -2.1Q67.64 -0.9 66.02 -0.33Q64.4 0.23 62.6 0.23ZM66.67 -10.52Q66.67 -11.62 66.17 -12.52Q65.67 -13.43 64.75 -13.94Q63.83 -14.46 62.53 -14.46Q61.13 -14.46 60.19 -13.89Q59.26 -13.33 58.76 -12.42Q58.26 -11.52 58.19 -10.52ZM81.66 0Q79.53 0 78.17 -0.57Q76.82 -1.14 76.19 -2.4Q75.55 -3.67 75.55 -5.81V-13.99H72.85V-17.6H75.55V-22.51H79.63V-17.6H83.74V-13.99H79.63V-6.35Q79.63 -5.01 80.1 -4.32Q80.56 -3.64 82.2 -3.64H83.6V0ZM86.54 0V-17.6H90.24L90.48 -15.3Q91.14 -16.3 92 -16.85Q92.85 -17.4 93.83 -17.63Q94.82 -17.87 95.82 -17.87Q96.19 -17.87 96.5 -17.87Q96.82 -17.87 97.02 -17.83V-13.96H95.95Q94.22 -13.96 93.01 -13.29Q91.81 -12.62 91.21 -11.39Q90.61 -10.15 90.61 -8.35V0ZM105.23 0.23Q104 0.23 102.89 -0.1Q101.79 -0.43 100.92 -1.09Q100.06 -1.74 99.54 -2.72Q99.02 -3.71 99.02 -5.04Q99.02 -6.75 99.69 -7.83Q100.36 -8.92 101.51 -9.48Q102.66 -10.05 104.13 -10.27Q105.6 -10.49 107.2 -10.49H110.64Q110.64 -11.66 110.28 -12.51Q109.91 -13.36 109.12 -13.86Q108.34 -14.36 107.1 -14.36Q106.3 -14.36 105.62 -14.18Q104.93 -13.99 104.46 -13.61Q104 -13.23 103.8 -12.62H99.62Q99.86 -13.99 100.56 -14.98Q101.26 -15.96 102.33 -16.6Q103.4 -17.23 104.65 -17.55Q105.9 -17.87 107.2 -17.87Q109.77 -17.87 111.39 -16.87Q113.01 -15.86 113.78 -13.99Q114.55 -12.12 114.55 -9.48V0H110.94L110.84 -2.27Q110.08 -1.14 109.01 -0.6Q107.94 -0.07 106.94 0.08Q105.93 0.23 105.23 0.23ZM106.03 -3.07Q107.37 -3.07 108.41 -3.57Q109.44 -4.07 110.06 -4.98Q110.68 -5.88 110.68 -7.05V-7.61H106.4Q105.9 -7.61 105.3 -7.55Q104.7 -7.48 104.2 -7.26Q103.7 -7.05 103.38 -6.6Q103.06 -6.14 103.06 -5.41Q103.06 -4.61 103.48 -4.11Q103.9 -3.61 104.58 -3.34Q105.27 -3.07 106.03 -3.07ZM118.55 0V-17.6H122.62V0ZM120.59 -19.64Q119.42 -19.64 118.72 -20.34Q118.02 -21.04 118.02 -22.18Q118.02 -23.28 118.75 -24Q119.49 -24.71 120.59 -24.71Q121.66 -24.71 122.42 -24.01Q123.19 -23.31 123.19 -22.18Q123.19 -21.04 122.46 -20.34Q121.72 -19.64 120.59 -19.64ZM126.62 0V-17.6H130.43L130.67 -15.36Q131.37 -16.3 132.3 -16.83Q133.24 -17.37 134.27 -17.62Q135.31 -17.87 136.21 -17.87Q138.71 -17.87 140.17 -16.77Q141.62 -15.66 142.22 -13.83Q142.82 -11.99 142.82 -9.72V0H138.75V-9.05Q138.75 -10.02 138.61 -10.94Q138.48 -11.86 138.1 -12.59Q137.71 -13.33 137.01 -13.76Q136.31 -14.19 135.14 -14.19Q133.7 -14.19 132.7 -13.43Q131.7 -12.66 131.2 -11.37Q130.7 -10.09 130.7 -8.45V0Z";
</script>

<script lang="ts">
  // The site's name, and nothing beside it: the t on a key is for the browser's tab only (public/favicon.svg). In the
  // header it is a holographic card: near the pointer a rainbow runs over the letters as the pointer moves, and under it
  // the name tilts. It costs nothing while the pointer is still or far: no animation runs, and a move is one transform.
  import { reduced } from "../core/motion";

  let { class: size, foil = false }: { /** its height */ class: string; /** it answers the pointer */ foil?: boolean } = $props();

  const NEAR = 260; // px from the name within which it begins to shine
  let card = $state<HTMLElement>();
  let box: DOMRect | undefined; // where the name is: read once the pointer comes near, not at every move
  let frame = 0;
  let lit = false;

  function shine(e: PointerEvent) {
    if (!card || e.pointerType !== "mouse" || frame || reduced()) return;
    // the name is in the top left corner: a pointer far from it is known by its place alone
    if (!lit && (e.clientY > 2 * NEAR || e.clientX > 3 * NEAR)) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      if (!card) return;
      box ??= card.getBoundingClientRect();
      const far = Math.hypot(
        Math.max(box.left - e.clientX, 0, e.clientX - box.right),
        Math.max(box.top - e.clientY, 0, e.clientY - box.bottom),
      );
      const power = Math.max(0, 1 - far / NEAR);
      if (!power && !lit) return;
      const x = (e.clientX - box.left) / box.width - 0.5;
      const y = (e.clientY - box.top) / box.height - 0.5;
      const lean = far ? 0 : 1;
      card.style.setProperty("--power", power.toFixed(2));
      card.style.setProperty("--run", `${(x * 12.6 + y * 2.9).toFixed(1)}%`);
      card.style.setProperty("--tilt-x", `${(-y * 16 * lean).toFixed(1)}deg`);
      card.style.setProperty("--tilt-y", `${(x * 18 * lean).toFixed(1)}deg`);
      lit = power > 0;
      if (!lit) box = undefined;
    });
  }
  const mask = `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 -26.8 142.82 34"><path d="${WORD}"/></svg>`)}")`;
</script>

<svelte:window onpointermove={foil ? shine : undefined} onresize={() => (box = undefined)} />

<!-- the small letters stand on a line 26.8 below the top of a drawing 34 high -->
{#snippet word()}
  <svg viewBox="0 -26.8 142.82 34" role="img" aria-label={NAME} class="w-auto flex-none {size}">
    <path d={WORD} class="fill-ink forced-colors:fill-[CanvasText]" />
  </svg>
{/snippet}

{#if foil}
  <span bind:this={card} class="card">{@render word()}<span class="foil" style:mask-image={mask} aria-hidden="true"><i></i></span></span>
{:else}{@render word()}{/if}

<style>
  .card {
    position: relative;
    display: block;
    transform: perspective(320px) rotateX(var(--tilt-x, 0deg)) rotateY(var(--tilt-y, 0deg));
    transition: transform 160ms ease-out;
  }
  /* the letters cut out of a wide rainbow, which moves under them */
  .foil {
    position: absolute;
    inset: 0;
    overflow: hidden;
    mask-size: 100% 100%;
    opacity: var(--power, 0);
  }
  .foil i {
    position: absolute;
    inset: 0 -300%;
    background: repeating-linear-gradient(
      115deg,
      var(--foil-1) 0%,
      var(--foil-2) 2.9%,
      var(--foil-3) 5.7%,
      var(--foil-4) 8.6%,
      var(--foil-5) 11.4%,
      var(--foil-1) 14.3%
    );
    translate: var(--run, 0%);
  }
  @media (forced-colors: active) {
    .foil {
      display: none;
    }
  }
</style>
