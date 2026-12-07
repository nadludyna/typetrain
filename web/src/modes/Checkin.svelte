<script lang="ts">
  // Learn's first visit: one question sets where you start. "Not yet" and "a
  // little" show the letters they start Learn with; "yes", you type blind
  // already, goes on to Reinforce (Learn keeps its first letters open, should
  // you come back). 1, 2 or 3 answers from the keyboard.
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
  const lettersFor = (a: (typeof ANSWERS)[number]) => (app.learn?.letters ?? []).slice(0, a === "no" ? start : Math.max(start, SOME));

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
    if (a === "yes") app.go("reinforce");
  }
  keys((e) => {
    const i = ["1", "2", "3"].indexOf(e.key);
    const a = ANSWERS[i];
    if (a) {
      e.preventDefault();
      answer(a);
      return true;
    }
  });
</script>


<!-- three answers in a row, no boxes: each its key, its word and the letters it starts with, in their fingers' colours -->
<section class="enter flex w-full flex-col items-center gap-10 pt-10 max-md:gap-8 max-md:pt-4">
  <div class="flex flex-col items-center gap-2 text-center">
    <h2 class="text-[30px] font-semibold tracking-[-0.01em] text-balance">{T.checkin.title}</h2>
    <p class="text-[17px] font-medium text-balance text-sub">{T.checkin.why}</p>
  </div>
  <div class="grid w-full grid-cols-3 gap-6 max-md:grid-cols-1">
    {#each ANSWERS as a, i (a)}
      {@const letters = lettersFor(a)}
      <button type="button" class="group flex flex-col items-center gap-2.5 px-4 py-5 text-center" onclick={() => answer(a)}>
        <span class="flex items-center gap-3">
          <kbd class="kbd">{i + 1}</kbd>
          <b class="text-2xl font-semibold group-hover:text-accent-text">{T.checkin[a]}</b>
        </span>
        {#if a === "yes"}
          <span class="text-[15px] font-semibold text-accent-text">{T.checkin.toReinforce}</span>
          <span class="text-[15px] font-medium text-sub">{T.what.reinforce}</span>
        {:else}
          <span class="text-[15px] font-medium text-sub">{T.checkin.start(letters.length)}</span>
          <span class="flex flex-wrap justify-center gap-x-2 font-mono text-lg font-semibold">
            {#each letters as l (l.char)}<span class="finger-text" style:--finger={fingerColor(l.char)}>{l.char}</span>{/each}
          </span>
        {/if}
      </button>
    {/each}
  </div>
  <p class="text-[15px] font-medium text-balance text-sub">{T.checkin.calm}</p>
</section>
