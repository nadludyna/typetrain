<script lang="ts">
  // The board: a case with the keyboard. Mounted once in App.svelte; what the keys show comes from the screen that controls
  // them (typing/boardState.svelte.ts). The keys keep their DOM nodes for the life of the page, so a change of screen is a
  // transition of what they show. The board is a drawer: the handle on its upper edge pushes it down out of the round's
  // place, and what is left in sight, the edge of the same keys with the same handle, brings it back. In the corner stands
  // Tab, which starts a new round, or Esc, which goes back to it, and beside the space bar the hands, which say the finger
  // of a key and colour every key by its finger.
  import { fingerOf } from "../core/keys";
  import { app } from "../core/state.svelte";
  import { T } from "../core/texts.svelte";
  import { fit } from "../ui/fit";
  import { once } from "../ui/once";
  import { tip } from "../ui/tip";
  import { type BoardState, boardOwner, hideKeys, labels, ownsBoard, point, settled, VIEW_MS } from "./boardState.svelte";
  import { type Caps, unchanged } from "./caps";
  import CornerKey from "./CornerKey.svelte";
  import Keyboard, { PITCH } from "./Keyboard.svelte";

  let { ready, zoom = $bindable() }: {
    /** the page has been shown */
    ready: boolean;
    /** how much the keyboard is scaled down to its place; the frame has it as --fit */
    zoom: number;
  } = $props();

  // Limits on brightness changes (photosensitive users): the whole board changes at most every VIEW_MS and one key
  // lights at most twice a second, however fast the user types or switches screens.
  const KEY_MS = 500;
  const EVENT_MS = 3000; // the one-time animations of an event end within this time

  const owner = settled(boardOwner, VIEW_MS);
  // while the owner is unmounted and the next one is not there yet, the last state stays on the board
  let last: BoardState = { caps: {} };
  const now = $derived.by(() => {
    const o = owner();
    if (o && ownsBoard(o)) last = o.state();
    return last;
  });
  // one derived per field: a key press that changes `next` must not re-evaluate the caps
  const said = $derived(now.caps);
  let before: { owner?: object; caps: Caps } = { caps: {} };
  const caps = $derived.by(() => {
    const o = owner();
    before = { owner: o, caps: o === before.owner ? unchanged(before.caps, said) : said };
    return before.caps;
  });
  const space = $derived(now.space);
  const born = $derived(now.born ?? "");
  const event = $derived(now.event);
  const help = $derived(now.help !== false);
  const corner = $derived(now.corner);
  const pulse = $derived(now.pulse);
  const counted = $derived(now.counted);
  const only = $derived(now.only);
  const shown = settled(() => now.shown !== false, VIEW_MS);
  $effect.pre(() => hideKeys(!shown()));
  // a control with the keyboard's focus has the page's one ring: then no key is lit, and typing takes the focus back
  let held = $state(false);
  const next = $derived(shown() && !held ? (now.next ?? "") : "");

  // the key pointed at, for a screen that explains it; another screen starts with none. The marks and the dimming
  // follow it, so it changes as rarely as the whole board. The keys report it from the moment such a screen opens: a
  // pointer that came to rest before the board has changed sends no second event
  const explained = $derived(!!boardOwner()?.state().explained);
  let aim = $state("");
  $effect.pre(() => {
    void boardOwner();
    aim = "";
  });
  const known = $derived(aim === " " ? !!space?.tip : !!caps[aim]?.name);
  const aimed = settled(() => (now.explained && known ? aim : ""), VIEW_MS);
  $effect.pre(() => point(aimed()));

  /** paced gives what is to be lit, the same thing twice a second at most: sooner, nothing is until its time comes. */
  function paced(want: () => string): () => string {
    let lit = $state("");
    const at = new Map<string, number>();
    $effect.pre(() => {
      const key = want();
      const light = () => {
        lit = key;
        at.set(key, performance.now());
      };
      const wait = (at.get(key) ?? Number.NEGATIVE_INFINITY) + KEY_MS - performance.now();
      if (!key || wait <= 0) {
        light();
        return;
      }
      lit = "";
      const timer = setTimeout(light, wait);
      return () => clearTimeout(timer);
    });
    return () => lit;
  }
  const lit = paced(() => next);
  // the hands point out the finger of the key pointed at, or of the one to press, or of the letter that has just opened
  let over = $state("");
  const finger = $derived(fingerOf(over || next || born));
  const pointed = paced(() => finger);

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

  let mapped = $state(false);
  // a screen that explains the keys marks them itself: the map is laid aside meanwhile
  const hands = $derived(help && !now.explained);
  const map = settled(() => mapped && hands, VIEW_MS);
  const gone = $derived(!ready || !app.layout); // no board yet
  const down = $derived(!shown());
  const off = $derived(gone || down);
  const label = $derived(off ? undefined : now.label);
  const pulls = $derived(!!now.pull); // a round is on the page
  const turn = $derived(down ? T.keyboard.show : T.keyboard.hide);
  // what the drawer is pushed under is cut off, and only then: at rest the board has its shadow
  const MOVES_MS = 260;
  let moving = $state(false);
  $effect.pre(() => {
    void shown();
    moving = true;
    const timer = setTimeout(() => (moving = false), MOVES_MS);
    return () => clearTimeout(timer);
  });
  // A label grows up into the gap over the board. What to do has its room there in every window (--under, app.css); a
  // question or a legend that would lie over the text is not shown: the handle does what the answers do
  const LEADING = 12; // what the text's last line has free under its letters
  let box = $state<HTMLElement>();
  let high = $state(0);
  let tall = $state(0); // the window: the gap is read again when it changes
  let wide = $state(0);
  const cramped = $derived.by(() => {
    if (!tall || !wide || !box || !label || typeof label === "string") return false;
    const gap = Number.parseFloat(getComputedStyle(box).marginTop);
    return high > gap + (pulls ? spare() + LEADING : 0);
  });
  /** spare is what the place above the board has over the round's own height (--text-room, app.css). */
  function spare() {
    const place = box?.parentElement?.querySelector("main");
    return place ? place.offsetHeight - Number.parseFloat(getComputedStyle(place).minHeight) : 0;
  }
  $effect.pre(() => labels(label && !cramped ? high : 0));

  // The page opens whole: the keyboard comes with the rest of it, not after it, as it does when it is shown again
  const OPENED_MS = 200;
  let opening = $state(true);
  $effect(() => {
    if (!ready || !app.layout) return;
    const timer = setTimeout(() => (opening = false), OPENED_MS);
    return () => clearTimeout(timer);
  });
</script>

<!-- not every browser says that the focus has left a button which is taken off the page: a key typed says it too -->
<svelte:window
  bind:innerHeight={tall}
  bind:innerWidth={wide}
  onkeydowncapture={() => {
    if (document.activeElement === document.body) held = false;
  }}
  onfocusin={(e) => (held = e.target instanceof Element && e.target.matches(":focus-visible"))}
  onfocusout={(e) => {
    if (!e.relatedTarget) held = false;
  }}
/>

{#snippet cornerKey()}{#if corner}<CornerKey {...corner} />{/if}{/snippet}

<div bind:this={box} class="case relative mt-(--kb-gap) flex min-h-(--board-least) w-full flex-[0_1_var(--board)] flex-col items-center" class:cut={down || moving} class:under={down} class:rests={down && !moving} style:--beside={now.pull && "calc(var(--handle) + 8px)"} data-board>
  <div class="drawer relative flex min-h-0 w-full flex-1 flex-col items-center" class:down class:opening>
  <span class="shell" class:gone class:opening></span>
  {#if now.pull && !gone}
    <button type="button" class="handle" aria-label={turn} aria-keyshortcuts="Alt+K" use:tip={{ text: turn, keys: "alt k" }} onclick={once(now.pull)}
      ><!-- a keyboard, and the way it goes: down out of sight, or back up -->
      <svg width="24" height="16" viewBox="0 0 24 16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><rect x="1" y="1.2" width="22" height="13.6" rx="3" /><path d="M5.5 5.6h.01M9.8 5.6h.01M14.2 5.6h.01M18.5 5.6h.01M8 10.6h8" stroke-width="2" /></svg
      ><svg class="goes" width="12" height="7" viewBox="0 0 12 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1.5 1.2 6 5.6 10.5 1.2" /></svg
    ></button>
  {/if}
  {#if label}{#key label}<section class="label appear text-pretty" class:cramped bind:clientHeight={high} aria-labelledby="board-says">{#if typeof label === "string"}<h2 id="board-says">{label}</h2>{:else}{@render label()}{/if}</section>{/key}{/if}
  <div class="relative min-h-0 w-full flex-1">
    <!-- absolute: the keyboard must not size the place it is scaled to -->
    <div class="absolute inset-0 flex items-start justify-center">
      {#if app.layout}
        <div use:fit={{ pitch: PITCH, zoomed: (z) => (zoom = z) }} class="place w-fit flex-none" class:gone class:down class:opening inert={off} aria-hidden={off || undefined}>
          <Keyboard layout={app.layout} {caps} next={lit()} {pulse} map={map()} {mapped} turnMap={hands ? () => (mapped = !mapped) : undefined} finger={pointed()} points={!!finger} bind:over {space} {born} {playing} {counted} {only} {explained} bind:aim aimed={aimed()} corner={corner && cornerKey} />
        </div>
      {/if}
    </div>
  </div>
  </div>
</div>

<style>
  /* as wide as its keys. The scale is 1 until a keyboard is measured, in a narrow window too */
  .shell {
    width: calc(var(--board-w) * 1px * var(--fit));
    max-width: 100%;
  }
  .case {
    --peek: calc(var(--edge) - 24px); /* what a drawer pushed down leaves in sight: the tray's edge and the tops of the first row's keys */
  }
  .cut {
    clip-path: inset(-80px -80px 0);
  }
  /* and the page is no longer for it */
  :global([data-frame]):has(.cut) {
    overflow-y: clip;
  }
  /* the round is in the board's place now, and only the handle takes clicks over it */
  .under {
    z-index: 2;
    pointer-events: none;
  }
  /* in a window that scrolls the edge stays at the bottom of what is seen, or nothing would say where the keyboard is. A
     lower one has room for the round only */
  @media (min-height: 20em) {
    .rests {
      position: sticky;
      bottom: 0;
    }
  }
  .drawer {
    transition: translate 240ms var(--ease);
  }
  .drawer.down {
    translate: 0 calc(100% - var(--peek));
  }
  .handle {
    position: absolute;
    pointer-events: auto;
    z-index: 2;
    right: var(--past-corner);
    bottom: calc(100% - 1px);
    display: flex;
    width: var(--handle);
    height: 28px; /* as the label beside it, in one line */
    align-items: center;
    justify-content: center;
    gap: 5px;
    border-radius: 12px 12px 0 0;
    background: var(--tray);
    color: var(--sub);
  }
  /* pushed down, the whole edge that is left is the handle */
  .down > .handle::after {
    content: "";
    position: absolute;
    top: 100%;
    right: calc(-1 * var(--corner));
    width: min(100cqw, var(--board-w) * 1px * var(--fit));
    height: var(--peek);
  }
  .goes {
    transition: translate 120ms var(--ease);
  }
  .handle:hover {
    color: var(--ink);
  }
  .handle:hover .goes {
    translate: 0 2px;
  }
  .down > .handle .goes {
    scale: 1 -1;
  }
  .down > .handle:hover .goes {
    translate: 0 -2px;
  }
  .shell {
    position: absolute;
    inset-block: 0;
    border-radius: var(--corner);
    background: var(--tray);
    box-shadow: var(--board-shadow);
    transition: opacity 180ms var(--ease);
  }
  /* on the board's upper edge, like the label on a case: it grows upwards, so the board stays where it is */
  .label {
    position: absolute;
    z-index: 1; /* the ring of a button on it is over the board */
    bottom: calc(100% - 1px);
    left: var(--past-corner);
    /* beside the handle, never under it */
    max-width: calc(min(100%, var(--board-w) * 1px * var(--fit)) - 2 * var(--corner) - var(--beside, 0px));
    width: max-content;
    padding: 5px 16px 3px;
    border-radius: 12px 12px 0 0;
    background: var(--tray);
    color: var(--ink);
    font: 500 16px/22px var(--font-ui);
  }
  .cramped {
    visibility: hidden;
  }
  @media (max-width: 50em) {
    .label {
      font-size: 14px;
    }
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
  /* once it is down only the first row is drawn, for its upper edge. Shown, the keys are there at once, so that one can
     take the focus */
  .place.down {
    visibility: hidden;
  }
  .place.down:not(.opening) {
    transition: visibility 0s 240ms;
  }
  .place.down :global(.top) {
    visibility: visible;
  }
  .place.down :global(.corner svg) {
    visibility: hidden; /* half a sign says nothing */
  }
  .opening {
    transition: none;
  }
  .place :global(.board) {
    box-shadow: none; /* the case has it */
  }
</style>
