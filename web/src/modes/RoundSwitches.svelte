<script lang="ts">
  // The settings of a Practice round, in the head row until its first key: the speed goal, how common the words are,
  // the length of the round (its values name themselves) and how many mistakes it allows. Each says in its tip what the
  // choice does. A setting that the last round changed is in the accent, or in red when the mistake limit ended the
  // round. The line in a value counts rounds: to the next word level, or the first rounds, which set the goal.
  import type { Snippet } from "svelte";
  import { app, HARDNESS, keep } from "../core/state.svelte";
  import { T } from "../core/texts.svelte";
  import { boardFull } from "../typing/caps";
  import Picker from "../ui/Picker.svelte";
  import Segmented from "../ui/Segmented.svelte";
  import { ROUND_WORDS } from "./letters";
  import { changeChip } from "./look";
  import { setLevel, setRound, setStep, sprintSeconds, toNext } from "./practice";
  import { type Change, reachedGoal, type RoundResult } from "./result";

  let { landed }: { landed: RoundResult | null } = $props();

  const s = $derived(app.practice);
  // the goal above, recommended once every key keeps the pace of this one. The board follows a picked goal a moment
  // later (setStep), and says nothing about it before
  const higher = $derived(s && s.goal === s.goals[s.step] && boardFull() ? s.goals[s.step + 1] : undefined);
  const next = $derived(toNext());

  /** changed finds a change of the last round by its kind. */
  const changed = <K extends Change["kind"]>(kind: K) =>
    landed?.changes.find((c): c is Extract<Change, { kind: K }> => c.kind === kind);
  const newGoal = $derived(changed("goal"));
  const newLevel = $derived(changed("level"));
  const measuring = $derived(changed("measuring"));
  const judged = $derived(changed("struck") ?? changed("passed"));

  const goalNote = $derived.by(() => {
    const change = newGoal ?? measuring;
    if (change) return changeChip(change).text;
    if (higher) return T.goal.full(higher);
    return T.goal.tip;
  });
  const levelNote = $derived(
    [newLevel && `${changeChip(newLevel).text}.`, T.level.tip(T.words(s?.wordLevels[app.level - 1] ?? 0)), next ? `${next.said}.` : T.stats.topLevel]
      .filter(Boolean)
      .join(" "),
  );
  const lengths = $derived([
    { value: 0, label: T.round.words(ROUND_WORDS), tip: next ? T.round.tip.words : undefined },
    ...(s?.sprints ?? []).map((n) => ({ value: n, label: `${n} ${T.live.seconds}`, tip: T.round.tip.sprint })),
  ]);
  // only the limits the server has; the label is how many mistakes the round allows, one less than the one that ends it
  const limits = $derived(
    HARDNESS.flatMap((value) => {
      const limit = s?.difficulties.find((d) => d.name === value)?.mistakes;
      if (value !== "" && !limit) return [];
      const option = limit
        ? { value, label: `${limit - 1}`, tip: T.mistakes.tip.limit(limit) }
        : { value, label: "∞", name: T.mistakes.none, tip: T.mistakes.tip.none };
      if (value !== app.difficulty || !judged) return [option];
      return [{ ...option, tip: `${changeChip(judged).text}. ${option.tip}`, tone: judged.kind === "struck" ? "text-bad" : "text-accent-text" }];
    }),
  );
</script>

{#snippet setting(label: string, control: Snippet)}
  <span class="flex items-center gap-1.5"><span class="pb-0.5 font-ui whitespace-nowrap lowercase" aria-hidden="true">{label}</span>{@render control()}</span>
{/snippet}

{#snippet goal()}
  {#if s}<Picker
    label={T.goal.speed}
    note={goalNote}
    value={s.step}
    pick={setStep}
    progress={measuring}
    accent={!!newGoal || (!!landed && reachedGoal(landed))}
    invite={!!higher}
    options={s.goals.map((g, i) => ({ value: i, label: T.goal.wpm(g) }))}
  />{/if}
{/snippet}
{#snippet level()}
  <Picker
    label={T.level.label}
    note={levelNote}
    value={app.level}
    pick={setLevel}
    progress={next ? { n: next.passes, of: next.up } : undefined}
    accent={newLevel?.up}
    options={(s?.wordLevels ?? []).map((n, i) => ({ value: i + 1, label: T.level.top(T.words(n)) }))}
  />
{/snippet}
{#snippet length()}<Segmented label={T.round.label} value={sprintSeconds()} pick={setRound} options={lengths} />{/snippet}
{#snippet mistakes()}
  <Segmented
    label={T.mistakes.label}
    value={app.difficulty}
    pick={(d) => {
      app.difficulty = d;
      keep("difficulty", d);
    }}
    options={limits}
  />
{/snippet}

{#if s}
  <span class="flex items-center justify-end gap-x-4 gap-y-2 max-[59.94rem]:max-w-[420px] max-[59.94rem]:flex-wrap max-sm:justify-start">
    {@render setting(T.goal.label, goal)}
    {@render setting(T.level.label, level)}
    {@render length()}
    {@render setting(T.mistakes.label, mistakes)}
  </span>
{/if}
