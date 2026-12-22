<script lang="ts">
  // The settings of a round on the other side of the keys (roundSettings.ts), over the text it changes. A press of a key or
  // a click picks what is on it. Space, Enter and Esc turn the board back to its letters, as does the space bar.
  import { keys } from "../core/route.svelte";
  import { T } from "../core/texts.svelte";
  import { board, Layer } from "../typing/boardState.svelte";
  import { goalPage, recommended, settingCaps } from "./roundSettings";

  let { close }: { close: () => void } = $props();

  const DONE = "M5 12.5l4.5 4.5L19 7.5";
  let page = $state(goalPage());
  let said = $state(""); // for a screen reader: what opened, then what was picked
  $effect(() => {
    said = T.settings.open;
  });
  const caps = $derived(settingCaps(page, (to) => (page = to)));

  board(Layer.card, () => ({
    caps,
    next: recommended(page),
    corner: { key: "esc", name: T.stats.back, press: close },
    space: { label: T.settings.done, sign: DONE, pick: close },
    help: false,
  }));

  // By the place of the key, not by its letter: the letters are on the other side, and another layout has others there
  const SIGNS: Record<string, string> = { Semicolon: ";", Comma: ",", Period: ".", Slash: "/" };
  keys((e) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return false;
    // the next round is asked for, or what stands over this one: the settings are done, and the page gets the key
    if (e.key === "Tab") {
      close();
      return false;
    }
    if (e.key === " " || e.key === "Enter" || e.key === "Escape") {
      e.preventDefault();
      if (!e.repeat) close();
      return true;
    }
    const cap = caps[SIGNS[e.code] ?? e.code.replace(/^Key/, "").toLowerCase()];
    if (!cap) return false;
    if (cap.pick && !e.repeat) {
      cap.pick();
      said = cap.name ?? "";
    }
    return true;
  });
</script>

<span class="sr-only" aria-live="polite">{said}</span>
