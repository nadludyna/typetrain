<script lang="ts">
  // The keyboard of a typing screen, at the bottom of the frame, the same on every screen: as big as the frame lets it
  // be under the room every screen keeps for the text and the rail over it (app.css, --above), within bounds. So it
  // stands at one size and in one place on a round, its cards and Basics, and the text is what grows with the
  // browser's zoom: the keyboard makes way. A phone has no keys to show where they are.
  import { app } from "../core/state.svelte";
  import { fit } from "../ui/fit";
  import Hands from "./Hands.svelte";
  import Keyboard from "./Keyboard.svelte";

  let {
    next = "",
    open = null,
    from = "",
    pulse = false,
  }: { next?: string; open?: Set<string> | null; from?: string; pulse?: boolean } = $props();

  let probe: HTMLElement | undefined = $state();
  // the finger that types the next key, as the layout names it
  const finger = $derived(app.layout?.rows.flat().find((k) => k.char === next)?.finger ?? "");

  /** room: the frame under the room kept for the text, in the screen's pixels (the page round it may be zoomed); as
   * wide as the column the frame stands in, so the hands may stand out past the text's edges, as wide as the window */
  function room(frame: Element, above: HTMLElement) {
    const column = frame.parentElement ?? frame;
    return {
      box: () => {
        const f = frame.getBoundingClientRect();
        return { width: column.getBoundingClientRect().width, height: Math.max(0, f.height - above.getBoundingClientRect().height) };
      },
      from: [frame, column, above],
    };
  }
</script>

{#if app.layout}
  <div class="relative mt-auto flex w-full flex-none justify-center phone:hidden" data-board>
    <!-- the room kept over the keyboard, measured where its numbers are resolved: in this frame, at its zoom -->
    <span bind:this={probe} aria-hidden="true" class="pointer-events-none invisible absolute top-0 left-0 h-(--above) w-0"></span>
    {#if probe}
      {@const frame = probe.closest("[data-frame]")}
      {#if frame}
        <div use:fit={room(frame, probe)} class="flex w-fit flex-none items-center gap-7">
          <div class="w-[136px] flex-none"><Hands layout={app.layout} {finger} side="left" /></div>
          <Keyboard layout={app.layout} {next} {open} {from} {pulse} />
          <div class="w-[136px] flex-none"><Hands layout={app.layout} {finger} side="right" /></div>
        </div>
      {/if}
    {/if}
  </div>
{/if}
