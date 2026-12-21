<script lang="ts">
  // The first visit, before any mode: one question sends the typist to their own stretch of the way. "Not yet" goes
  // to Basics, and Learn, after it, starts with its first letters; "a little" goes to Learn, past them; "yes", you
  // type blind already, to Reinforce (Learn keeps those letters open, should you come back). Speed cannot tell touch
  // typing from fast hunting, so it is asked, not measured. 1, 2 or 3 answers from the keyboard. The answers are
  // keys, the brightest things on the page; the board under them is bare, F and J where the fingers start, and fills
  // with the letters an answer pointed at would start with.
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

  // the board under the answers: the letters an answer starts with; before one is pointed at, where the fingers rest
  let pointed = $state<(typeof ANSWERS)[number] | "">("");
  const HOME = "fjdkslahg"; // where Basics starts, from the bumps out
  const caps = $derived(
    fullCaps(
      pointed === "no"
        ? HOME.slice(0, 8)
        : pointed === "little"
          ? some.map((l) => l.char)
          : pointed === "yes"
            ? (app.learn?.letters ?? []).map((l) => l.char)
            : "fj",
    ),
  );
</script>

<!-- in the text's place and the row's, as a round's result is -->
<section class="relative flex min-h-0 w-full flex-1 flex-col max-md:gap-8 md:pt-(--text-room)">
  <div class="flex flex-none flex-col justify-between md:absolute md:inset-x-0 md:top-0 md:pt-6 short:md:pt-1 md:z-10 md:h-[calc(var(--text-room)+var(--row-room)-8px)] max-md:gap-8">
    <div class="enter flex flex-col gap-2">
      <h2 class="text-[44px] leading-[1.05] font-semibold tracking-[-0.02em] text-balance short:text-[34px] max-md:text-[30px]">{T.checkin.title}</h2>
      <p class="max-w-[720px] text-[17px] leading-normal font-medium text-pretty text-sub">{T.checkin.why} {T.checkin.calm}
        <button type="button" class="ctl -mx-1 rounded-md px-1 text-accent-text" onclick={() => (app.guideOpen = true)}>{T.guide.open}</button></p>
    </div>
    <div class="enter grid w-full grid-cols-3 gap-4 [animation-delay:60ms] max-md:grid-cols-1" role="group" aria-label={T.checkin.title}>
      {#each ANSWERS as a, i (a)}
        <button
          type="button"
          class="answer h-[104px] short:h-[84px] max-md:h-[80px]"
          onclick={() => answer(a)}
          onpointerenter={() => (pointed = a)}
          onpointerleave={() => (pointed = "")}
          onfocus={() => (pointed = a)}
          onblur={() => (pointed = "")}
        >
          <Cap label="" state={{ fill: 1 }} color="var(--color-accent)" now>
            <span class="absolute inset-0 z-[2] flex flex-col justify-center gap-0.5 pl-5 text-left">
              <span class="flex items-baseline gap-3 text-[26px] leading-8 font-semibold tracking-[-0.01em] short:text-[22px] short:leading-7">
                {T.checkin[a]}<span class="absolute top-3.5 right-4 font-mono text-[15px] leading-none font-semibold opacity-60 phone:hidden" aria-hidden="true">{i + 1}</span>
              </span>
              <span class="text-[15px] leading-snug font-medium text-pretty">
                {a === "yes" ? T.checkin.toReinforce : a === "no" ? T.checkin.toBasics : T.checkin.start(some.length)}
              </span>
            </span>
          </Cap>
        </button>
      {/each}
    </div>
  </div>
  <Board {caps} help={false} />
</section>

<style>
  /* an answer is a key, whole: it comes up to the pointer and goes down under it */
  .answer :global(.cap) {
    --round: 16px;
    --lit: var(--color-accent);
    --lit-side: var(--accent-edge);
  }
  .answer :global(.face) {
    translate: 0 0;
    transition: translate 120ms var(--ease);
  }
  .answer:is(:hover, :focus-visible) :global(.face) {
    translate: 0 -3px;
  }
  .answer:active :global(.face) {
    translate: 0 4px;
  }
</style>
