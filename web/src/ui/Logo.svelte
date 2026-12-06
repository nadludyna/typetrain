<script lang="ts" module>
  export const NAME = "typeTrain";
  const SPLIT = NAME.indexOf("Train"); // the name's second word wears the accent
</script>

<script lang="ts">
  import { T } from "../core/texts.svelte";
  import Engine from "./Engine.svelte";

  const words = $derived(T.idea.split(" "));

  // spread sets the motto's letters apart (or closer) so its line is exactly as wide as the name over it, in
  // every language: the two read as one block. Measured again when the motto changes and when the fonts are in.
  function spread(node: HTMLElement, _text: string) {
    const name = node.previousElementSibling;
    const fit = () => {
      node.style.letterSpacing = "0";
      const letters = (node.textContent ?? "").length;
      if (!(name instanceof HTMLElement) || letters < 2 || !node.offsetWidth) return;
      const by = (name.offsetWidth - node.offsetWidth) / (letters - 1);
      node.style.letterSpacing = `${by}px`;
      node.style.marginRight = `${-by}px`; // the gap after the last letter is not part of the line
    };
    fit();
    void document.fonts.ready.then(fit);
    return { update: () => queueMicrotask(fit) };
  }
</script>

<!-- The logo, one block: a steam engine whose cab is a key (the home row's bump on it), as tall as the two lines
     beside it; the name in the typing text's font, its train in the accent, as the engine is (on paper the shade the Basics tab wears, which reads there and is still yellow); under it the site's
     motto, called out like a platform announcement, as wide as the name, its one bright word in ink. -->
<Engine class="h-11 w-[52px] max-md:h-8 max-md:w-[38px]" />
<span class="flex h-11 flex-col items-start justify-between max-md:hidden">
  <span class="font-mono text-[32px] leading-[25px] font-semibold tracking-[-0.04em] whitespace-nowrap text-ink"
    >{NAME.slice(0, SPLIT)}<span class="text-accent [[data-theme=light]_&]:text-[#a98613]">{NAME.slice(SPLIT)}</span></span
  >
  <span class="font-mono text-[11px] leading-none whitespace-nowrap text-sub uppercase" use:spread={T.idea}
    >{#each words as w, i (i)}{#if i}{" "}{/if}<span class={i === T.ideaBright ? "text-ink" : ""}>{w}</span>{/each}</span
  >
</span>
