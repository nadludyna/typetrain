<script lang="ts">
  // The board: a case with the keyboard. Mounted once in App.svelte; what the keys show comes from the screen that controls
  // them (typing/boardState.svelte.ts). They keep their DOM nodes for the life of the page, so a change of screen is a
  // transition of what they show. In the corner stands Tab, which starts a new round, or Esc, which goes back to it, and
  // beside the space bar the hands, which say the finger of a key and colour every key by its finger.
  import { fingerOf } from "../core/keys";
  import { app } from "../core/state.svelte";
  import { fit } from "../ui/fit";
  import { type BoardState, boardOwner, hideKeys, ownsBoard, point, settled, VIEW_MS } from "./boardState.svelte";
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
  const wave = $derived(now.wave);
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
  const off = $derived(!ready || !app.layout || !shown());

  // The page opens whole: the keyboard comes with the rest of it, not after it, as it does when it is shown again
  const OPENED_MS = 200;
  let opening = $state(true);
  $effect(() => {
    if (!ready || !app.layout) return;
    const timer = setTimeout(() => (opening = false), OPENED_MS);
    return () => clearTimeout(timer);
  });
</script>

<svelte:window
  onfocusin={(e) => (held = e.target instanceof Element && e.target.matches(":focus-visible"))}
  onfocusout={(e) => {
    if (!e.relatedTarget) held = false;
  }}
/>

{#snippet cornerKey()}{#if corner}<CornerKey {...corner} />{/if}{/snippet}

<div class="case relative mt-(--kb-gap) flex min-h-(--board-least) w-full flex-[0_1_var(--board)] flex-col items-center" data-board>
  <span class="shell" class:off class:opening></span>
  <div class="relative min-h-0 w-full flex-1">
    <!-- absolute: the keyboard must not size the place it is scaled to -->
    <div class="absolute inset-0 flex items-start justify-center">
      {#if app.layout}
        <div use:fit={{ pitch: PITCH, zoomed: (z) => (zoom = z) }} class="place w-fit flex-none" class:off class:opening inert={off}>
          <Keyboard layout={app.layout} {caps} next={lit()} {pulse} map={map()} {mapped} turnMap={hands ? () => (mapped = !mapped) : undefined} finger={pointed()} points={!!finger} bind:over {space} {born} {wave} {playing} {counted} {only} {explained} bind:aim aimed={aimed()} corner={corner && cornerKey} />
        </div>
      {/if}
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
    --corner: calc(24px * max(var(--fit), 0.6));
    --keys: 90ms; /* the keys leave before the round takes their place, and come once it has left it (App.svelte) */
  }
  .shell {
    position: absolute;
    inset-block: 0;
    border-radius: var(--corner);
    background: var(--tray);
    box-shadow: var(--board-shadow);
    transition: opacity 180ms var(--ease) var(--keys);
  }
  .shell.off {
    opacity: 0;
    transition: opacity var(--keys) var(--ease);
  }
  /* shown, it is visible at once, so that a key can take the focus; hidden, only after it has faded */
  .place {
    transition:
      opacity 180ms var(--ease) var(--keys),
      translate 180ms var(--ease) var(--keys);
  }
  .place.off {
    opacity: 0;
    translate: 0 12px;
    visibility: hidden;
    transition:
      opacity var(--keys) var(--ease),
      translate var(--keys) var(--ease),
      visibility 0s var(--keys);
  }
  .opening {
    transition: none;
  }
  .place :global(.board) {
    box-shadow: none; /* the case has it */
  }
</style>
