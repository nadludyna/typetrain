<script lang="ts">
  // The board: a case with the keyboard and, on a strip under its keys, the page's header. Mounted once in App.svelte;
  // what the keys show comes from the screen that controls them (typing/boardState.svelte.ts). They keep their DOM nodes
  // for the life of the page, so a change of screen is a transition of the fills. The plates beside the letters carry the
  // keys and controls of the page: in the corner Tab, which starts a new round, or Esc, which goes back to it, and beside
  // the space bar the controls of the site and the hand, which colours every key by its finger and names the fingers. The
  // strip has one place whether the keyboard is shown or hidden.
  import { type Snippet, tick } from "svelte";
  import { MediaQuery } from "svelte/reactivity";
  import { app } from "../core/state.svelte";
  import { T } from "../core/texts.svelte";
  import { fit } from "../ui/fit";
  import KeyButton from "../ui/KeyButton.svelte";
  import { once } from "../ui/once";
  import SiteControl from "../ui/SiteControl.svelte";
  import { type BoardState, boardOwner, hideKeys, ownsBoard, point, settled, VIEW_MS } from "./boardState.svelte";
  import { type Caps, unchanged } from "./caps";
  import CornerKey from "./CornerKey.svelte";
  import Keyboard from "./Keyboard.svelte";

  let { ready, guide, strip, zoom = $bindable() }: {
    /** the page has been shown */
    ready: boolean;
    /** the guide is on the screen: its key stays pressed in */
    guide: boolean;
    /** what stands on the strip, told whether the controls of the site must stand there too, as no key carries them */
    strip: Snippet<[boolean]>;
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
  const named = $derived(now.named);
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
  // a screen that explains the keys marks them itself: the map is laid aside meanwhile
  const hands = $derived(help && !now.explained);
  const map = settled(() => mapped && hands, VIEW_MS);
  const off = $derived(!ready || !app.layout || !shown());
  // The keys carry the controls of the site where they are big enough to point at and all in the window: a narrow window
  // is a zoomed one, and the strip stands over the lowest of them there
  const POINTED = 0.75;
  const narrow = new MediaQuery("(max-width: 59.94em)");
  const keyed = $derived(!off && !narrow.current && zoom >= POINTED);
  // a control with the focus takes it along to its other place, so the key that opened the guide also closes it
  $effect.pre(() => {
    void keyed;
    const site = document.activeElement?.closest<HTMLElement>("[data-site]")?.dataset.site;
    if (site) void tick().then(() => document.querySelector<HTMLElement>(`[data-board] [data-site="${site}"]`)?.focus());
  });
  // an open hand
  const HAND =
    "M18 11V6a2 2 0 0 0-4 0M14 10V4a2 2 0 0 0-4 0v2M10 10.5V6a2 2 0 0 0-4 0v8M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.9-6-2.3l-3.6-3.6a2 2 0 0 1 2.8-2.9L7 15";
</script>

<svelte:window
  onfocusin={(e) => (held = e.target instanceof Element && e.target.matches(":focus-visible"))}
  onfocusout={(e) => {
    if (!e.relatedTarget) held = false;
  }}
/>

{#snippet hand()}
  <KeyButton on={mapped} hint={T.keyboard.fingers} aria-label={T.keyboard.fingers} onclick={once(() => (mapped = !mapped))}>
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"
      ><path d={HAND} /></svg
    >
  </KeyButton>
{/snippet}
{#snippet cornerKey()}{#if corner}<CornerKey {...corner} />{/if}{/snippet}
{#snippet themeKey()}<SiteControl of="theme" key {guide} />{/snippet}
{#snippet langKey()}<SiteControl of="lang" key {guide} />{/snippet}
{#snippet guideKey()}<SiteControl of="guide" key {guide} />{/snippet}

<div class="case relative mt-(--kb-gap) flex min-h-[calc(var(--board-least)+var(--strip))] w-full flex-[0_1_calc(var(--board)+var(--strip))] flex-col items-center" data-board>
  <span class="shell" class:off></span>
  <div class="relative min-h-0 w-full flex-1">
    <!-- absolute: the keyboard must not size the place it is scaled to -->
    <div class="absolute inset-0 flex items-start justify-center">
      {#if app.layout}
        <div use:fit={(z) => (zoom = z)} class="place w-fit flex-none" class:off inert={off}>
          <Keyboard layout={app.layout} {caps} next={lit} {pulse} {named} map={map()} {space} {born} {wave} {playing} {counted} {only} {explained} bind:aim aimed={aimed()} plates={{ corner: corner && cornerKey, ...(keyed && { theme: themeKey, lang: langKey, guide: guideKey }), hand: hands ? hand : undefined }} />
        </div>
      {/if}
    </div>
  </div>
  <div class="strip @container" class:alone={off} class:bare={app.calm} class:invisible={!ready}>{@render strip(!keyed)}</div>
</div>

<style>
  /* as wide as its keys, and never too narrow for the strip, whose longest names are the Russian ones. The scale is 1
     until a keyboard is measured, in a narrow window too */
  .shell,
  .strip {
    width: max(var(--board-w) * 1px * var(--fit), 570px);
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
  .place :global(.board) {
    box-shadow: none; /* the case has it */
  }
  .strip {
    position: relative;
    isolation: isolate;
    flex: none;
    height: var(--strip);
  }
  /* with the keyboard hidden the strip stands on a tray of its own */
  .strip::before {
    content: "";
    position: absolute;
    z-index: -1;
    inset: calc(-1 * var(--strip-edge)) 0 0;
    border-radius: 16px;
    background: var(--tray);
    box-shadow: var(--board-shadow);
    opacity: 0;
    transition: opacity 0ms calc(180ms + var(--keys));
  }
  .strip.alone::before {
    opacity: 1;
    transition: opacity 180ms var(--ease);
  }
  /* a zoomed window is too short for the page: the strip stays in sight at its edge, over the keys below it */
  @media (max-width: 59.94em) and (min-height: 20em) {
    .strip {
      position: sticky;
      z-index: 1;
      bottom: 0;
    }
    /* what gets the focus is scrolled clear of the strip (scroll-padding, app.css), but not the strip's own controls */
    .strip :global(:is(a, button)) {
      scroll-margin-bottom: calc(-1 * (var(--strip) + 8px));
    }
    .strip:not(.alone)::before {
      inset: 0;
      border-radius: 0 0 var(--corner) var(--corner);
      box-shadow: none;
      opacity: 1;
      transition: opacity 180ms var(--ease);
    }
  }
  /* and where the keys do not fit over it either, it makes way for them while the user types */
  @media (max-width: 59.94em) and (min-height: 20em) and (max-height: 32.6em) {
    .strip:not(.alone) :global(header) {
      transition: opacity 120ms var(--ease);
    }
    .strip.bare:not(.alone)::before,
    .strip.bare:not(.alone) :global(header) {
      opacity: 0;
    }
  }
</style>
