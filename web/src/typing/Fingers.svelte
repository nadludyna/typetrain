<script lang="ts">
  // The fingertips on the keyboard: each finger rests on its home key as a dot under the letter. The one that types the next
  // letter goes to that key and leaves a ring at its place, so the board says which finger goes, from where and how far.
  // The thumbs have none: the space bar is theirs alone. It takes no clicks.
  import type { Layout } from "../core/api-types";
  import { homeKey } from "../core/keys";

  interface Place {
    char: string;
    /** the key has a bump */
    home: boolean;
    x: number;
    y: number;
    w: number;
    color: string;
  }

  let { layout, keys, next, lit, bumps }: {
    layout: Layout;
    /** the keys as the board has them, in px */
    keys: Place[];
    /** the key to press, "" for none */
    next: string;
    /** the key that is lit: the same one, or none while the light waits for its turn */
    lit: string;
    /** the bumps are drawn: each stands for the fingertip that rests on it */
    bumps: boolean;
  } = $props();

  const LOW = 49; // px from the top of a key to its fingertip: under the letter

  const fingerAt = (char: string) => layout.rows.flat().find((k) => k.char === char)?.finger ?? "";
  const spot = (k: Place) => ({ x: k.x + k.w / 2, y: k.y + LOW });

  const fingers = $derived(
    keys.flatMap((k) => (k.char !== " " && homeKey(layout.rows, k.char) === k.char ? [{ id: fingerAt(k.char), color: k.color, bump: bumps && k.home, ...spot(k) }] : [])),
  );

  // it follows the typing at once: a small dot that moves is no flash, unlike the light of a whole key
  const out = $derived(fingerAt(next));

  /** the way of a finger to the key to press, in px */
  function reach(f: (typeof fingers)[number]) {
    const key = f.id === out ? keys.find((k) => k.char === next) : undefined;
    const to = key ? spot(key) : f;
    return { x: to.x - f.x, y: to.y - f.y };
  }
</script>

<div class="fingers" aria-hidden="true">
  {#each fingers as f (f.id)}
    {const way = $derived(reach(f))}
    <span
      class={["finger hue", { lit: f.id === out && next === lit, away: way.x || way.y, bumped: f.bump }]}
      data-finger={f.id}
      style:--c={f.color}
      style:left="{f.x}px"
      style:top="{f.y}px"
      style:--way="{way.x}px {way.y}px"
    ><i class="home"></i><i class="tip"></i></span>
  {/each}
</div>

<style>
  .fingers {
    position: absolute;
    z-index: 3; /* over the key of a letter that has just opened too */
    inset: 0;
    pointer-events: none;
  }
  .finger {
    position: absolute;
    width: 0;
    height: 0;
  }
  /* drawn larger and scaled down: a small circle on a scaled board is rounded to whole pixels, and is no circle */
  i {
    position: absolute;
    box-sizing: border-box;
    inset: -20px;
    width: 40px;
    height: 40px;
    border-radius: 50%;
    scale: 0.25;
  }
  .tip {
    background: var(--tint);
    opacity: 0.55;
    translate: var(--way);
    transition: translate 80ms var(--ease);
  }
  /* on the key to press, which is whole in its colour */
  .lit .tip {
    background: var(--on-key);
    opacity: 0.8;
  }
  .home {
    border: 10px solid var(--tint);
    opacity: 0;
    scale: 0.3;
  }
  .away .home {
    opacity: 1;
  }
  .bumped .home,
  .bumped:not(.away) .tip {
    opacity: 0;
  }
  @media (forced-colors: active) {
    i {
      forced-color-adjust: none;
    }
    .tip {
      background: GrayText;
    }
    .lit .tip {
      background: HighlightText;
    }
    .home {
      border-color: Highlight;
    }
  }
</style>
