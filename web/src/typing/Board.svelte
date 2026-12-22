<script lang="ts">
  // The place of the keyboard in the page frame. Mounted once in App.svelte; what it shows comes from the screen that
  // controls it (typing/board.svelte.ts). The keys keep their DOM nodes for the life of the page, so a change of
  // screen is a transition of the fills. The hand button colours every key by its finger and names the fingers.
  import { app } from "../core/state.svelte";
  import { T } from "../core/texts.svelte";
  import { fit } from "../ui/fit";
  import { tip } from "../ui/tip";
  import { type BoardState, boardOwner, ownsBoard, point, settled } from "./board.svelte";
  import { type Caps, unchanged } from "./caps";
  import Keyboard from "./Keyboard.svelte";

  let { ready }: { ready: boolean } = $props();

  // Limits on brightness changes (photosensitive users): the whole board changes at most every 500 ms and one key
  // lights at most once a second, however fast the user types or switches screens.
  const BOARD_MS = 500;
  const KEY_MS = 1000;
  const EVENT_MS = 3000; // the one-time animations of an event end within this time

  const owner = settled(boardOwner, BOARD_MS);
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
  const dimmed = $derived(now.dimmed ?? "");
  const born = $derived(now.born ?? "");
  const event = $derived(now.event);
  const help = $derived(now.help !== false);
  const shown = settled(() => now.shown !== false, BOARD_MS);
  const next = $derived(shown() ? (now.next ?? "") : "");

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
  const aimed = settled(() => (now.explained && known ? aim : ""), BOARD_MS);
  $effect.pre(() => point(aimed() ?? ""));

  let lit = $state("");
  const litAt = new Map<string, number>();
  $effect.pre(() => {
    const key = next;
    const light = () => {
      lit = key;
      litAt.set(key, performance.now());
    };
    const wait = (litAt.get(key) ?? Number.NEGATIVE_INFINITY) + KEY_MS - performance.now();
    if (!key || wait <= 0) {
      light();
      return;
    }
    lit = "";
    const timer = setTimeout(light, wait);
    return () => clearTimeout(timer);
  });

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
  const map = settled(() => mapped && help, BOARD_MS);
  // an open hand
  const HAND =
    "M18 11V6a2 2 0 0 0-4 0M14 10V4a2 2 0 0 0-4 0v2M10 10.5V6a2 2 0 0 0-4 0v8M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.9-6-2.3l-3.6-3.6a2 2 0 0 1 2.8-2.9L7 15";
</script>

{#snippet hand()}
  <button
    type="button"
    class="help size-full"
    class:on={mapped}
    aria-label={T.keyboard.fingers}
    aria-pressed={mapped}
    use:tip={T.keyboard.fingers}
    data-finger-help
    onclick={() => (mapped = !mapped)}
  >
    <span class="face"
      ><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"
        ><path d={HAND} /></svg
      ></span
    >
  </button>
{/snippet}

<div class="relative mt-(--kb-gap) min-h-0 w-full flex-1 max-md:min-h-[26vw] phone:h-[37vw] phone:flex-none" data-board>
  <!-- absolute: the keyboard must not size the place it is scaled to -->
  <div class="absolute inset-0 flex items-end justify-center phone:items-start">
    {#if app.layout}
      <div use:fit class="place w-fit flex-none" class:off={!ready || !shown()} inert={!ready || !shown()}>
        <Keyboard layout={app.layout} {caps} next={lit} pulse={now.pulse} named={now.named} map={map()} {space} {dimmed} {born} wave={now.wave} {playing} counted={now.counted} only={now.only} {explained} bind:aim aimed={aimed()} corner={help ? hand : undefined} />
      </div>
    {/if}
  </div>
</div>

<style>
  .place {
    transition:
      opacity 180ms var(--ease),
      translate 180ms var(--ease),
      visibility 180ms;
  }
  .place.off {
    opacity: 0;
    translate: 0 12px;
    visibility: hidden;
  }
  /* the hand button looks like a key, and stays pressed while the map is shown */
  .help {
    position: relative;
    display: block;
    border-radius: 12px;
    color: var(--sub);
    background: linear-gradient(transparent 50%, var(--key-side) 50%);
    scale: none !important;
  }
  .face {
    position: absolute;
    inset: 0 0 6px 0;
    display: grid;
    place-items: center;
    border-radius: inherit;
    background: var(--key);
    box-shadow: inset 0 1px 0 var(--key-edge);
    transition: translate 120ms var(--ease);
  }
  .help:hover {
    color: var(--ink);
  }
  .help:hover .face {
    translate: 0 -2px;
  }
  .help:active .face,
  .help.on .face {
    translate: 0 3px;
  }
  .help.on {
    color: var(--accent-text);
  }
</style>
