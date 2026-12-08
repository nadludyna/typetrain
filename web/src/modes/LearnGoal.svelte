<script lang="ts">
  // Under Learn's text until a round's first key: the letter the rounds lean on, how far it is, the mark it needs and
  // the letter it opens there. The rail's ring shows the same; this says it in numbers, for one who does not know yet
  // what the ring means.
  import { fingerColor } from "../core/keys";
  import { app } from "../core/state.svelte";
  import { T } from "../core/texts.svelte";
  import { learnTarget, liveLevel } from "./learn";

  const target = $derived(learnTarget());
  // a letter picked by hand opens nothing by itself: then only its own way to the mark
  const opens = $derived(target && target.letter.char !== app.learnPick ? target.next : undefined);
</script>

{#if target}
  {@const c = target.letter.char}
  <span class="flex items-baseline gap-2 tabular-nums" data-goal>
    <b class="finger-text text-base font-semibold" style:--finger={fingerColor(c)}>{c}</b>
    <b class="font-semibold text-ink">{liveLevel(target.letter)}%</b>
    <span>{T.letter.toUnlock(target.line)}</span>
    {#if opens}<span class="text-faint" aria-hidden="true">·</span><span>{T.letter.opens(opens.char)}</span>{/if}
  </span>
{/if}
