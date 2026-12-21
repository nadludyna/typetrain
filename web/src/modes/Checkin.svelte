<script lang="ts">
  // The first visit: one question picks where to start. "Not yet" opens Basics, "a little" opens Learn with its first
  // letters unlocked, "yes" opens Practice. It is asked, not measured: speed cannot tell touch typing from fast
  // hunting. The keys 1, 2 and 3 answer too. While an answer is hovered or focused, the board shows the letters it
  // starts with.
  import { keys } from "../core/route.svelte";
  import { post } from "../core/api";
  import type { Checkin } from "../core/api-types";
  import { app, keep } from "../core/state.svelte";
  import { T } from "../core/texts.svelte";
  import { toast } from "../ui/messages.svelte";
  import { board, Layer } from "../typing/board.svelte";
  import { fullCaps } from "../typing/caps";
  import Cap from "../ui/Cap.svelte";
  import { refreshLearn } from "./learn";

  const ANSWERS = ["no", "little", "yes"] as const;
  const SOME = 10; // Checkin.SomeLetters in internal/config

  const start = $derived(app.learn?.unlocked ?? 6);
  const some = $derived((app.learn?.letters ?? []).slice(0, Math.max(start, SOME)));

  async function answer(a: (typeof ANSWERS)[number]) {
    try {
      await post<Checkin>("/api/learn/checkin", { answer: a });
      await refreshLearn();
    } catch {
      toast(T.server);
      return;
    }
    app.checkedIn = true;
    keep("checkedIn", true);
    app.go(a === "no" ? "welcome" : a === "little" ? "learn" : "reinforce");
  }
  keys((e) => {
    // alt and a number opens a mode
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const i = ["1", "2", "3"].indexOf(e.key);
    const a = ANSWERS[i];
    if (a) {
      e.preventDefault();
      answer(a);
      return true;
    }
  });

  let pointed = $state<(typeof ANSWERS)[number] | "">("");
  const HOME = "fjdksla"; // the first letters of Basics
  const caps = $derived(
    fullCaps(
      pointed === "no"
        ? HOME
        : pointed === "little"
          ? some.map((l) => l.char)
          : pointed === "yes"
            ? (app.learn?.letters ?? []).map((l) => l.char)
            : "fj",
    ),
  );
  board(Layer.screen, () => ({ caps, help: false }));
</script>

<section class="flex flex-col pt-(--head-room) short:pt-6 phone:pt-0">
  <h2 class="text-[36px] leading-[1.1] font-semibold tracking-[-0.02em] text-balance short:text-[30px] max-md:text-[28px]">{T.checkin.title}</h2>
  <p class="mt-1.5 text-[17px] leading-normal font-medium text-sub short:mt-0.5">{T.checkin.calm}
    <button type="button" class="ctl -mx-1 rounded-md px-1 text-accent-text" onclick={() => (app.guideOpen = true)}>{T.guide.open}</button></p>
  <div class="mt-4 grid w-full grid-cols-3 gap-3 short:mt-2.5 max-md:grid-cols-1" role="group" aria-label={T.checkin.title}>
    {#each ANSWERS as a, i (a)}
      <button
        type="button"
        class="answer rounded-xl h-[78px] short:h-[70px]"
        onclick={() => answer(a)}
        onpointerenter={() => (pointed = a)}
        onpointerleave={() => (pointed = "")}
        onfocus={() => (pointed = a)}
        onblur={() => (pointed = "")}
      >
        <Cap label="" color="var(--color-accent)" now={pointed === a}>
          <span class="absolute inset-0 z-[2] flex flex-col justify-center pl-4 text-left">
            <span class="text-[20px] leading-7 font-semibold">{T.checkin[a]}</span>
            <span class="text-[15px] leading-snug font-medium">
              {a === "yes" ? T.checkin.toReinforce : a === "no" ? T.checkin.toBasics : T.checkin.start(some.length)}
            </span>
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
