<script lang="ts" module>
  export const NAME = "typeTrain";
  const SPLIT = NAME.indexOf("Train"); // the name's second word wears the accent
</script>

<script lang="ts">
  import KeyMark from "./KeyMark.svelte";
</script>

<!-- The logo: a key (the home row's bump on it) and the name beside it, in the interface's font, bold, as heavy
     as the key; its train in the accent, as the key is (on paper the shade the Basics tab wears, which reads there
     and is still yellow). The name's letters stand a little under the middle of their line: it is lifted to the key's. -->
<KeyMark class="h-11 w-11 max-md:h-8 max-md:w-8" />
<span class="-mt-[3px] font-ui text-[35px] leading-none font-bold tracking-[-0.035em] whitespace-nowrap text-ink max-md:hidden"
  >{NAME.slice(0, SPLIT)}<span class="text-accent [[data-theme=light]_&]:text-[#a98613]">{NAME.slice(SPLIT)}</span></span
>
