<script lang="ts" module>
  export const NAME = "typeTrain";
  const SPLIT = NAME.indexOf("Train"); // the name's second word wears the accent
</script>

<script lang="ts">
  import KeyMark from "./KeyMark.svelte";
</script>

<!-- The logo: the name as the text to type is written, in its font, all in small letters, its train in the accent
     (on paper the shade the Basics tab wears, which reads there and is still yellow). A phone, with no room for the
     name, shows a key instead. -->
<KeyMark class="h-8 w-8 md:hidden" />
<span class="font-mono text-[33px] leading-none font-semibold tracking-[-0.02em] whitespace-nowrap text-ink max-md:hidden"
  >{NAME.slice(0, SPLIT).toLowerCase()}<span class="text-accent [[data-theme=light]_&]:text-[#a98613]">{NAME.slice(SPLIT).toLowerCase()}</span></span
>
