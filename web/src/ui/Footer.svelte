<script lang="ts">
  // The footer, quiet: the source code on the left, the keys that switch the modes in the centre, under the modes
  // themselves, and the reset on the right.
  import { SCREENS } from "../core/state.svelte";
  import { T } from "../core/texts";
  import Reset from "./Reset.svelte";
  import { tip } from "./tip";

  const GITHUB =
    "M12 2a10 10 0 0 0-3.2 19.5c.5.1.7-.2.7-.5v-1.7c-2.8.6-3.4-1.3-3.4-1.3-.5-1.2-1.1-1.5-1.1-1.5-.9-.6.1-.6.1-.6 1 .1 1.5 1 1.5 1 .9 1.5 2.3 1.1 2.9.8.1-.6.3-1.1.6-1.3-2.2-.3-4.6-1.1-4.6-5 0-1.1.4-2 1-2.7-.1-.3-.4-1.3.1-2.7 0 0 .8-.3 2.7 1a9.4 9.4 0 0 1 5 0c1.9-1.3 2.7-1 2.7-1 .5 1.4.2 2.4.1 2.7.6.7 1 1.6 1 2.7 0 3.9-2.4 4.7-4.6 5 .4.3.7.9.7 1.9v2.8c0 .3.2.6.7.5A10 10 0 0 0 12 2z";

  let { modes }: { /** false for the first visit's question, whose answers have the keys 1, 2 and 3 */ modes: boolean } = $props();
</script>

<footer class="grid h-full w-full grid-cols-[1fr_auto_1fr] items-center">
  <a href="https://github.com/nadludyna/typetrain" target="_blank" rel="noreferrer" class="tab quiet -ml-2.5 flex gap-1.5 justify-self-start px-2.5 portrait:max-[24rem]:-ml-0.75" aria-label={T.page.github} {@attach tip(() => T.page.github)}>
    <svg class="opacity-85" width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d={GITHUB} /></svg><span aria-hidden="true">GitHub</span>
  </a>
  <!-- the buttons of the modes say their keys to a screen reader themselves -->
  <p class="switch col-start-2" aria-hidden="true">
    {#if modes}<kbd class="kbd">Alt</kbd>{#each SCREENS as id, i (id)}<kbd class="kbd">{i + 1}</kbd>{/each}<span>{T.page.switch}</span>{/if}
  </p>
  <div class="col-start-3 justify-self-end"><Reset /></div>
</footer>

<style>
  .switch {
    display: flex;
    align-items: center;
    gap: 5px;
    color: var(--sub);
    font-size: 15px;
    font-weight: 500;
    white-space: nowrap;
  }
  .switch span {
    margin-left: 5px;
  }
  .switch kbd {
    color: var(--ink);
  }
  /* no room beside the reset */
  @media (max-width: 39.99em) {
    .switch {
      display: none;
    }
  }
</style>
