<script lang="ts">
  // What Reinforce's rounds are made of, on one row over the text: how many of the most common words, and how long a round
  // is, in words or in seconds, or a chase, which lasts until another caret catches the typist. Every value is in sight, and a click takes it. At the end of the row stands the speed goal,
  // once the first rounds have measured it. While a round is typed the row steps back and takes no click: a pick begins a
  // new round, so a stray one would lose this one.
  import { app } from "../core/state.svelte";
  import { T } from "../core/texts.svelte";
  import Option from "../ui/Option.svelte";
  import { lengths, roundLength, setChase, setLevel, setRound, setStep, speedGoal } from "./practice";
  import { type Length, lengthId } from "./source";

  let {}: { fresh: string } = $props(); // no letter opens here

  interface Choice {
    id: string;
    label: string;
    /** the value in words */
    name: string;
    on: boolean;
    pick: () => void;
  }

  const levels = $derived(
    (app.practice?.wordLevels ?? []).map(
      (n, i): Choice => ({ id: `${n}`, label: T.words(n), name: T.level.name(T.words(n)), on: i + 1 === app.level, pick: () => setLevel(i + 1) }),
    ),
  );
  const now = $derived(app.kind === "chase" ? "" : lengthId(roundLength()));
  const unit = ({ kind, n }: Length) => (kind === "time" ? T.round.seconds(n) : T.round.unit(n));
  const rounds = $derived(
    (app.practice ? lengths(app.practice) : []).map((length) => ({
      kind: length.kind,
      id: lengthId(length),
      label: `${length.n}`,
      name: `${length.n} ${unit(length)}`,
      on: lengthId(length) === now,
      pick: () => setRound(length),
    })),
  );
  const goal = $derived(speedGoal());
  let touched = $state(false); // the focus is on the goal: a change is read out. One a round made is said under the text
  const step = $derived(app.practice?.step ?? 0);
  const last = $derived((app.practice?.goals.length ?? 1) - 1);

  function go(by: number) {
    if (step + by >= 0 && step + by <= last) setStep(step + by);
  }
</script>

<div class={["options", { away: app.calm }]}>
  <div class="group" role="radiogroup" aria-label={T.settings.words} aria-disabled={app.calm}>
    <span class="unit" aria-hidden="true" data-top>{T.level.top}</span>
    {#each levels as o (o.id)}<Option group="level" value={o.id} label={o.label} name={o.name} on={o.on} pick={o.pick} />{/each}
  </div>
  <div class="group lengths" role="radiogroup" aria-label={T.settings.round} aria-disabled={app.calm}>
    {#each ["words", "time"] as const as kind (kind)}
      <span class="kind">
        {#each rounds.filter((o) => o.kind === kind) as o (o.id)}<Option group="round" value={o.id} label={o.label} name={o.name} on={o.on} pick={o.pick} />{/each}
        <span class="unit" aria-hidden="true">{kind === "time" ? T.live.seconds : unit({ kind, n: 60 })}</span>
      </span>
    {/each}
    <span class="kind"><Option group="round" value="chase" label={T.chase.name} name={T.chase.name} on={app.kind === "chase"} pick={setChase} /></span>
  </div>
  {#if goal !== undefined}
    <div class="group goal" role="group" aria-label={T.settings.goal} aria-disabled={app.calm} onfocusin={() => (touched = true)} onfocusout={() => (touched = false)}>
      <span class="unit" aria-hidden="true">{T.settings.goal}</span>
      <!-- at the last goal the button stays in the way of the Tab key: a focus lost here would leave the row -->
      <button type="button" aria-label="−" disabled={app.calm} aria-disabled={step <= 0} onclick={() => go(-1)}>−</button>
      <span class="speed" data-goal aria-live={touched ? "polite" : "off"}>{goal}</span>
      <button type="button" aria-label="+" disabled={app.calm} aria-disabled={step >= last} onclick={() => go(1)}>+</button>
    </div>
  {/if}
</div>

<style>
  .options {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 2px 14px;
    margin-inline: -5px; /* the first and the last word stand on the edges of the text */
    transition: opacity 300ms var(--ease);
  }
  .away {
    opacity: 0.3;
  }
  .group,
  .kind {
    display: flex;
    align-items: center;
  }
  .kind + .kind {
    margin-left: 6px;
  }
  .lengths {
    margin-left: 12px;
  }
  .goal {
    margin-left: auto;
  }
  .unit {
    padding-inline: 5px;
    color: var(--faint);
    font-size: 15px;
    font-weight: 500;
    line-height: 20px;
  }
  .speed {
    min-width: 3ch;
    color: var(--ink);
    font: 600 15px/20px var(--font-ui);
    font-variant-numeric: tabular-nums;
    text-align: center;
  }
  .goal button {
    width: 24px;
    height: 30px;
    border-radius: 7px;
    color: var(--sub);
    font: 500 18px/1 var(--font-ui);
  }
  .goal button:hover:not([aria-disabled="true"]) {
    background: var(--ghost);
    color: var(--ink);
  }
  .goal button[aria-disabled="true"] {
    opacity: 0.35;
  }
  /* one line still, in smaller words */
  @media (max-width: 59.94em) {
    .options {
      column-gap: 6px;
      margin-inline: -3px;
    }
    .unit {
      padding-inline: 3px;
      font-size: 14px;
    }
    .lengths {
      margin-left: 6px;
    }
    .kind + .kind {
      margin-left: 4px;
    }
    .goal button {
      width: 20px;
    }
  }
  @media (min-width: 40em) and (max-width: 47.94em) {
    .options {
      column-gap: 2px;
    }
    .unit {
      padding-inline: 2px;
      font-size: 13px;
    }
    .goal button {
      width: 16px;
    }
  }
  /* no room for every word: the numbers of the first group say enough without theirs */
  @media (min-width: 40em) and (max-width: 42.94em) {
    [data-top] {
      display: none;
    }
    .lengths {
      margin-left: 4px;
    }
  }
  @media (max-width: 39.94em) {
    .lengths {
      margin-left: 0;
    }
    .group {
      flex-wrap: wrap;
    }
  }
</style>
