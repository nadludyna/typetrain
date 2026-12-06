<script lang="ts">
  // A phone with no keyboard: nothing here can be typed, so the page is its name and what it needs, and
  // nothing else. A key pressed on a connected keyboard brings the page (core/phone.svelte.ts).
  import { T } from "../core/texts.svelte";
  import { NAME } from "../ui/Logo.svelte";

  const SPLIT = NAME.indexOf("Train");
</script>

<section class="flex w-full flex-col items-center gap-4 text-center">
  <h1 class="mb-4 font-mono text-[33px] leading-none font-semibold tracking-[-0.02em] text-ink"
    >{NAME.slice(0, SPLIT).toLowerCase()}<span class="text-accent [[data-theme=light]_&]:text-[#a98613]">{NAME.slice(SPLIT).toLowerCase()}</span></h1
  >
  <svg
    width="40"
    height="40"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="1.6"
    stroke-linecap="round"
    stroke-linejoin="round"
    class="text-accent-text"
    aria-hidden="true"
    ><rect x="2" y="6" width="20" height="12" rx="2" /><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10" /></svg
  >
  <p class="text-base font-medium text-ink">{T.phone}</p>
  <p class="text-sm text-sub">{T.phoneKey}</p>
</section>
