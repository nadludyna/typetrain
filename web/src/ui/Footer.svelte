<script lang="ts">
  // The footer, from one end of the window to the other and quiet. Left: the typist's progress and what can be
  // done with it: save it to a file, load it from one, reset it. Right: the source code.
  import { T } from "../core/texts.svelte";
  import Data from "./Data.svelte";
  import Reset from "./Reset.svelte";
  import { tip } from "./tip";

  const GITHUB =
    "M12 2a10 10 0 0 0-3.2 19.5c.5.1.7-.2.7-.5v-1.7c-2.8.6-3.4-1.3-3.4-1.3-.5-1.2-1.1-1.5-1.1-1.5-.9-.6.1-.6.1-.6 1 .1 1.5 1 1.5 1 .9 1.5 2.3 1.1 2.9.8.1-.6.3-1.1.6-1.3-2.2-.3-4.6-1.1-4.6-5 0-1.1.4-2 1-2.7-.1-.3-.4-1.3.1-2.7 0 0 .8-.3 2.7 1a9.4 9.4 0 0 1 5 0c1.9-1.3 2.7-1 2.7-1 .5 1.4.2 2.4.1 2.7.6.7 1 1.6 1 2.7 0 3.9-2.4 4.7-4.6 5 .4.3.7.9.7 1.9v2.8c0 .3.2.6.7.5A10 10 0 0 0 12 2z";
</script>

<footer class="flex h-full w-full items-center justify-between max-[24rem]:[&_.tab]:px-0.75">
  <!-- the questions of both open over their buttons, from the footer's left end (App.svelte) -->
  <div class="flex items-center max-sm:-ml-2.5 max-[24rem]:-ml-0.75" role="group" aria-label={T.data.progress}>
    <span class="text-[13px] font-medium tracking-[0.01em] text-(--off) lowercase max-sm:hidden" aria-hidden="true">{T.data.progress}</span>
    <span class="mr-1.5 ml-3 h-3 w-px flex-none bg-(--ghost) max-sm:hidden" aria-hidden="true"></span>
    <Data />
    <Reset />
  </div>
  <a href="https://github.com/nadludyna/typetrain" target="_blank" rel="noreferrer" aria-label={T.page.github} class="tab quiet -mr-3.5 flex gap-2 max-sm:-mr-2 max-[24rem]:-mr-0.75" {@attach tip(() => T.page.github)}>
    <svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d={GITHUB} /></svg><span class="max-[27rem]:hidden" aria-hidden="true">github</span>
  </a>
</footer>
