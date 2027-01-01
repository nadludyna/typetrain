<script lang="ts">
  // The fingertips on the keyboard: each finger rests on its home key as a small pad in its colour. The one that types the
  // next letter lies on that key, with a ring left at its place and a trail between them, so the board says which finger
  // goes, from where and how far. The trail ends at the
  // edge of that key, or it would run over its letter. The thumbs have none: the space bar is theirs alone. It takes no
  // clicks.
  import type { Layout } from "../core/api-types";
  import { homeKey } from "../core/keys";

  interface Place {
    char: string;
    x: number;
    y: number;
    w: number;
    h: number;
    color: string;
  }

  let { layout, keys, next, lit }: {
    layout: Layout;
    /** the keys as the board has them, in px */
    keys: Place[];
    /** the key to press, "" for none */
    next: string;
    /** the key that is lit: the same one, or none while the light waits for its turn */
    lit: string;
  } = $props();

  const LAP = 4; // px of the trail on the key, so that no gap shows between them
  const RING = 9; // px from the middle of a home key to where the trail begins, under the ring's edge
  const LOW = 0.63; // where on the height of a key a fingertip lies: beside its letter, over the bump

  const fingerAt = (char: string) => layout.rows.flat().find((k) => k.char === char)?.finger ?? "";
  const spot = (k: Place) => ({ x: k.x + k.w / 2, y: k.y + k.h * LOW });

  const fingers = $derived(
    keys.flatMap((k) => (k.char !== " " && homeKey(layout.rows, k.char) === k.char ? [{ id: fingerAt(k.char), color: k.color, ...spot(k) }] : [])),
  );

  // it follows the typing at once: a small pad that moves is no flash, unlike the light of a whole key
  const out = $derived(fingerAt(next));

  /** the way of a finger to the key to press: its length in px and its direction. The last direction stays while the finger
   * draws back, so it goes home the way it came. */
  const turns = new Map<string, number>();
  function reach(f: (typeof fingers)[number]) {
    const key = f.id === out ? keys.find((k) => k.char === next) : undefined;
    const to = key && spot(key);
    const [dx, dy] = to ? [to.x - f.x, to.y - f.y] : [0, 0];
    const far = Math.hypot(dx, dy);
    if (far) turns.set(f.id, (Math.atan2(dy, dx) * 180) / Math.PI);
    // the part of the way that is over the key itself, from its edge to the fingertip
    const over = key && far ? Math.min((key.w / 2 / Math.abs(dx)) * far, ((key.h * (dy > 0 ? LOW : 1 - LOW)) / Math.abs(dy)) * far) : 0;
    return { far, trail: Math.max(0, far - over + LAP - RING), turn: turns.get(f.id) ?? 0 };
  }
</script>

<div class="fingers" aria-hidden="true">
  {#each fingers as f (f.id)}
    {const way = $derived(reach(f))}
    <span
      class={["finger hue", { lit: f.id === out && next === lit, away: way.far }]}
      data-finger={f.id}
      style:--c={f.color}
      style:left="{f.x}px"
      style:top="{f.y}px"
      style:rotate="{way.turn}deg"
      style:--far="{way.far}px"
      style:--trail={way.trail}
    ><i class="home"></i><i class="trail"></i><i class="tip"></i></span>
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
  i {
    position: absolute;
    box-sizing: border-box;
    border-radius: 50%;
  }
  .tip,
  .home {
    inset: -10px;
    width: 20px;
    height: 20px;
  }
  .tip {
    background: var(--tint);
    opacity: 0.28;
    translate: var(--far);
    transition: translate 110ms var(--ease);
  }
  /* on the key to press, which is whole in its colour */
  .lit .tip {
    background: var(--on-key);
    opacity: 0.8;
  }
  .home {
    border: 2.5px solid var(--lit-face);
    opacity: 0;
  }
  .away .home {
    opacity: 1;
  }
  /* from the ring's edge to the key, where it is lost in the same colour */
  .trail {
    top: -4px;
    left: 9px;
    width: 100px; /* as long as its scale makes it: a width that eases would lay the board out at every frame */
    height: 8px;
    border-radius: 0;
    transform-origin: left;
    scale: calc(var(--trail) / 100) 1;
    background: linear-gradient(90deg, color-mix(in srgb, var(--lit-face) 35%, transparent), var(--lit-face) 60%);
    transition: scale 110ms var(--ease);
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
    .trail {
      background: Highlight;
    }
  }
</style>
