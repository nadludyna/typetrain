<script lang="ts">
  // Learn's rail over the text: its letters in the order they open, the ones open in their finger's colour with their
  // accuracy over them (counted on as you type), the newest your station, the next one to open ringed in the accent. The letter the rounds lean
  // on (the newest, or an older one that slipped) is a ring filling from where the ring starts toward the mastery mark,
  // its number over it filling as the ring does (live while you type it); at the mark the ring closes into a dot and
  // the letter holds. The run along the line toward the next letter moves with the newest letter's ring. The tip of
  // the letter in work says what it opens. An open letter is a switch: a click makes the rounds lean on it
  // (underlined), a click again gives the choice back to Learn. While you type it steps back, all but the letter in
  // work, whose ring moves as you type it. Under it, over the text's mode only, one line says what the ring is for
  // (what the letter in work must reach, and what opens then) and how many letters are open: the rail read in words,
  // not only on a hover.
  import { fingerColor } from "../core/keys";
  import { app } from "../core/state.svelte";
  import { T } from "../core/texts.svelte";
  import type { Letter } from "../core/api-types";
  import Rail from "../ui/Rail.svelte";
  import { learnTarget, liveLevel, ringFill } from "./learn";

  // plain: no finger colours, where no keyboard in them stands by to say what they mean (the stats colour their keys
  // by accuracy); words: the line of words under it, which a card over the text goes without (it is about its own
  // letter, and the letter in work is the last round's until the next one comes)
  let { quiet = false, plain = false, words = true }: { quiet?: boolean; plain?: boolean; words?: boolean } = $props();

  const learn = $derived(app.learn);
  const target = $derived(learnTarget());
  // the letter the rounds lean on is the one that stands between you and the next letter (the weakest, one that
  // slipped, else the newest), unless you picked it by hand
  const opens = $derived(target && target.letter.char !== app.learnPick ? target.next : undefined);
  // what the letter in work is for, in words. The newest letter opens the next at the mark (no other letter is under
  // the slip line then, or it would be in work); an older one, or one of the first lesson's, takes the rounds until it
  // reaches the mark; one picked by hand, or the last, says only its level
  function said(l: Letter, level: number): string {
    if (l !== target?.letter || l.char === app.learnPick || !learn) return `${l.char}: ${T.letter.mastered(level)}.`;
    if (target.holding) return level < learn.mastery ? T.letter.noteHold(l.char, level, learn.mastery) : `${l.char}: ${T.letter.mastered(level)}.`;
    return opens ? T.letter.noteTip(l.char, level, learn.mastery, opens.char) : `${l.char}: ${T.letter.mastered(level)}.`;
  }
  const working = $derived(target && !target.holding && target.letter.level < (learn?.mastery ?? 95) ? target.letter : null);
  const stations = $derived(
    (learn?.letters ?? []).map((l) => {
      const level = liveLevel(l);
      const what = said(l, level);
      return {
        label: l.char,
        color: plain ? undefined : fingerColor(l.char),
        picked: l.char === app.learnPick,
        pick: l.open ? () => app.pickLetter(l.char) : undefined,
        // a letter never typed has no accuracy yet: no number, not a 0
        pct: l.open && (l.count > 0 || (app.liveLetters[l.char]?.[1] ?? 0) > 0) ? level : undefined,
        fill: learn && l === target?.letter ? ringFill(level, learn) : undefined,
        tip: l.open
          ? `${what} ${l.char === app.learnPick ? T.letter.unpick : T.letter.pick}`
          : learn && l === learn.letters[learn.unlocked]
            ? T.letter.next
            : undefined,
      };
    }),
  );
</script>

<!-- the letter in work in words, as its tip says it -->
{#snippet note()}{#if target}{said(target.letter, liveLevel(target.letter))}{/if}{/snippet}
{#snippet aside()}{#if learn}{T.letter.openOf(learn.unlocked, learn.letters.length)}{/if}{/snippet}

{#if learn && target}
  <Rail
    {stations}
    here={learn.unlocked - 1}
    run={working && learn ? ringFill(liveLevel(working), learn) : 0}
    label={T.letter.openOf(learn.unlocked, learn.letters.length)}
    typing={quiet ? "dim" : ""}
    note={plain || !words ? undefined : note}
    aside={plain || !words ? undefined : aside}
  />
{/if}
