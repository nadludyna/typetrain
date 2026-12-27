<script lang="ts">
  // The board: a case with the keyboard. Mounted once in App.svelte; what the keys show comes from the screen that controls
  // them (typing/boardState.svelte.ts). The keys keep their DOM nodes for the life of the page, so a change of screen is a
  // transition of what they show. Hidden, it leaves the page whole (ui/Footer.svelte brings it back), and the round has its
  // place. In the corner stands Esc where there is something to go back from, and beside the space bar the hands, which
  // say the finger of a key and colour every key by its finger.
  import { fingerOf } from "../core/keys";
  import { app } from "../core/state.svelte";
  import { fit } from "../ui/fit";
  import { type BoardState, boardOwner, hideKeys, labels, ownsBoard, point, settled, VIEW_MS } from "./boardState.svelte";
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
  const help = $derived(now.help !== false);
  const back = $derived(now.back);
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
  // A label grows up into the gap over the board. What to do has its room there in every window (--under, app.css); a
  // question that would lie over the text is not shown: the footer's button does what the answers do
  const LEADING = 12; // what the text's last line has free under its letters
  let box = $state<HTMLElement>();
  let high = $state(0);
  let tall = $state(0); // the window: the gap is read again when it changes
  let wide = $state(0);
  const cramped = $derived.by(() => {
    if (!tall || !wide || !box || !label || typeof label === "string") return false;
    const gap = Number.parseFloat(getComputedStyle(box).marginTop);
    return high > gap + spare() + LEADING;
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

{#snippet corner()}{#if back}<BackKey press={back} />{/if}{/snippet}

<div bind:this={box} class="case relative mt-(--kb-gap) flex min-h-(--board-least) w-full flex-[0_1_var(--board)] flex-col items-center" data-board>
  <div class="whole relative flex min-h-0 w-full flex-1 flex-col items-center" class:down class:opening>
  <span class="shell" class:gone class:opening></span>
  {#if label}{#key label}<section class="label appear text-pretty" class:cramped bind:clientHeight={high} aria-labelledby="board-says">{#if typeof label === "string"}<h2 id="board-says">{label}</h2>{:else}{@render label()}{/if}</section>{/key}{/if}
  <div class="relative min-h-0 w-full flex-1">
    <!-- absolute: the keyboard must not size the place it is scaled to -->
    <div class="absolute inset-0 flex items-start justify-center">
      {#if app.layout}
        <div use:fit={{ pitch: PITCH, zoomed: (z) => (zoom = z) }} class="place w-fit flex-none" class:gone class:opening inert={off} aria-hidden={off || undefined}>
          <Keyboard layout={app.layout} {caps} next={lit()} {pulse} map={map()} {mapped} turnMap={hands ? () => (mapped = !mapped) : undefined} finger={pointed()} points={!!finger} bind:over {space} {born} {playing} {counted} {only} {explained} bind:aim aimed={aimed()} corner={back && corner} />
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
  /* on the board's upper edge, like the label on a case: it grows upwards, so the board stays where it is */
  .label {
    position: absolute;
    z-index: 1; /* the ring of a button on it is over the board */
    bottom: calc(100% - 1px);
    left: var(--past-corner);
    max-width: calc(min(100%, var(--board-w) * 1px * var(--fit)) - 2 * var(--corner));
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
  .opening {
    transition: none;
  }
  .place :global(.board) {
    box-shadow: none; /* the case has it */
  }
</style>
