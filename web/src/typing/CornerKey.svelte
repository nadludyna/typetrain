<script lang="ts">
  // The key in the board's top left corner, left of Q: Tab, where a real keyboard has it, or Esc in its place. It stands
  // small under the text while the keyboard is hidden. Tab does not go to the controls here, so its tip says what does.
  import KeyButton from "../ui/KeyButton.svelte";
  import { T } from "../core/texts.svelte";
  import type { Corner } from "./boardState.svelte";

  let { key, name, press, small = false }: Corner & { small?: boolean } = $props();

  const AGAIN = "M20 11a8 8 0 1 0-2.3 6.2M20 5v6h-6";
  const BACK = "M20 12H4.5M11 5.5 4.5 12l6.5 6.5";
</script>

<KeyButton strong={key === "esc"} {small} hint={key === "tab" ? `${name}. ${T.name.controls}` : name} aria-label="{key}: {name}" aria-keyshortcuts={key === "tab" ? "Tab" : "Escape"} onclick={press}>
  <svg width={small ? 15 : 19} height={small ? 15 : 19} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width={small ? 2.2 : 1.8} stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"
    ><path d={key === "tab" ? AGAIN : BACK} /></svg
  ><span class="font-mono text-[13px] font-medium {small ? 'leading-[14px]' : 'leading-none'}" aria-hidden="true">{key}</span>
</KeyButton>
