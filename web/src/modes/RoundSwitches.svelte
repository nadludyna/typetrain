<script lang="ts">
  // The settings of a Practice round, in the head row until its first key: the speed goal, the word level, the kind of
  // round and the difficulty. What the last round changed shows on the control it changed, in the accent, or in red when
  // the mistake limit ended the round; the words are in the tip and in the round's result. Bars under a control count
  // rounds: to the next level, or the first rounds that set the goal. When every key is full, the goal's up arrow turns
  // to the accent: raise the goal.
  import { app, HARDNESS, KINDS, type Kind, keep } from "../core/state.svelte";
  import { T } from "../core/texts.svelte";
  import { boardFull } from "../typing/caps";
  import Picker from "../ui/Picker.svelte";
  import Segmented from "../ui/Segmented.svelte";
  import { changeChip } from "./look";
  import { setLevel, setStep, toNext } from "./reinforce";
  import { type Change, reachedGoal, type RoundResult } from "./result";

  let { landed }: { landed: RoundResult | null } = $props();

  const s = $derived(app.reinforce);
  const higher = $derived(s && boardFull() ? s.goals[s.step + 1] : undefined);
  const next = $derived(toNext());

  /** changed finds a change of the last round by its kind. */
  const changed = <K extends Change["kind"]>(kind: K) =>
    landed?.changes.find((c): c is Extract<Change, { kind: K }> => c.kind === kind);
  const newGoal = $derived(changed("goal"));
  const newLevel = $derived(changed("level"));
  const measuring = $derived(changed("measuring"));
  const judged = $derived(changed("struck") ?? changed("passed"));
  const hit = $derived(!!newGoal || (!!landed && reachedGoal(landed)));

  // only the difficulties the server has a mistake limit for
  const difficulties = $derived(
    HARDNESS.flatMap((h) => {
      const limit = s?.difficulties.find((d) => d.name === h)?.mistakes;
      if (h !== "" && !limit) return [];
      const rule = limit ? T.difficulty.tip.limit(limit) : T.difficulty.tip.none;
      if (h !== app.difficulty || !judged) return [{ value: h, label: T.difficulty[h], tip: rule }];
      return [{ value: h, label: T.difficulty[h], tip: changeChip(judged).text, tone: judged.kind === "struck" ? "text-bad" : "text-accent-text" }];
    }),
  );
  const goalTip = $derived.by(() => {
    const change = newGoal ?? measuring;
    if (change) return changeChip(change).text;
    if (higher) return T.goal.full(higher);
    return hit ? T.result.goalReached : undefined;
  });
  const levelTip = $derived([newLevel && `${changeChip(newLevel).text}.`, next?.said ?? T.stats.topLevel].filter(Boolean).join(" "));
  const ACCENT = "[&_[role=spinbutton]]:text-accent-text";

  function setKind(k: Kind) {
    app.kind.reinforce = k;
    keep("kind", app.kind);
  }
</script>

{#snippet bars(n: number, of: number)}
  <span class="pointer-events-none absolute top-full right-0 left-0 mt-1.5 flex gap-1" aria-hidden="true">
    {#each { length: of }, i (i)}<i class="h-1 flex-1 rounded-full {i < n ? 'bg-accent-text' : 'bg-ghost'}"></i>{/each}
  </span>
{/snippet}

{#if s}
  <span class="flex items-center gap-4 max-md:flex-wrap max-md:gap-x-3 max-md:gap-y-3">
    <span class="relative flex items-center gap-2 max-md:gap-1.5">
      <span class="lowercase">{T.goal.label}</span>
      <span class={hit ? ACCENT : ""}>
        <Picker
          label={goalTip ? `${T.goal.speed}. ${goalTip}` : T.goal.speed}
          value={s.step}
          pick={setStep}
          invite={!!higher}
          options={s.goals.map((g, i) => ({ value: i, label: T.goal.wpm(g), tip: goalTip }))}
        />
      </span>
      {#if measuring}{@render bars(measuring.n, measuring.of)}{/if}
    </span>
    <span class="relative flex items-center gap-2 max-md:gap-1.5" data-level>
      <span class="lowercase">{T.level.label}</span>
      <span class={newLevel?.up ? ACCENT : ""}>
      <Picker
        label={next ? `${T.level.label}. ${T.standing(next.passes, next.up)}` : T.level.label}
        value={app.level}
        pick={setLevel}
        options={s.wordLevels.map((n, i) => ({ value: i + 1, label: T.words(n), tip: levelTip }))}
      />
      </span>
      {#if next}{@render bars(next.passes, next.up)}{/if}
    </span>
    <Segmented
      label={T.kind.label}
      value={app.kind.reinforce}
      pick={setKind}
      options={KINDS.map((k) => ({ value: k, label: T.kind[k], tip: T.kind.tip[k] }))}
    />
    <Segmented
      label={T.difficulty.label}
      value={app.difficulty}
      pick={(d) => {
        app.difficulty = d;
        keep("difficulty", d);
      }}
      options={difficulties}
    />
  </span>
{/if}
