<script module lang="ts">
  import { T } from "../core/texts";

  /** What a message is about, as a sign on a small key: red for what is wrong, blue for what was done, grey for what is
   * only good to know. */
  interface Sign {
    tone?: "wrong" | "done";
    path: string;
  }
  const BIN: Sign = { path: "M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" };
  const WRONG: Sign = { tone: "wrong", path: "M12 5v9M12 19v.1" };
  const SIGNS: Record<string, Sign> = {
    // the sign on the key itself
    [T.warn.caps]: { tone: "wrong", path: "M12 3.5l7.5 8.5H15v4H9v-4H4.5zM9 20.5h6" },
    // no signal
    [T.save.failed]: {
      path: "M3 3l18 18M8.6 16.4a5 5 0 0 1 6.8 0M5.2 12.9a10 10 0 0 1 5-2.7M16.6 11.3a10 10 0 0 1 2.2 1.6M2.2 9a15 15 0 0 1 4-2.6M10.7 5.1A15 15 0 0 1 21.8 9M12 20v.1",
    },
    [T.save.done]: { tone: "done", path: "M5 12.5l4.5 4.5L19 7.5" },
    [T.save.refused]: { tone: "wrong", path: "M6 6l12 12M18 6L6 18" },
    // a window of the browser that keeps nothing
    [T.save.notKept]: { tone: "wrong", path: "M3.5 5h17v14h-17zM3.5 9.5h17M10 12.5l4 4M14 12.5l-4 4" },
    // a server
    [T.server]: { tone: "wrong", path: "M4 4.5h16v6H4zM4 13.5h16v6H4zM8 7.5v.1M8 16.5v.1" },
    // from the start
    [T.session.new]: { path: "M4.5 12a7.5 7.5 0 1 0 2.3-5.4L4.5 9M4.5 4.5V9H9" },
    [T.data.erased.learn]: BIN,
    [T.data.erased.practice]: BIN,
    [T.data.erased.all]: BIN,
    // a keyboard
    [T.phone]: { path: "M2.5 6h19v12h-19zM7 10v.1M12 10v.1M17 10v.1M8 14h8" },
  };
</script>

<script lang="ts">
  // The page's message. It is a part of the header, in the letters of the path whose place it takes (ui/Header.svelte), and
  // covers nothing. What it is about is seen before it is read, by the sign on its key.
  import { quintOut } from "svelte/easing";
  import { fade, fly } from "svelte/transition";
  import { ms } from "../core/motion";
  import { dropSeen, toasts } from "./messages.svelte";

  const shown = $derived(toasts.at(-1));
  const sign = $derived(SIGNS[shown?.text ?? ""] ?? WRONG);
</script>

<svelte:window onkeydowncapture={dropSeen} onpointerdowncapture={dropSeen} />

<div class="place" aria-live="polite" data-toasts>
  {#key shown?.id}
    {#if shown}
      <p class="toast" in:fly={{ y: -8, duration: ms(200), easing: quintOut }} out:fade={{ duration: ms(80) }}>
        <svg class={sign.tone} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d={sign.path} /></svg>
        <span>{shown.text}</span>
      </p>
    {/if}
  {/key}
</div>

<style>
  .place {
    display: grid;
    place-items: center;
  }
  .toast {
    grid-area: 1 / 1;
    visibility: visible; /* also while the page is not there: the server may be the reason */
    display: flex;
    align-items: center;
    gap: 12px;
    color: var(--ink);
    font-size: var(--say);
    font-weight: 600;
    line-height: 24px;
    text-wrap: balance;
  }
  /* a key, as on the board: a face and its side */
  svg {
    --on: var(--sub);
    width: 32px;
    height: 32px;
    flex: none;
    padding: 6px;
    border-radius: 8px;
    background: color-mix(in oklab, var(--on) 18%, var(--paper));
    box-shadow: 0 3px 0 color-mix(in oklab, var(--on) 36%, var(--paper));
    color: var(--on);
    translate: 0 -1px;
  }
  .wrong {
    --on: var(--bad);
  }
  .done {
    --on: var(--good-round);
  }
  @media (max-height: 36em) and (orientation: landscape) {
    .toast {
      font-size: var(--note);
    }
    svg {
      width: 28px;
      height: 28px;
      padding: 5px;
    }
  }
  @media (max-width: 47.94em) {
    .toast {
      gap: 10px;
      font-size: var(--note);
      line-height: 18px;
    }
    svg {
      width: 28px;
      height: 28px;
      padding: 5px;
    }
  }
  @media (forced-colors: active) {
    svg {
      outline: 1px solid CanvasText;
    }
  }
</style>
