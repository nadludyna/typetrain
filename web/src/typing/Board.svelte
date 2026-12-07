<script lang="ts">
  // The keyboard of a typing screen, at the bottom of the frame, the same on every screen. In Basics a hand lies
  // on it: there it is the lesson. A phone has no keys to show where they are. The board is drawn a little
  // smaller than its size, so the text over it has the room.
  import { app } from "../core/state.svelte";
  import HandsOnKeys from "../ui/HandsOnKeys.svelte";
  import Keyboard from "./Keyboard.svelte";

  let {
    next = "",
    open = null,
    waiting = "",
    target = next,
    lesson = false,
  }: { next?: string; open?: Set<string> | null; waiting?: string; target?: string; lesson?: boolean } = $props();

  const SMALLER = 0.82;
  let board = $state<HTMLElement>();
</script>

{#if app.layout}
  <div bind:this={board} class="relative mx-auto mt-auto w-fit max-md:hidden">
    <div style:zoom={SMALLER}>
      <Keyboard layout={app.layout} {next} {open} {waiting} />
    </div>
    {#if lesson}<HandsOnKeys {board} {target} />{/if}
  </div>
{/if}
