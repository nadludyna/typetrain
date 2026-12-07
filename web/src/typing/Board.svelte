<script lang="ts">
  // The keyboard of a typing screen, at the bottom of the frame, the same on every screen. A phone has no keys to
  // show where they are.
  import { app } from "../core/state.svelte";
  import Keyboard from "./Keyboard.svelte";

  let {
    next = "",
    open = null,
    waiting = "",
    from = "",
    pulse = false,
  }: { next?: string; open?: Set<string> | null; waiting?: string; from?: string; pulse?: boolean } = $props();
</script>

{#if app.layout}
  <div class="mx-auto mt-auto w-fit max-md:hidden">
    <Keyboard layout={app.layout} {next} {open} {waiting} {from} {pulse} />
  </div>
{/if}
