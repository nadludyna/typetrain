<script lang="ts">
  // The key in the board's top left corner, left of Q: Tab, where a real keyboard has it, or Esc in its place. It stands
  // small under the text while the keyboard is hidden. Tab's sign is the arrow that says "again" everywhere, laid as a loop
  // of track with the train as its head: a round is once more round the loop, and pointed at, the train goes. Tab does not
  // go to the controls here, so its tip says what does.
  import KeyButton from "../ui/KeyButton.svelte";
  import { T } from "../core/texts.svelte";
  import type { Corner } from "./boardState.svelte";

  let { key, name, press, small = false }: Corner & { small?: boolean } = $props();

  const BACK = "M20 12H4.5M11 5.5 4.5 12l6.5 6.5";
  const size = $derived(small ? 18 : 27);
</script>

<KeyButton strong={key === "esc"} {small} hint={key === "tab" ? `${name}. ${T.name.controls}` : name} aria-label="{key}: {name}" aria-keyshortcuts={key === "tab" ? "Tab" : "Escape"} onclick={press}>
  {#if key === "tab"}
    <svg class="loop" width={size} height={size} viewBox="0 0 28 28" fill="none" aria-hidden="true">
      <circle class="track" cx="14" cy="14" r="10" pathLength="60" stroke-width="4" stroke-dasharray="1 2" />
      <!-- three cars and the engine, whose nose is the arrow's head -->
      <path class="train" d="M14 24A10 10 0 0 1 14 4" pathLength="32" stroke-width="4.6" stroke-dasharray="9.6 1.6" />
      <path class="nose" d="M13.5 -1.2 21.5 4 13.5 9.2z" />
    </svg>
  {:else}
    <svg width={small ? 15 : 19} height={small ? 15 : 19} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width={small ? 2.2 : 1.8} stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"
      ><path d={BACK} /></svg
    >
  {/if}<span class="font-mono text-[13px] font-medium {small ? 'leading-[14px]' : 'leading-none'}" aria-hidden="true">{key}</span>
</KeyButton>

<style>
  .loop {
    overflow: visible;
  }
  .track {
    stroke: var(--sleeper);
  }
  .train {
    stroke: var(--accent-line);
  }
  .nose {
    fill: var(--accent-line);
  }
  :global(button:hover) > :global(*) .loop {
    rotate: 360deg;
    transition: rotate 900ms var(--ease); /* on the way there only: a train does not run back */
  }
</style>
