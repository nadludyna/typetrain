<script lang="ts">
  // The board: a case with the keyboard. Mounted once in App.svelte; what the keys show comes from the screen that controls
  // them (typing/boardState.svelte.ts). A screen may also put a panel on the back of the board: then the board turns over,
  // whole and once, and its keys stay as they were. The keys keep their DOM nodes for the life of the page, so a change
  // of screen is a transition of what they show. The key in the bottom right corner hides the keyboard and gives its place
  // to the round; that key alone stays where it was, and brings the keyboard back. In the top left corner stands Esc where
  // there is something to go back from.
  import type { Snippet } from "svelte";
  import { quadIn, quintOut } from "svelte/easing";
  import { reduced } from "../core/motion";
  import { app } from "../core/state.svelte";
  import { fit } from "../ui/fit";
  import { type BoardState, boardOwner, hideKeys, ownsBoard, paced, settled, VIEW_MS } from "./boardState.svelte";
  import { type Caps, unchanged } from "./caps";
  import BackKey from "./BackKey.svelte";
  import HideKey from "./HideKey.svelte";
  import Keyboard, { HIDE, PITCH } from "./Keyboard.svelte";

  let { ready, zoom = $bindable() }: {
    /** the page has been shown */
    ready: boolean;
    /** how much the keyboard is scaled down to its place; the frame has it as --fit */
    zoom: number;
  } = $props();

  // Limits on brightness changes (photosensitive users): the whole board changes at most every VIEW_MS and one key
  // lights at most twice a second (paced), however fast the user types or switches screens.
  const EVENT_MS = 3000; // the one-time animations of an event end within this time

  const owner = settled(boardOwner, VIEW_MS);
  // while the owner is unmounted and the next one is not there yet, the last state stays on the board. Under a panel the
  // keys keep the state before it: nothing of them is drawn or laid out while the board turns
  let last: { keys: BoardState; panel?: Snippet } = { keys: { caps: {} } };
  const on = $derived.by(() => {
    const o = owner();
    if (!o || !ownsBoard(o)) return last;
    const state = o.state();
    last = "panel" in state ? { keys: last.keys, panel: state.panel } : { keys: state };
    return last;
  });
  const now = $derived(on.keys);
  const panel = $derived(on.panel);
  // one derived per field: a key press that changes `next` must not re-evaluate the caps
  const said = $derived(now.caps);
  let before: { owner?: object; caps: Caps } = { caps: {} };
  const caps = $derived.by(() => {
    const o = owner();
    before = { owner: o, caps: o === before.owner ? unchanged(before.caps, said) : said };
    return before.caps;
  });
  const space = $derived(now.space);
  const event = $derived(now.event);
  const back = $derived(now.back);
  const pulse = $derived(now.pulse);
  const only = $derived(now.only);
  const shown = settled(() => !!panel || now.shown !== false, VIEW_MS);
  $effect.pre(() => hideKeys(!shown()));
  // a hidden keyboard stays hidden when a panel opens and closes: the panel comes and goes alone
  const up = settled(() => now.shown !== false, VIEW_MS);
  // a control with the keyboard's focus has the page's one ring: then no key is lit, and typing takes the focus back
  let held = $state(false);
  // not every browser says that the focus has left a button taken off the page, such as the tile that opens a game
  $effect(() => {
    void boardOwner();
    if (document.activeElement === document.body) held = false;
  });
  const next = $derived(shown() && !held ? (now.next ?? "") : "");

  // when each key was last lit, as the key to press or as the wrong one: both lights share the limit of twice a second
  const lights = new Map<string, number>();
  const lit = paced(() => next, lights);
  // at least VIEW_MS on each key, so the red neither flickers nor runs over the board when keys are hammered. The key to
  // press is never also the wrong key: it would turn red the moment its own light goes out
  const missed = paced(() => (shown() && now.miss !== next ? (now.miss ?? "") : ""), lights, VIEW_MS);

  const played = new WeakSet<object>();
  let playing = $state(false);
  $effect.pre(() => {
    if (!event || played.has(event)) return;
    played.add(event);
    playing = true;
    const timer = setTimeout(() => (playing = false), EVENT_MS);
    return () => {
      clearTimeout(timer);
      playing = false;
    };
  });

  const gone = $derived(!ready || !app.layout); // no board yet
  const down = $derived(!up());

  // The board turns on its long axis: one side goes up to its edge, and the other one comes down from there. Only the
  // compositor works while it turns: on its edge the keyboard is out of sight by itself, and it is made inert, which
  // restyles every key, once the panel lies still
  const UP_MS = 130;
  const DOWN_MS = 210;
  let turned = $state(false);
  let place = $state<HTMLElement>();
  $effect(() => {
    if (!panel) return;
    // a key that opened the panel gives its focus up at once, or it would take the panel's keys until it is inert
    const { activeElement } = document;
    if (activeElement instanceof HTMLElement && place?.contains(activeElement)) activeElement.blur();
    const timer = setTimeout(() => (turned = true), 2 * (UP_MS + DOWN_MS));
    return () => {
      clearTimeout(timer);
      turned = false;
    };
  });
  const off = $derived(gone || down || turned);
  // the key that hides the keyboard, on the screens where it can be hidden; a panel on the board's back has its place
  const toggle = $derived(gone || panel ? undefined : now.toggle);
  const edge = (deg: number) => `transform: perspective(1800px) rotateX(${deg}deg)`;
  const comes = (_: Element) => (reduced() ? { duration: 0 } : { delay: UP_MS, duration: DOWN_MS, easing: quintOut, css: (_t: number, u: number) => edge(-90 * u) });
  const goes = (_: Element) => (reduced() ? { duration: 0 } : { duration: UP_MS, easing: quadIn, css: (_t: number, u: number) => edge(-90 * u) });

  // The page opens whole: the keyboard comes with the rest of it, not after it, as it does when it is shown again
  const OPENED_MS = 200;
  let opening = $state(true);
  $effect(() => {
    if (!ready || !app.layout) return;
    const timer = setTimeout(() => (opening = false), OPENED_MS);
    return () => clearTimeout(timer);
  });
</script>

<!-- a key typed says too that the focus has left a button which is taken off the page -->
<svelte:window
  onkeydowncapture={() => {
    if (document.activeElement === document.body) held = false;
  }}
  onfocusin={(e) => (held = e.target instanceof Element && e.target.matches(":focus-visible"))}
  onfocusout={(e) => {
    if (!e.relatedTarget) held = false;
  }}
/>

{#snippet corner()}{#if back}<BackKey press={back} />{/if}{/snippet}

<div class="case relative mt-(--kb-gap) flex min-h-(--board-least) w-full flex-[0_1_var(--board)] flex-col items-center" data-board>
  <div class="whole relative flex min-h-0 w-full flex-1 flex-col items-center" class:down class:over={panel} class:opening>
  <span class="shell" class:gone class:opening></span>
  <div class="relative min-h-0 w-full flex-1">
    <!-- absolute: the keyboard must not size the place it is scaled to -->
    <div class="absolute inset-0 flex items-start justify-center">
      {#if app.layout}
        <div bind:this={place} use:fit={{ pitch: PITCH, zoomed: (z) => (zoom = z) }} class="place w-fit flex-none" class:gone class:opening inert={off} aria-hidden={off || undefined}>
          <Keyboard layout={app.layout} {caps} next={lit()} miss={missed()} {pulse} {space} {playing} {only} corner={back && corner} />
        </div>
      {/if}
    </div>
  </div>
  </div>
  {#if toggle}
    <!-- beside the keyboard and not in it, or it would leave the page with it -->
    <div class="hide" class:opening style:--x={HIDE.right} style:--y={HIDE.y} style:--w={HIDE.w} style:--h={HIDE.h}>
      <div style:zoom={zoom} style:width="{HIDE.w}px" style:height="{HIDE.h}px"><HideKey shown={!down} press={toggle} /></div>
    </div>
  {/if}
  {#if panel}<div class="back" in:comes out:goes>{@render panel()}</div>{/if}
</div>

<style>
  /* as wide as its keys. The scale is 1 until a keyboard is measured, in a narrow window too */
  .shell {
    width: calc(var(--board-w) * 1px * var(--fit));
    max-width: 100%;
  }
  /* hidden, it fades out a little lower, as one picture, and takes no clicks: the round has its place now */
  .whole {
    transition:
      opacity 160ms var(--ease),
      translate 200ms var(--ease),
      transform 210ms var(--ease) 130ms,
      visibility 0s;
  }
  /* turned over, up to its edge: the panel is on its back */
  .whole.over {
    transform: perspective(1800px) rotateX(90deg);
    transition: transform 130ms cubic-bezier(0.5, 0, 0.9, 0.7);
  }
  .whole.down {
    visibility: hidden;
    opacity: 0;
    translate: 0 16px;
    transition-delay: 0s, 0s, 0s, 160ms;
  }
  /* over its place on the keyboard, and over the round that takes the keyboard's place */
  .hide {
    --px: calc(var(--fit) * 1px);
    position: absolute;
    z-index: 2;
    top: calc(var(--y) * var(--px));
    right: calc(50% - (var(--board-w) / 2 - var(--x)) * var(--px));
    width: calc(var(--w) * var(--px));
    height: calc(var(--h) * var(--px));
    animation: hide-key 180ms var(--ease) backwards;
  }
  .hide.opening {
    animation: none;
  }
  @keyframes hide-key {
    from {
      opacity: 0;
    }
  }
  /* as wide as the board, but never too narrow for its rows; where the board is low it goes up over the text's place */
  .back {
    position: absolute;
    z-index: 6;
    bottom: 0;
    width: max(var(--board-w) * 1px * var(--fit), min(100%, 760px));
    min-height: 100%;
    display: grid;
    border-radius: var(--corner);
    background: var(--tray);
    box-shadow: var(--board-shadow);
  }
  /* the narrowest windows, as a laptop at 400 % zoom: the board there is lower than the rows, so the page gets longer */
  @media (max-width: 39.94em) {
    :global(:root:has(.back)) {
      --board-least: 370px;
    }
  }
  @media (max-width: 26em) {
    :global(:root:has(.back)) {
      --board-least: 410px;
    }
  }
  .shell {
    position: absolute;
    inset-block: 0;
    border-radius: var(--corner);
    background: var(--tray);
    box-shadow: var(--board-shadow);
    transition: opacity 180ms var(--ease);
  }
  .shell.gone {
    opacity: 0;
  }
  .place {
    transition: opacity 180ms var(--ease);
  }
  .place.gone {
    opacity: 0;
    visibility: hidden;
  }
  .opening {
    transition: none;
  }
  .place :global(.board) {
    box-shadow: none; /* the case has it */
  }
</style>
