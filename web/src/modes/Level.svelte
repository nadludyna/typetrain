<script lang="ts">
  // The line under Learn's text: only what the round waits for. The keyboard shows the letters.
  import { fingerOf } from "../core/keys";
  import { T } from "../core/texts.svelte";
  import type { LineProps } from "./result";

  let { news, opened }: LineProps = $props();
</script>

<!-- as high as Reinforce's line, so the text has one place in both modes -->
<div class="flex h-(--line-room) items-center pt-(--line-down) text-[16px] font-medium text-balance text-sub">
  <!-- on the board the new key comes up; this is for a screen reader -->
  <span class="sr-only" aria-live="polite">{opened ? `${T.letter.newTitle}: ${opened.toUpperCase()}. ${T.letter.by(fingerOf(opened))}.` : ""}</span>
  <p aria-live="polite" data-news>{#if news}<span class="appear">{news.text}</span>{/if}</p>
</div>
