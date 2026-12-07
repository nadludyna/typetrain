<script lang="ts">
  // Learn's rail over the text: its letters in the order they open, the ones open in their finger's colour, the
  // newest your station, the next one to open ringed in the accent. The letter the rounds lean on (the newest, or an
  // older one that slipped) is a ring of steps toward the mastery mark, lit as its accuracy passes each (live while you
  // type it); the last lit, the ring closes into a dot and the letter holds. Only that one: the others are dots, and
  // nothing else stands between you and the next letter. The run along the line toward it moves with the newest
  // letter's steps. The numbers are in each letter's tip, and the tip of the letter in work says what it opens. An open letter is a switch: a click makes the rounds lean on it
  // (underlined), a click again gives the choice back to Learn. Under the rail words only once every letter is open.
  import { fingerColor } from "../core/keys";
  import { app } from "../core/state.svelte";
  import { T } from "../core/texts.svelte";
  import Rail from "../ui/Rail.svelte";
  import { learnTarget, liveLevel } from "./learn";

  let { quiet = false }: { quiet?: boolean } = $props();

  const learn = $derived(app.learn);
  const target = $derived(learnTarget());
  // the letter the rounds lean on is the one that stands between you and the next letter (the weakest, one that
  // slipped, else the newest), unless you picked it by hand
  const opens = $derived(target && target.letter.char !== app.learnPick ? target.next : undefined);
  const steps = $derived(learn?.steps ?? []);
  const lit = (level: number) => steps.filter((s) => level >= s).length;
  const working = $derived(target && !target.holding && target.letter.level < (learn?.mastery ?? 95) ? target.letter : null);
  const stations = $derived(
    (learn?.letters ?? []).map((l) => {
      const mark = learn?.mastery ?? 90;
      const level = l === target?.letter ? liveLevel(l) : Math.round(l.level);
      const said = T.letter.accuracy(level);
      const what =
        l === target?.letter && opens ? T.letter.noteTip(l.char, level, mark, opens.char) : `${l.char}: ${said}.`;
      return {
        label: l.char,
        color: fingerColor(l.char),
        picked: l.char === app.learnPick,
        pick: l.open ? () => app.pickLetter(l.char) : undefined,
        steps: l === target?.letter && steps.length ? { lit: lit(level), of: steps.length } : undefined,
        tip: l.open
          ? `${what} ${l.char === app.learnPick ? T.letter.unpick : T.letter.pick}`
          : learn && l === learn.letters[learn.unlocked]
            ? T.letter.next
            : undefined,
      };
    }),
  );
</script>

{#if learn && target}
  <Rail
    {stations}
    here={learn.unlocked - 1}
    run={working && steps.length ? lit(liveLevel(working)) / steps.length : 0}
    label={T.letter.openOf(learn.unlocked, learn.letters.length)}
    {quiet}
  >
    {#snippet note()}{#if !target.next}{T.stats.allOpen}. {T.stats.toReinforce}{/if}{/snippet}
  </Rail>
{/if}
