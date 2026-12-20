<script lang="ts" module>
  export const NAME = "typeTrain";
  const SPLIT = NAME.indexOf("Train"); // the name's second word wears the accent
</script>

<script lang="ts">
  import KeyMark from "./KeyMark.svelte";
</script>

<!-- The logo: the name as the text to type is written, in its font, all in small letters: type in the page's ink, train
     in the accent (on paper a deeper yellow, which reads there and is still yellow). A narrow window or a phone, with no
     room for the name beside the modes and the buttons, shows a key instead. -->
<KeyMark class="hidden h-8 w-8 max-md:block phone:block" />
<span class="font-mono text-[33px] leading-none tiny:text-[26px] font-semibold tracking-[-0.02em] whitespace-nowrap text-ink max-md:hidden phone:hidden"
  >{NAME.slice(0, SPLIT).toLowerCase()}<span class="text-accent [[data-theme=light]_&]:text-[#9e7d10]">{NAME.slice(SPLIT).toLowerCase()}</span></span
>
