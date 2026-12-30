<script lang="ts">
  // The key that shows or hides the fingertips on the keyboard (Fingers.svelte), left of the hide-keyboard key on the
  // bottom row.
  import { T } from "../core/texts.svelte";
  import KeyButton from "../ui/KeyButton.svelte";
  import { once } from "../ui/once";

  let { shown, press }: { /** the fingertips are on the board */ shown: boolean; press: () => void } = $props();
  const does = $derived(shown ? T.hands.hide : T.hands.show);
</script>

<KeyButton strong={shown} hint={{ text: does, keys: "alt h" }} aria-label={does} aria-pressed={shown} aria-keyshortcuts="Alt+H" onclick={once(press)}>
  <span class="text-[17px] leading-none font-medium">{T.hands.name}</span>
</KeyButton>
