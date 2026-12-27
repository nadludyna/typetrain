<script lang="ts">
  // The way back from what is open over a round, where a real keyboard has Esc nearby: the board's top left corner.
  import KeyButton from "../ui/KeyButton.svelte";
  import { T } from "../core/texts.svelte";

  let { press }: { press: () => void } = $props();
</script>

<KeyButton strong hint={T.stats.back} aria-label="esc: {T.stats.back}" aria-keyshortcuts="Escape" onclick={press}>
  <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"
    ><path d="M20 12H4.5M11 5.5 4.5 12l6.5 6.5" /></svg
  ><span class="font-mono text-[14px] leading-none font-medium" aria-hidden="true">esc</span>
</KeyButton>
