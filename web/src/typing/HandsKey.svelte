<script lang="ts">
  // The key that shows or hides the fingertips on the keyboard (Fingers.svelte), left of the hide-keyboard key on the
  // bottom row.
  import { fingerOf } from "../core/keys";
  import { app } from "../core/state.svelte";
  import { T } from "../core/texts.svelte";
  import KeyButton from "../ui/KeyButton.svelte";
  import { once } from "../ui/once";

  let { shown, press }: { /** the fingertips are on the board */ shown: boolean; press: () => void } = $props();
  const HOME = ["a", "s", "d", "f"]; // a hand
  const does = $derived(shown ? T.hands.hide : T.hands.show);
</script>

<KeyButton hint={{ text: does, keys: "alt h" }} aria-label={does} aria-pressed={shown} aria-keyshortcuts="Alt+H" onclick={once(press)}>
  <!-- the fingertips themselves, as they lie on the keys: in their colours while they are there, empty while they are not -->
  <span class={["tips", { shown }]} aria-hidden="true">{#each HOME as ch (ch)}<i class="hue" style:--c={app.layout?.fingers[fingerOf(ch)]?.color}></i>{/each}</span>
</KeyButton>

<style>
  .tips {
    display: flex;
    gap: 6px;
  }
  i {
    width: 12px;
    height: 12px;
    border: 2px solid currentColor;
    border-radius: 50%;
  }
  .shown i {
    border-color: var(--lit-face);
    background: var(--lit-face);
  }
  @media (forced-colors: active) {
    .shown i {
      forced-color-adjust: none;
      border-color: CanvasText;
      background: CanvasText;
    }
  }
</style>
