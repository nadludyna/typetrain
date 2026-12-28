<script lang="ts">
  // The space bar before a round (Typing.svelte), small, under the text where the board is hidden. It says what the
  // settings of the round are, opens them and closes them. In a narrow window its words take a second line.
  import KeyButton from "../ui/KeyButton.svelte";
  import { once } from "../ui/once";
  import { settled, type Space, spaceName, VIEW_MS } from "./boardState.svelte";

  let { bar, on, close }: { bar: Space; /** the settings are on the board */ on: boolean; close: () => void } = $props();
  const lit = settled(() => on, VIEW_MS); // yellow as a whole, so it changes as rarely as the board
</script>

<div class="min-w-0 font-mono text-[13px] max-sm:text-[12px]" style:width="calc({`${bar.title}  ${bar.label}`.length}ch + 50px)">
  <KeyButton small on={lit()} hint={bar.tip} aria-label={spaceName(bar)} aria-keyshortcuts="Space" onclick={once(() => (on ? close : bar.pick)?.())}>
    <svg class="flex-none" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d={bar.sign} /></svg
    ><span class="text-left leading-[14px] font-medium text-balance wrap-anywhere"><b class="font-semibold {lit() ? '' : 'text-ink'}">{bar.title}</b>{" "}{bar.label}</span>
  </KeyButton>
</div>
