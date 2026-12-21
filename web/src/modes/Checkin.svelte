<script lang="ts">
  // The first visit, before any mode: one question sends the typist to their own stretch of the way. "Not yet" goes
  // to Basics, and Learn, after it, starts with its first letters; "a little" goes to Learn, past them; "yes", you
  // type blind already, to Reinforce (Learn keeps those letters open, should you come back). Speed cannot tell touch
  // typing from fast hunting, so it is asked, not measured. 1, 2 or 3 answers from the keyboard. The answers are keys;
  // the board under them runs its colours once as the page comes, and shows what an answer pointed at starts with.
  import { keys } from "../core/route.svelte";
  import { post } from "../core/api";
  import type { Checkin } from "../core/api-types";
  import { app, keep } from "../core/state.svelte";
  import { T } from "../core/texts.svelte";
  import { toast } from "../ui/messages.svelte";
  import Board from "../typing/Board.svelte";
  import { fullCaps } from "../typing/caps";
  import Cap from "../ui/Cap.svelte";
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

  // the board under the answers: the keys an answer starts with, full; before one is pointed at, every key as it is
  // on this page's first day, with nothing poured in yet
  let pointed = $state<(typeof ANSWERS)[number] | "">("");
  const all = $derived((app.learn?.letters ?? []).map((l) => l.char));
  const HOME = "fjdkslahg"; // where Basics starts, from the bumps out
  const caps = $derived({
    ...fullCaps(all, 0),
    ...fullCaps(pointed === "no" ? HOME.slice(0, 8) : pointed === "little" ? some.map((l) => l.char) : pointed === "yes" ? all : []),
  });
</script>

<!-- in the text's place and the row's, as a round's result is -->
<section class="relative flex min-h-0 w-full flex-1 flex-col max-md:gap-8 md:pt-(--text-room)">
  <div class="flex flex-none flex-col justify-between md:absolute md:inset-x-0 md:top-0 md:z-10 md:h-[calc(var(--text-room)+var(--row-room)-14px)] max-md:gap-8">
    <div class="enter flex flex-col gap-2">
      <h2 class="text-[44px] leading-[1.05] font-semibold tracking-[-0.02em] text-balance short:text-[34px] max-md:text-[30px]">{T.checkin.title}</h2>
      <p class="max-w-[720px] text-[17px] leading-normal font-medium text-pretty text-sub">{T.checkin.why} {T.checkin.calm}
        <button type="button" class="ctl -mx-1 rounded-md px-1 text-accent-text" onclick={() => (app.guideOpen = true)}>{T.guide.open}</button></p>
    </div>
    <div class="enter grid w-full grid-cols-3 gap-6 [animation-delay:60ms] max-md:grid-cols-1" role="group" aria-label={T.checkin.title}>
      {#each ANSWERS as a, i (a)}
        <button
          type="button"
          class="answer flex items-start gap-4 text-left"
          onclick={() => answer(a)}
          onpointerenter={() => (pointed = a)}
          onpointerleave={() => (pointed = "")}
          onfocus={() => (pointed = a)}
          onblur={() => (pointed = "")}
        >
          <span class="number h-[70px] w-[76px] flex-none phone:hidden" aria-hidden="true"><Cap label={String(i + 1)} state={{ fill: pointed === a ? 1 : 0, closed: pointed !== a }} color="var(--color-accent)" /></span>
          <span class="flex flex-col pt-1">
            <b class="text-[24px] leading-7 font-semibold">{T.checkin[a]}</b>
            <span class="mt-1 text-[15px] leading-snug font-medium text-pretty text-sub">
              {a === "yes" ? T.checkin.toReinforce : a === "no" ? T.checkin.toBasics : T.checkin.start(some.length)}
            </span>
          </span>
        </button>
      {/each}
    </div>
  </div>
  <Board {caps} wave help={false} />
</section>

<style>
  .number {
    --key-off: var(--ink);
  }
  .answer:hover :global(.face) {
    translate: 0 -2px;
  }
  .answer:active :global(.face) {
    translate: 0 4px;
  }
</style>
