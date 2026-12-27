<script lang="ts">
  // The board: a case with the keyboard. Mounted once in App.svelte; what the keys show comes from the screen that controls
  // them (typing/boardState.svelte.ts). The keys keep their DOM nodes for the life of the page, so a change of screen is a
  // transition of what they show. Hidden, it leaves the page whole (ui/Footer.svelte brings it back), and the round has its
  // place. In the corner stands Esc where there is something to go back from.
  import { app } from "../core/state.svelte";
  import { fit } from "../ui/fit";
  import { type BoardState, boardOwner, hideKeys, ownsBoard, point, settled, VIEW_MS } from "./boardState.svelte";
  import { type Caps, unchanged } from "./caps";
  import BackKey from "./BackKey.svelte";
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
  const back = $derived(now.back);
  const pulse = $derived(now.pulse);
  const fingers = $derived(now.fingers);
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
  const down = $derived(!shown());
  const off = $derived(gone || down);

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
  <div class="whole relative flex min-h-0 w-full flex-1 flex-col items-center" class:down class:opening>
  <span class="shell" class:gone class:opening></span>
  <div class="relative min-h-0 w-full flex-1">
    <!-- absolute: the keyboard must not size the place it is scaled to -->
    <div class="absolute inset-0 flex items-start justify-center">
      {#if app.layout}
        <div use:fit={{ pitch: PITCH, zoomed: (z) => (zoom = z) }} class="place w-fit flex-none" class:gone class:opening inert={off} aria-hidden={off || undefined}>
          <Keyboard layout={app.layout} {caps} next={lit()} {pulse} {fingers} {space} {born} {playing} {counted} {only} {explained} bind:aim aimed={aimed()} corner={back && corner} />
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
  /* hidden, it fades out a little lower, as one picture, and takes no clicks: the round has its place now */
  .whole {
    transition:
      opacity 160ms var(--ease),
      translate 200ms var(--ease),
      visibility 0s;
  }
  .whole.down {
    visibility: hidden;
    opacity: 0;
    translate: 0 16px;
    transition-delay: 0s, 0s, 160ms;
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
