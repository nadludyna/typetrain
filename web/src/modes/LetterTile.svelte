<script lang="ts">
  // A letter of Learn's road as a tile: an open one in its finger's colour,
  // the next one in a dashed outline (as its key is on the keyboard), a later one quiet. The place it stands in gives
  // its size, so the same tile fits a row of letters and a line of text.
  import { deep, fingerColor } from "../core/keys";

  let {
    char,
    state,
    about,
    class: size,
  }: { char: string; state: "open" | "next" | "later"; /** about: what the page's tooltip says of it */
    about?: string; class: string } = $props();
  import { tip } from "../ui/tip";
</script>

<span
  class="place-items-center font-mono font-semibold uppercase {state === 'open'
    ? 'text-[#f5f5f7] [text-shadow:0_1px_1px_rgb(0_0_0/.35)]'
    : state === 'next'
      ? 'text-accent-text outline-[1.5px] -outline-offset-[1.5px] outline-current outline-dashed'
      : 'text-muted shadow-[inset_0_0_0_1px_var(--line)]'} {size}"
  style:background={state === "open" ? deep(fingerColor(char)) : undefined}
  use:tip={about}>{char}</span
>
