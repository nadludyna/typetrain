<script lang="ts">
  // The footer, quiet: on the left what is done to the progress, the reset, and on the right the button that hides the
  // keyboard or shows it again. It stays in its place whether the keyboard is there or not; its arrow says which way it goes.
  import { app, type Mode } from "../core/state.svelte";
  import { T } from "../core/texts.svelte";
  import { keysHidden } from "../typing/boardState.svelte";
  import { once } from "./once";
  import Reset from "./Reset.svelte";
  import { tip } from "./tip";

  let { mode }: { /** the mode on the screen; null where the keyboard is not the typist's to hide */ mode: Mode | null } = $props();
  const shown = $derived(!keysHidden()); // as the page shows it, which changes twice a second at most
  const does = $derived(shown ? T.keyboard.hide : T.keyboard.show);
</script>

<footer class="flex h-full w-full items-center">
  <Reset />
  {#if mode}
    <button type="button" class="tab quiet -mr-2.5 ml-auto flex gap-2 px-2.5 portrait:max-[24rem]:-mr-0.75" aria-label={does} aria-keyshortcuts="Alt+K" {@attach tip(() => ({ text: does, keys: "alt k" }))} onclick={once(() => app.toggleKeyboard(mode))}>
      <svg width="24" height="16" viewBox="0 0 24 16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"
        ><rect x="1" y="1.2" width="22" height="13.6" rx="3" /><path d="M5.5 5.6h.01M9.8 5.6h.01M14.2 5.6h.01M18.5 5.6h.01M8 10.6h8" stroke-width="2" /></svg
      ><svg class={["arrow", { up: !shown }]} width="12" height="7" viewBox="0 0 12 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"
        ><path d="M1.5 1.2 6 5.6 10.5 1.2" /></svg
      >
    </button>
  {/if}
</footer>

<style>
  .arrow {
    transition: rotate 240ms var(--ease);
  }
  .up {
    rotate: 180deg;
  }
</style>
