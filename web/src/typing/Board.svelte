<script lang="ts">
  // The board: a case with the keyboard. Mounted once in App.svelte; what the keys show comes from the screen that controls
  // them (typing/boardState.svelte.ts). The keys keep their DOM nodes for the life of the page, so a change
  // of screen is a transition of what they show. Hidden by the button of the footer, it gives its place to the
  // round.
  import { app } from "../core/state.svelte";
  import { fit } from "../ui/fit";
  import { type BoardState, boardOwner, hideKeys, ownsBoard, paced, settled, VIEW_MS } from "./boardState.svelte";
  import { type Caps, unchanged } from "./caps";
  import Keyboard, { PITCH } from "./Keyboard.svelte";

  let { ready, zoom = $bindable() }: {
    /** the page has been shown */
    ready: boolean;
    /** how much the keyboard is scaled down to its place; the frame has it as --fit */
    zoom: number;
  } = $props();

  // Limits on brightness changes (photosensitive users): the whole board changes at most every VIEW_MS and one key
  // lights at most twice a second (paced), however fast the user types or switches screens.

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
  const pulse = $derived(now.pulse);
  const plain = $derived(!!now.plain);
  const fingers = $derived(!!now.fingers);
  const shown = settled(() => now.shown !== false, VIEW_MS);
  $effect.pre(() => hideKeys(!shown()));
  // a control with the keyboard's focus has the page's one ring: then no key is lit, and typing takes the focus back
  let held = $state(false);
  // not every browser says that the focus has left a button taken off the page, such as the one that opens Learn
  $effect(() => {
    void boardOwner();
    if (document.activeElement === document.body) held = false;
  });
  const next = $derived(shown() && !held ? (now.next ?? "") : "");

  const lit = paced(() => next);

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

<div class="case relative mt-(--kb-gap) flex min-h-(--board-least) w-full flex-[0_1_var(--board)] flex-col items-center" data-board>
  <div class={["whole relative flex min-h-0 w-full flex-1 flex-col items-center", { down, opening }]}>
  <span class={["shell", { gone, opening }]}></span>
  <div class="relative min-h-0 w-full flex-1">
    <!-- absolute: the keyboard must not size the place it is scaled to -->
    <div class="absolute inset-0 flex items-start justify-center">
      {#if app.layout}
        <div {@attach fit({ pitch: PITCH, zoomed: (z) => (zoom = z) })} class={["place w-fit flex-none", { gone, opening }]} inert={off} aria-hidden={off || undefined}>
          <Keyboard layout={app.layout} {caps} next={lit()} {pulse} {plain} {fingers} />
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
