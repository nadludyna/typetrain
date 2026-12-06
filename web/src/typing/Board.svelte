<script lang="ts">
  // The keyboard of a typing screen with the hand on it, at the bottom of the
  // frame, the same on every screen. In Basics the hand is the lesson and
  // always lies there; in Learn the settings decide; Reinforce, typed by those who know their fingers, has none.
  // A phone has no keys to show where they are. The board is drawn a little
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
    hand = true,
  }: { next?: string; open?: Set<string> | null; waiting?: string; target?: string; lesson?: boolean; hand?: boolean } = $props();

  const SMALLER = 0.82;
  let board = $state<HTMLElement>();
</script>

{#if app.layout}
  <div bind:this={board} class="relative mx-auto mt-auto w-fit max-md:hidden">
    <div style:zoom={SMALLER}>
      <Keyboard layout={app.layout} {next} {open} {waiting} bare={!lesson && !app.colors} />
    </div>
    {#if lesson || (hand && app.hands)}<HandsOnKeys {board} {target} />{/if}
  </div>
{/if}
