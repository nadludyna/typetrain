<script lang="ts">
  // The first visit: one question picks where to start. "No" opens Basics, "yes" opens Practice. It is asked, not measured: speed cannot tell touch typing from fast
  // hunting. The keys 1 and 2 answer too.
  import { keys } from "../core/route.svelte";
  import { post } from "../core/api";
  import type { Checkin } from "../core/api-types";
  import { app } from "../core/state.svelte";
  import { T } from "../core/texts";
  import { toast } from "../ui/messages.svelte";
  import { board, Layer } from "../typing/boardState.svelte";
  import Cap from "../ui/Cap.svelte";
  import { tip } from "../ui/tip";
  import { refreshStats } from "./refresh";

  const ANSWERS = ["no", "yes"] as const;
  type Answer = (typeof ANSWERS)[number];
  const STAGE = { no: "basics", yes: "practice" } as const; // where each answer starts

  // the answer on its way to the server: a second one would open its own stage a moment after the first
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
    app.begin(STAGE[a]);
  }
  keys((e) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    // by its place: on a French or a Czech keyboard these keys give a digit only with Shift
    const n = /^(?:Digit|Numpad)([12])$/.exec(e.code);
    const a = n ? ANSWERS[Number(n[1]) - 1] : undefined;
    if (a) {
      e.preventDefault();
      answer(a);
    }
  });

  // the board comes with the mode: here there is nothing to press on it
  board(Layer.screen, () => ({ shown: false }));
</script>

<section class="flex min-h-full flex-col justify-center">
  <div class="flex items-center justify-center gap-4">
    <h2 class="headline">{T.checkin.title}</h2>
    <button type="button" class="ask" aria-label={T.checkin.ask} {@attach tip(() => T.checkin.meaning, true)}><span aria-hidden="true">?</span></button>
  </div>
  <div class="answers mt-3 w-full snug:mt-2 tiny:mt-1" role="group" aria-label={T.checkin.title}>
    {#each ANSWERS as a, i (a)}
      <button
        type="button"
        class="answer h-[96px] rounded-xl snug:h-[88px]"
        aria-keyshortcuts={`${i + 1}`}
        onclick={() => answer(a)}
      >
        <Cap label="" now={sent === a}>
          <span class="said absolute inset-0 z-[2] flex flex-col justify-center pl-5 text-left max-lg:pl-4">
            <span class="own flex items-center justify-between pr-4 text-(length:--name) leading-9 font-semibold short:leading-6"
              >{T.checkin[a]}<span class="number" aria-hidden="true">{i + 1}</span></span
            >
            <span class="opens text-(length:--note) text-sub leading-snug font-medium">{T.checkin.to[a]}</span>
          </span>
        </Cap>
      </button>
    {/each}
  </div>
</section>

<style>
  .ask {
    position: relative;
    display: grid;
    width: 30px;
    height: 30px;
    flex: none;
    place-items: center;
    border-radius: 50%;
    background: var(--key);
    color: var(--sub);
    font-size: var(--say);
    font-weight: 600;
  }
  /* easier to reach than it is large */
  .ask::after {
    content: "";
    position: absolute;
    inset: -9px;
  }
  .ask:hover {
    color: var(--ink);
  }
  .answers {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 16px;
  }
  /* the key that gives the answer */
  .number {
    display: grid;
    width: 26px;
    height: 26px;
    place-items: center;
    border-radius: 7px;
    background: color-mix(in srgb, var(--ink) 10%, transparent);
    color: var(--sub);
    font: 600 var(--note)/1 var(--font-mono);
  }
  /* a narrow window: the answers under each other, or, where it is low too, side by side */
  @media (max-width: 47.94em) and (min-height: 40em) {
    .answers {
      grid-template-columns: 1fr;
    }
  }
  @media (max-width: 47.94em) and (max-height: 39.99em) and (orientation: portrait) {
    .answers {
      gap: 10px;
    }
  }
  /* no room for a word beside another, as in Chrome's narrowest window at 150 % zoom: under each other again,
     or, where that is too high, the answers alone */
  @media (max-width: 26em) and (min-height: 34em) and (max-height: 39.99em) and (orientation: portrait) {
    .answers {
      grid-template-columns: 1fr;
    }
    .answer {
      height: 84px;
    }
    .own {
      font-size: var(--say);
      line-height: 24px;
    }
  }
  @media (max-width: 26em) and (max-height: 33.99em) and (orientation: portrait) {
    .answer {
      height: 64px;
    }
    .own {
      font-size: var(--say);
      line-height: 20px;
    }
    .opens,
    .number {
      display: none;
    }
  }
  .answer :global(.cap) {
    color: var(--ink);
    --lit: var(--accent);
    --lit-side: var(--accent-side);
  }
  .answer :global(.cap.now) {
    color: var(--on-accent);
  }
  .answer:active :global(.face) {
    translate: 0 4px;
  }
</style>
