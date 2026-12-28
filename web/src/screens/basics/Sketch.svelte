<script lang="ts">
  // A small picture made of keys. On the choice of games: a chain with keys still to repeat; letters falling to the keys;
  // keys without letters, one of them found; and for Learn a row of which the first keys are open. A game's name with 0, 1
  // or 2 is the picture of a step of how to play it.
  import type { Game } from "../../core/games";
  import { app } from "../../core/state.svelte";

  type Picture = Game | "learn" | `${Game}${0 | 1 | 2}`;

  let { picture }: { picture: Picture } = $props();

  interface Key {
    x: number;
    y: number;
    /** the finger whose colour it has; none for a blank one */
    finger?: string;
    /** only its outline */
    empty?: boolean;
    /** a wrong one, in red */
    bad?: boolean;
  }
  const SIDE = 18;
  const row = (y: number, look: (i: number) => Omit<Key, "x" | "y">): Key[] =>
    [0, 1, 2, 3, 4].map((i) => ({ x: i * 23, y, ...look(i) }));
  const KEYS: Record<Picture, Key[]> = {
    echo: row(12, (i) => ({ finger: ["lp", "lm", "ri"][i], empty: i > 2 })),
    rain: [
      { x: 0, y: 8, finger: "lp" },
      { x: 46, y: 0, finger: "li" },
      { x: 69, y: 15, finger: "rm" },
      ...row(37, () => ({})),
    ],
    blind: [...row(1, () => ({})), ...row(24, (i) => (i === 1 ? { finger: "lr" } : {}))],
    echo0: row(12, (i) => (i === 1 ? { finger: "lm" } : { empty: true })),
    echo1: row(12, (i) => ({ finger: ["lp", "lm"][i], empty: i > 1 })),
    echo2: row(12, (i) => ({ finger: ["lp", "lm", "ri", "lr", "rm"][i] })),
    rain0: [{ x: 46, y: 0, finger: "li" }, ...row(24, () => ({}))],
    rain1: [{ x: 46, y: 0, finger: "li" }, ...row(24, (i) => (i === 2 ? { finger: "li" } : {}))],
    rain2: [{ x: 46, y: 8, finger: "li" }, { x: 0, y: 4, finger: "lp" }, ...row(24, (i) => (i === 4 ? { bad: true } : {}))],
    blind0: [...row(1, (i) => ({ empty: i % 2 > 0 })), ...row(24, (i) => ({ empty: i !== 2 }))],
    blind1: [...row(1, () => ({})), ...row(24, (i) => (i === 1 ? { finger: "lr" } : {}))],
    blind2: [...row(1, (i) => (i === 3 ? { finger: "rm" } : {})), ...row(24, () => ({}))],
    learn: row(12, (i) => ({ empty: i > 1 })),
  };
</script>

<svg viewBox="0 0 110 42" aria-hidden="true">
  {#each KEYS[picture] as { x, y, finger, empty, bad }, i (i)}
    <rect class="hue" class:lit={finger} class:empty class:bad {x} {y} width={SIDE} height={SIDE} rx="5" style:--c={finger && app.layout?.fingers[finger]?.color} />
  {/each}
</svg>

<style>
  svg {
    display: block;
    width: 110px;
    max-width: 100%;
    height: 42px;
    overflow: hidden;
  }
  rect {
    --line: var(--sketch, var(--faint));
    fill: color-mix(in srgb, var(--line) 45%, transparent);
  }
  .lit {
    fill: var(--lit-face);
  }
  .bad {
    fill: var(--bad);
  }
  .empty {
    fill: none;
    stroke: color-mix(in srgb, var(--line) 60%, transparent);
    stroke-width: 1.5;
  }
</style>
