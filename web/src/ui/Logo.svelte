<script lang="ts" module>
  export const NAME = "typeTrain";
  const SPLIT = NAME.indexOf("Train"); // the name's second word is the one that stands out
</script>

<script lang="ts">
  import KeyMark from "./KeyMark.svelte";

  /** word: always the name, never the key */
  let { word = false }: { word?: boolean } = $props();
</script>

<!-- The logo: the name in the font of the text to type. A narrow window has no room for it beside the modes and the
     buttons and shows a key instead. -->
{#if !word}<KeyMark class="hidden h-8 w-8 max-[819px]:block" />{/if}
<span class="font-mono text-[33px] leading-none font-semibold tracking-[-0.02em] whitespace-nowrap text-ink [[data-theme=light]_&]:text-faint {word ? '' : 'tiny:text-[26px] max-[819px]:hidden'}"
  >{NAME.slice(0, SPLIT).toLowerCase()}<span class="text-accent-text">{NAME.slice(SPLIT).toLowerCase()}</span></span
>
