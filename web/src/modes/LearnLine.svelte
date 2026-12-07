<script lang="ts">
  // Learn's rail over the text: its letters in the order they open, the ones open in their finger's colour, the
  // newest your station, the next one to open ringed in the accent. The run goes toward it as far as the letter the
  // round leans on is toward the mark. An open letter is a switch: a click makes the rounds lean on it (underlined),
  // a click again gives the choice back to Learn. The note says it in one line: the letter, its accuracy (live while
  // you type), the mark and what it opens; on the right how many letters are open.
  import { fingerColor } from "../core/keys";
  import { app } from "../core/state.svelte";
  import { T } from "../core/texts.svelte";
  import Rail from "../ui/Rail.svelte";
  import { learnTarget, liveLevel } from "./learn";

  let { quiet = false }: { quiet?: boolean } = $props();

  const learn = $derived(app.learn);
  const target = $derived(learnTarget());
  const level = $derived(target ? liveLevel(target.letter) : 0);
  // the letter the rounds lean on is the one that stands between you and the next letter (the weakest, one that
  // slipped, else the newest), unless you picked it by hand
  const opens = $derived(target && target.letter.char !== app.learnPick ? target.next : undefined);
  const stations = $derived(
    (learn?.letters ?? []).map((l) => ({
      label: l.char,
      color: fingerColor(l.char),
      picked: l.char === app.learnPick,
      pick: l.open ? () => app.pickLetter(l.char) : undefined,
      tip: l.open
        ? `${T.letter.accuracy(Math.round(l.level))}. ${l.char === app.learnPick ? T.letter.unpick : T.letter.pick}`
        : learn && l === learn.letters[learn.unlocked]
          ? T.letter.next
          : undefined,
    })),
  );
</script>

{#if learn && target}
  <Rail
    {stations}
    here={learn.unlocked - 1}
    run={opens ? level / target.line : 0}
    label={T.letter.openOf(learn.unlocked, learn.letters.length)}
    {quiet}
  >
    {#snippet note()}
      {#if !target.next}{T.stats.allOpen}. {T.stats.toReinforce}{:else}<span class="whitespace-nowrap tabular-nums"
        ><b class="finger-text font-semibold [--finger-deep:60%]" style:--finger={fingerColor(target.letter.char)}>{target.letter.char}</b>
        <span class={level >= target.line ? "text-good-text" : "text-ink"}>{level}%</span> → {target.line}%{#if opens}{" "}{T.letter.opens} <b class="font-semibold text-ink">{opens.char}</b>{/if}</span
      >{/if}
    {/snippet}
    {#snippet aside()}<span class="tabular-nums">{learn.unlocked} / {learn.letters.length}</span>{/snippet}
  </Rail>
{/if}
