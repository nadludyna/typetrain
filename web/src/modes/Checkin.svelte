<script lang="ts">
  // The first visit, before any mode: one question sends the typist to their own stretch of the way. "Not yet" goes
  // to Basics, and Learn, after it, starts with its first letters; "a little" goes to Learn, past them; "yes", you
  // type blind already, to Reinforce (Learn keeps those letters open, should you come back). Speed cannot tell touch
  // typing from fast hunting, so it is asked, not measured. 1, 2 or 3 answers from the keyboard.
  import { keys } from "../core/route.svelte";
  import { post } from "../core/api";
  import type { Checkin } from "../core/api-types";
  import { fingerColor } from "../core/keys";
  import { app, keep } from "../core/state.svelte";
  import { T } from "../core/texts.svelte";
  import { toast } from "../ui/messages.svelte";
  import { refreshLearn } from "./learn";

  const ANSWERS = ["no", "little", "yes"] as const;
  const SOME = 10; // internal/config Checkin.SomeLetters: "a little" and "yes" start here

  const start = $derived(app.learn?.unlocked ?? 6);
  // "a little" starts Learn past its first letters: these, in their fingers' colours
  const some = $derived((app.learn?.letters ?? []).slice(0, Math.max(start, SOME)));

  async function answer(a: (typeof ANSWERS)[number]) {
    try {
      await post<Checkin>("/api/learn/checkin", { answer: a });
      await refreshLearn();
    } catch {
      // the question stays: the answer did not get through
      toast(T.server);
      return;
    }
    app.checkedIn = true;
    keep("checkedIn", true);
    app.go(a === "no" ? "welcome" : a === "little" ? "learn" : "reinforce");
  }
  keys((e) => {
    // alt and a number picks a mode at the top, which is no answer
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const i = ["1", "2", "3"].indexOf(e.key);
    const a = ANSWERS[i];
    if (a) {
      e.preventDefault();
      answer(a);
      return true;
    }
  });
</script>


<!-- in the middle of the room, as nothing else stands on this screen (at the top on a phone, as every screen there).
     Three answers in a row, no boxes: each its key, drawn as a key to press, then its word, where it goes (Basics, Learn,
     Reinforce) and what that is, or the letters Learn starts with -->
<section class="enter my-auto flex w-full flex-col items-center gap-12 py-6 max-md:gap-8 phone:my-0 phone:py-0">
  <div class="flex flex-col items-center gap-2 text-center">
    <h2 class="text-[30px] font-semibold tracking-[-0.01em] text-balance">{T.checkin.title}</h2>
    <p class="text-[17px] font-medium text-balance text-sub">{T.checkin.why}</p>
  </div>
  <div class="grid w-full grid-cols-3 gap-4 max-md:grid-cols-1">
    {#each ANSWERS as a, i (a)}
      <button type="button" class="ctl flex items-start gap-3.5 rounded-2xl p-4 text-left text-pretty" onclick={() => answer(a)}>
        <kbd class="key grid size-11 flex-none place-items-center rounded-[10px] bg-surface font-mono text-lg font-semibold text-ink phone:hidden" aria-hidden="true"
          >{i + 1}</kbd
        >
        <span class="flex flex-col gap-1.5 pt-1">
          <b class="text-[22px] leading-7 font-semibold">{T.checkin[a]}</b>
          <span class="text-[15px] font-semibold text-ink">
            {a === "yes" ? T.checkin.toReinforce : a === "no" ? T.checkin.toBasics : T.checkin.start(some.length)}
          </span>
          {#if a === "little"}
            <span class="mt-1 flex flex-wrap gap-x-2 font-mono text-lg font-semibold">
              {#each some as l (l.char)}<span class="finger-text" style:--finger={fingerColor(l.char)}>{l.char}</span>{/each}
            </span>
          {:else}
            <span class="text-[15px] font-medium text-sub">{a === "yes" ? T.what.reinforce : T.what.basics}</span>
          {/if}
        </span>
      </button>
    {/each}
  </div>
  <div class="flex flex-col items-center gap-3">
    <p class="text-center text-[15px] font-medium text-balance text-sub">{T.checkin.calm}</p>
    <!-- the first visit's way to how the site teaches, before any answer: the header's ? keeps it at hand after, and
         this one wears that ? -->
    <button type="button" class="ctl flex items-center gap-2 rounded-md px-2 py-1 text-[15px] font-medium text-accent-text lowercase" onclick={() => (app.guideOpen = true)}
      ><span class="grid size-5 place-items-center rounded-full border-[1.5px] border-current font-mono text-[11px] font-semibold" aria-hidden="true">?</span
      >{T.guide.open}</button
    >
  </div>
</section>

<style>
  /* a key to press, as the drawn keyboard's keys stand: a darker edge under its face */
  .key {
    box-shadow: inset 0 -3px 0 rgb(0 0 0 / 0.35);
  }
</style>
