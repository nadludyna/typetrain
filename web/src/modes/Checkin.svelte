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


<!-- three answers in a row, no boxes: each its key, its word, and where it goes: Basics, Learn with the letters it
     starts with, Reinforce -->
<section class="enter flex w-full flex-col items-center gap-10 pt-10 max-md:gap-8 max-md:pt-4">
  <div class="flex flex-col items-center gap-2 text-center">
    <h2 class="text-[30px] font-semibold tracking-[-0.01em] text-balance">{T.checkin.title}</h2>
    <p class="text-[17px] font-medium text-balance text-sub">{T.checkin.why}</p>
  </div>
  <div class="grid w-full grid-cols-3 gap-6 max-md:grid-cols-1">
    {#each ANSWERS as a, i (a)}
      <button type="button" class="ctl flex flex-col items-center gap-2.5 rounded-2xl px-4 py-5 text-center" onclick={() => answer(a)}>
        <span class="flex items-center gap-3">
          <kbd class="kbd">{i + 1}</kbd>
          <b class="text-2xl font-semibold">{T.checkin[a]}</b>
        </span>
        {#if a === "yes"}
          <span class="text-[15px] font-semibold text-accent-text">{T.checkin.toReinforce}</span>
          <span class="text-[15px] font-medium text-sub">{T.what.reinforce}</span>
        {:else if a === "no"}
          <span class="text-[15px] font-semibold text-accent-text">{T.checkin.toBasics}</span>
          <span class="text-[15px] font-medium text-sub">{T.what.basics}</span>
        {:else}
          <span class="text-[15px] font-semibold text-accent-text">{T.checkin.start(some.length)}</span>
          <span class="flex flex-wrap justify-center gap-x-2 font-mono text-lg font-semibold">
            {#each some as l (l.char)}<span class="finger-text" style:--finger={fingerColor(l.char)}>{l.char}</span>{/each}
          </span>
        {/if}
      </button>
    {/each}
  </div>
  <div class="flex flex-col items-center gap-3">
    <p class="text-[15px] font-medium text-balance text-sub">{T.checkin.calm}</p>
    <!-- the first visit's way to how the site teaches, before any answer; the footer keeps it at hand after -->
    <button type="button" class="ctl rounded-md px-2 py-1 font-mono text-[14px] font-medium text-accent-text lowercase" onclick={() => (app.guideOpen = true)}
      >{T.guide.open} →</button
    >
  </div>
</section>
