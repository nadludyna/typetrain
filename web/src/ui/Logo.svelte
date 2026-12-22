<script lang="ts" module>
  export const NAME = "typeTrain";
  const SPLIT = NAME.indexOf("Train"); // the name's second word is the one that stands out
</script>

<script lang="ts">
  // The logo: the name in the font of the text to type.
  let { class: size }: { /** the size of its letters */ class: string } = $props();
</script>

<span class="font-mono leading-none font-semibold tracking-[-0.02em] whitespace-nowrap text-ink [[data-theme=light]_&]:text-faint {size}"
  >{NAME.slice(0, SPLIT).toLowerCase()}<span class="text-accent-text">{NAME.slice(SPLIT).toLowerCase()}</span></span
>
