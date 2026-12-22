<script lang="ts">
  // The first visit: one question picks where to start. "Not yet" opens Basics, "a little" opens Learn with its first
  // letters unlocked, "yes" opens Practice. It is asked, not measured: speed cannot tell touch typing from fast
  // hunting. The keys 1, 2 and 3 answer too.
  import { OPEN } from "../core/basics";
  import { keys } from "../core/route.svelte";
  import { post } from "../core/api";
  import type { Checkin } from "../core/api-types";
  import { app, keep } from "../core/state.svelte";
  import { T } from "../core/texts.svelte";
  import { toast } from "../ui/messages.svelte";
  import { board, Layer, settled, VIEW_MS } from "../typing/boardState.svelte";
  import { fullCaps } from "../typing/caps";
  import Cap from "../ui/Cap.svelte";
  import { refreshLearn } from "./learn";

  const ANSWERS = ["no", "little", "yes"] as const;
  type Answer = (typeof ANSWERS)[number];
  const SOME = 10; // Checkin.SomeLetters in internal/config

  // the answer on its way to the server: a second one would open its own mode a moment after the first
  let sent = $state<Answer | "">("");
  async function answer(a: Answer) {
    if (sent) return;
    sent = a;
    try {
      await post<Checkin>("/api/learn/checkin", { answer: a });
      await refreshLearn();
    } catch {
      toast(T.server);
      sent = "";
      return;
    }
    if (app.checkedIn) return; // a mode was opened in the header meanwhile
    app.checkedIn = true;
    keep("checkedIn", true);
    app.go(a === "no" ? "welcome" : a === "little" ? "learn" : "practice");
  }
  keys((e) => {
    // alt and a number opens a mode
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    // by its place: on a French or a Czech keyboard these keys give a digit only with Shift
    const n = /^(?:Digit|Numpad)([1-3])$/.exec(e.code);
    const a = n ? ANSWERS[Number(n[1]) - 1] : undefined;
    if (a) {
      e.preventDefault();
      answer(a);
      return true;
    }
  });

  // While an answer is hovered, focused or on its way to the server it is lit, and the board shows the letters it starts
  // with; before that, every letter in its finger's colour. The answers have gaps between them: only leaving the whole
  // group resets the board.
  let pointed = $state<Answer | "">("");
  const all = $derived((app.learn?.letters ?? []).map((l) => l.char));
  const shown = settled(() => sent || pointed, VIEW_MS); // the pointer may cross the answers fast
  const caps = $derived(fullCaps(shown() === "no" ? (OPEN[0] ?? "") : shown() === "little" ? all.slice(0, SOME) : all));
  board(Layer.screen, () => ({ caps, named: true, help: false }));
</script>

<section class="flex flex-col pt-(--head-room) short:pt-2 tiny:pt-1 phone:pt-0">
  <h2 class="headline">{T.checkin.title}</h2>
  <p class="note">{T.checkin.calm}
    <button type="button" class="ctl -mx-1 rounded-md px-1 text-accent-text" onclick={() => (app.guideOpen = true)}>{T.guide.open}</button></p>
  <div class="mt-3 grid w-full grid-cols-3 gap-3 snug:mt-2 tiny:mt-1 max-sm:grid-cols-1" role="group" aria-label={T.checkin.title} onpointerleave={() => (pointed = "")}>
    {#each ANSWERS as a, i (a)}
      <button
        type="button"
        class="answer h-[74px] rounded-xl snug:h-[64px]"
        aria-keyshortcuts={`${i + 1}`}
        onclick={() => answer(a)}
        onpointerenter={() => (pointed = a)}
        onfocus={() => (pointed = a)}
        onblur={() => (pointed = "")}
      >
        <Cap label="" color="var(--color-accent)" now={shown() === a}>
          <span class="absolute inset-0 z-[2] flex flex-col justify-center pl-4 text-left max-lg:pl-3">
            <span class="text-[20px] leading-7 font-semibold short:leading-6">{T.checkin[a]}</span>
            <span class="text-[15px] leading-snug font-medium max-lg:text-[14px]">{T.checkin.to[a]}</span>
            <span class="absolute top-3 right-3.5 font-mono text-[14px] leading-none font-semibold phone:hidden" aria-hidden="true">{i + 1}</span>
          </span>
        </Cap>
      </button>
    {/each}
  </div>
</section>

<style>
  .answer :global(.cap) {
    color: var(--ink);
    --lit: var(--color-accent);
    --lit-side: var(--accent-edge);
  }
  .answer :global(.cap.now) {
    color: var(--on-key);
  }
  .answer:active :global(.face) {
    translate: 0 4px;
  }
</style>
