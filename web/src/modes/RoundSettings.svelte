<script lang="ts">
  // The settings of a round on the other side of the keys (roundSettings.ts), over the text it changes. A press of a key or
  // a click picks what is on it. Space, Enter and Esc turn the board back to its letters, as does the space bar.
  import { keys } from "../core/route.svelte";
  import { T } from "../core/texts.svelte";
  import { board, Layer } from "../typing/boardState.svelte";
  import { goalPage, settingCaps } from "./roundSettings";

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
    corner: { key: "esc", name: T.stats.back, press: close },
    space: { label: T.settings.done, sign: DONE, pick: close },
    help: false,
  }));

  // By the place of the key, not by its letter: the letters are on the other side, and another layout has others there
  const SIGNS: Record<string, string> = { Semicolon: ";", Comma: ",", Period: ".", Slash: "/" };
  keys((e) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    // the next round is asked for: the settings are done, and the page gets the key
    if (e.key === "Tab") return close();
    if (e.key === " " || e.key === "Enter" || e.key === "Escape") {
      e.preventDefault();
      if (!e.repeat) close();
      return;
    }
    const key = SIGNS[e.code] ?? e.code.replace(/^Key/, "").toLowerCase();
    const cap = caps[key];
    if (!cap) return;
    e.preventDefault(); // the text under the settings does not get it
    if (cap.pick && !e.repeat) {
      cap.pick();
      said = (caps[key]?.side === cap.side && caps[key]?.name) || (cap.name ?? ""); // the light's key says what it is now
    }
  });
</script>

<span class="sr-only" aria-live="polite">{said}</span>
