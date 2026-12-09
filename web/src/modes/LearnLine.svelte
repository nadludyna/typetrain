<script lang="ts">
  // Learn's rail over the text: its letters in the order they open, the ones open in their finger's colour with their
  // accuracy over them (counted on as you type), the newest your station, the next one to open ringed in the accent. The letter the rounds lean
  // on (the newest, or an older one that slipped) is a ring filling from where the ring starts toward the mastery mark,
  // its number over it filling as the ring does (live while you type it); at the mark the ring closes into a dot and
  // the letter holds. The run along the line toward the next letter moves with the newest letter's ring. The tip of
  // the letter in work says what it opens. An open letter is a switch: a click makes the rounds lean on it
  // (underlined), a click again gives the choice back to Learn. While you type it steps back, all but the letter in
  // work, whose ring moves as you type it.
  import { fingerColor } from "../core/keys";
  import { app } from "../core/state.svelte";
  import { T } from "../core/texts.svelte";
  import Rail from "../ui/Rail.svelte";
  import { learnTarget, liveLevel, ringFill } from "./learn";

  // plain: no finger colours, where no keyboard in them stands by to say what they mean (the stats colour their keys
  // by accuracy)
  let { quiet = false, plain = false }: { quiet?: boolean; plain?: boolean } = $props();

  const learn = $derived(app.learn);
  const target = $derived(learnTarget());
  // the letter the rounds lean on is the one that stands between you and the next letter (the weakest, one that
  // slipped, else the newest), unless you picked it by hand
  const opens = $derived(target && target.letter.char !== app.learnPick ? target.next : undefined);
  const working = $derived(target && !target.holding && target.letter.level < (learn?.mastery ?? 95) ? target.letter : null);
  const stations = $derived(
    (learn?.letters ?? []).map((l) => {
      const mark = learn?.mastery ?? 95;
      const level = liveLevel(l);
      const said = T.letter.accuracy(level);
      const what =
        l === target?.letter && opens ? T.letter.noteTip(l.char, level, mark, opens.char) : `${l.char}: ${said}.`;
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

{#if learn && target}
  <Rail
    {stations}
    here={learn.unlocked - 1}
    run={working && learn ? ringFill(liveLevel(working), learn) : 0}
    label={T.letter.openOf(learn.unlocked, learn.letters.length)}
    typing={quiet ? "dim" : ""}
  />
{/if}
