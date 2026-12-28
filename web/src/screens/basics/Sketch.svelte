<script lang="ts">
  // The picture on a key of the choice of games: a chain with keys still to repeat; letters falling to the keys; keys
  // without letters, one of them found; and for Learn a row of which the first keys are open.
  import type { Game } from "../../core/games";
  import { app } from "../../core/state.svelte";

  let { picture }: { picture: Game | "learn" } = $props();

  interface Key {
    x: number;
    y: number;
    /** the finger whose colour it has; none for a blank one */
    finger?: string;
    /** only its outline */
    empty?: boolean;
  }
  const SIDE = 18;
  const row = (y: number, look: (i: number) => Omit<Key, "x" | "y">): Key[] =>
    [0, 1, 2, 3, 4].map((i) => ({ x: i * 23, y, ...look(i) }));
  const KEYS: Record<Game | "learn", Key[]> = {
    echo: row(12, (i) => ({ finger: ["lp", "lm", "ri"][i], empty: i > 2 })),
    rain: [
      { x: 0, y: 8, finger: "lp" },
      { x: 46, y: 0, finger: "li" },
      { x: 69, y: 15, finger: "rm" },
      ...row(37, () => ({})),
    ],
    blind: [...row(1, () => ({})), ...row(24, (i) => (i === 1 ? { finger: "lr" } : {}))],
    learn: row(12, (i) => ({ empty: i > 1 })),
  };
</script>

<svg viewBox="0 0 110 42" aria-hidden="true">
  {#each KEYS[picture] as { x, y, finger, empty }, i (i)}
    <rect class="hue" class:lit={finger} class:empty {x} {y} width={SIDE} height={SIDE} rx="5" style:--c={finger && app.layout?.fingers[finger]?.color} />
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
  .empty {
    fill: none;
    stroke: color-mix(in srgb, var(--line) 60%, transparent);
    stroke-width: 1.5;
  }
</style>
