<script lang="ts">
  // The whole page of a phone without a keyboard: the board, as a picture of what the site is, and what is needed to
  // use it. A key pressed on a connected keyboard opens the site (core/phone.svelte.ts).
  import { app } from "../core/state.svelte";
  import { T } from "../core/texts.svelte";
  import { fullCaps } from "../typing/caps";
  import Keyboard, { PITCH } from "../typing/Keyboard.svelte";
  import { fit } from "../ui/fit";
  import Name from "../ui/Name.svelte";

  const letters = $derived((app.layout?.rows ?? []).flat().map((k) => k.char).filter((c) => /[a-z]/.test(c)));
</script>

<section class="flex w-full max-w-[420px] flex-col items-center gap-9 py-6 text-center [zoom:var(--font-scale)] [@media(max-height:39.99em)]:gap-5 [@media(max-height:39.99em)]:py-3">
  <h1><Name class="h-[42px]" /></h1>
  <!-- absolute: the keyboard must not size the place it is scaled to -->
  <div class="relative aspect-[var(--board-w)/var(--board-h)] w-full" inert aria-hidden="true"><div class="absolute inset-0 flex justify-center">
    {#if app.layout}<div {@attach fit({ pitch: PITCH })} class="appear w-fit flex-none"><Keyboard layout={app.layout} caps={fullCaps(letters)} /></div>{/if}
  </div></div>
  <div class="flex flex-col gap-3">
    <p class="text-lg leading-normal font-medium text-balance text-ink">{T.phone}</p>
    <p class="text-[15px] leading-normal font-medium text-balance text-sub">{T.phoneKey}</p>
  </div>
</section>
