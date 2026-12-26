<script lang="ts">
  // The footer: on the left how the site teaches (screens/Guide.svelte) and its source, on the right the language and the
  // theme. Its ends are at the board's: the controls reach out by the room around their signs.
  import { app } from "../core/state.svelte";
  import { T } from "../core/texts.svelte";
  import { once } from "./once";
  import SiteControl from "./SiteControl.svelte";
  import { tip } from "./tip";

  const GITHUB =
    "M12 2a10 10 0 0 0-3.2 19.5c.5.1.7-.2.7-.5v-1.7c-2.8.6-3.4-1.3-3.4-1.3-.5-1.2-1.1-1.5-1.1-1.5-.9-.6.1-.6.1-.6 1 .1 1.5 1 1.5 1 .9 1.5 2.3 1.1 2.9.8.1-.6.3-1.1.6-1.3-2.2-.3-4.6-1.1-4.6-5 0-1.1.4-2 1-2.7-.1-.3-.4-1.3.1-2.7 0 0 .8-.3 2.7 1a9.4 9.4 0 0 1 5 0c1.9-1.3 2.7-1 2.7-1 .5 1.4.2 2.4.1 2.7.6.7 1 1.6 1 2.7 0 3.9-2.4 4.7-4.6 5 .4.3.7.9.7 1.9v2.8c0 .3.2.6.7.5A10 10 0 0 0 12 2z";
  const LINK = "flex h-[30px] items-center gap-2 rounded-lg px-2.5 text-[14px] font-medium whitespace-nowrap lowercase";

  let { guide }: {
    /** the guide is on the screen */
    guide: boolean;
  } = $props();
</script>

<!-- pb: the open guide's key has its side under it, which is not counted in its place -->
<footer class="flex h-full w-full items-center justify-between pb-1">
  <div class="flex items-center gap-2">
    <button type="button" class="hue {LINK} {guide ? 'chosen' : 'keyed'}" aria-pressed={guide} use:tip={T.guide.tip} onclick={once(() => app.toggle("guide"))}>{T.guide.open}</button>
    <a href="https://github.com/nadludyna/typetrain" target="_blank" rel="noreferrer" aria-label={T.page.github} class="{LINK} ctl text-faint" use:tip={T.page.github}>
      <svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d={GITHUB} /></svg><span class="max-[24rem]:hidden" aria-hidden="true">github</span>
    </a>
  </div>
  <div class="-mr-2 flex items-center gap-1"><SiteControl of="lang" /><SiteControl of="theme" /></div>
</footer>
