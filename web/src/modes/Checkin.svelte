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
  import { refreshStats } from "./refresh";

  const ANSWERS = ["no", "little", "yes"] as const;
  type Answer = (typeof ANSWERS)[number];
  const MODE = { no: "welcome", little: "learn", yes: "practice" } as const; // the mode each answer opens
  const SOME = 10; // Checkin.SomeLetters in internal/config

  // the answer on its way to the server: a second one would open its own mode a moment after the first
  let sent = $state<Answer | "">("");
  async function answer(a: Answer) {
    if (sent) return;
    sent = a;
    try {
      await post<Checkin>("/api/learn/checkin", { answer: a });
      await refreshStats();
    } catch {
      toast(T.server);
      sent = "";
      return;
    }
    if (app.checkedIn) return; // a mode was opened in the header meanwhile
    app.checkedIn = true;
    keep("checkedIn", true);
    app.go(MODE[a]);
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

<section class="flex flex-col pt-(--head-room) short:pt-2 tiny:pt-1 max-sm:pt-4 phone:pt-0">
  <h2 class="headline">{T.checkin.title}</h2>
  <p class="note">{T.checkin.calm}
    <button type="button" class="rounded-sm text-accent-text underline decoration-faint decoration-1 underline-offset-[5px] hover:decoration-current" onclick={() => (app.guideOpen = true)}>{T.guide.open}</button></p>
  <div class="answers mt-3 w-full snug:mt-2 tiny:mt-1" role="group" aria-label={T.checkin.title} onpointerleave={() => (pointed = "")}>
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
          <span class="said absolute inset-0 z-[2] flex flex-col justify-center pl-4 text-left max-lg:pl-3">
            <span class="own text-[20px] leading-7 font-semibold short:leading-6">{T.checkin[a]}</span>
            <span class="opens text-[15px] leading-snug font-medium max-lg:text-[14px]"><span class="mode">{T.nav[MODE[a]]}:{" "}</span>{T.checkin.to[a]}</span>
            <span class="number absolute top-3 right-3.5 font-mono text-[14px] leading-none font-semibold phone:hidden" aria-hidden="true">{i + 1}</span>
          </span>
        </Cap>
      </button>
    {/each}
  </div>
</section>

<style>
  .answers {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 12px;
  }
  /* a narrow window: the answers under each other, or, where it is low too, side by side without the mode's name, which is
     on the strip as well */
  @media (max-width: 47.94em) and (min-height: 40em) {
    .answers {
      grid-template-columns: 1fr;
    }
  }
  @media (max-width: 47.94em) and (max-height: 39.99em) {
    .answers {
      gap: 8px;
    }
    .mode {
      display: none;
    }
  }
  /* no room for a word beside another: under each other again, each in one line, or, where three lines are too high, the
     answers alone */
  @media (max-width: 26em) and (min-height: 34em) and (max-height: 39.99em) {
    .answers {
      grid-template-columns: 1fr;
    }
    .answer {
      height: 44px;
    }
    .said {
      flex-flow: row wrap;
      align-content: center;
      align-items: baseline;
      justify-content: flex-start;
      gap: 10px;
    }
  }
  @media (max-width: 26em) and (max-height: 33.99em) {
    .answer {
      height: 64px;
    }
    .own {
      font-size: 17px;
      line-height: 20px;
    }
    .opens,
    .number {
      display: none;
    }
  }
  /* 400 % zoom: only the question and its answers have room; how the site works is on the strip too */
  @media (max-width: 39.94em) and (max-height: 26.24em) {
    .note,
    .opens {
      display: none;
    }
    .answer {
      height: 48px;
    }
  }
  .answer :global(.cap) {
    color: var(--ink);
    --lit: var(--color-accent);
  }
  .answer :global(.cap.now) {
    color: var(--on-key);
  }
  .answer:active :global(.face) {
    translate: 0 4px;
  }
</style>
