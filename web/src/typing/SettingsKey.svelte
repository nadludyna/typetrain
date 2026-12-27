<script lang="ts">
  // The space bar before a round (Typing.svelte), small, under the text where the board is hidden or too small to read. It
  // says what the settings of the round are, opens them and closes them. In a narrow window its words take a second line.
  import KeyButton from "../ui/KeyButton.svelte";
  import { HUE } from "../ui/hue";
  import { once } from "../ui/once";
  import { type Space, spaceName } from "./boardState.svelte";

  let { bar, on, close }: { bar: Space; /** the settings are on the board */ on: boolean; close: () => void } = $props();
</script>

<div class="min-w-0 font-mono text-[13px] max-sm:text-[12px]" style:width="calc({bar.label.length}ch + 50px)">
  <KeyButton small hue={HUE.practice} {on} hint={bar.tip} aria-label={spaceName({ ...bar, chips: undefined })} aria-keyshortcuts="Space" onclick={once(() => (on ? close : bar.pick)?.())}>
    <svg class="flex-none" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d={bar.sign} /></svg
    ><span class="text-left leading-[14px] font-medium text-balance wrap-anywhere">{bar.label}</span>
  </KeyButton>
</div>
