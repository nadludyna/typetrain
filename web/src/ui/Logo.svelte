<script lang="ts" module>
  export const NAME = "typeTrain";
</script>

<script lang="ts">
  import KeyMark from "./KeyMark.svelte";
</script>

<!-- The logo: the name as the text to type is written, in its font, all in small letters, in the page's ink: white on
     the dark page, black on the light one. A phone, with no room for the name, shows a key instead. -->
<KeyMark class="hidden h-8 w-8 phone:block" />
<span class="font-mono text-[33px] leading-none tiny:text-[26px] font-semibold tracking-[-0.02em] whitespace-nowrap text-ink phone:hidden"
  >{NAME.toLowerCase()}</span
>
