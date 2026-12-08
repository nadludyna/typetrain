<script lang="ts">
  // Reinforce's switches, under the text until the round's first key: the speed goal, the kind of round and the
  // difficulty, quiet words in one line, so what a round is stands beside the round it changes. The goal is a picker,
  // marked when the round on the page reached it; a change of kind or difficulty starts a new round.
  import { post } from "../core/api";
  import type { Step } from "../core/api-types";
  import { app, HARDNESS, KINDS, type Kind, keep } from "../core/state.svelte";
  import { T } from "../core/texts.svelte";
  import { toast } from "../ui/messages.svelte";
  import Picker from "../ui/Picker.svelte";
  import Segmented from "../ui/Segmented.svelte";
  import { tip } from "../ui/tip";
  import { refreshReinforce } from "./reinforce";

  const s = $derived(app.reinforce);

  // the difficulties the page has words for, each with the mistake limit the server gives it
  const difficulties = $derived(
    HARDNESS.flatMap((h) => {
      const limit = s?.difficulties.find((d) => d.name === h)?.mistakes;
      if (h !== "" && !limit) return [];
      return [{ value: h, label: T.difficulty[h], tip: limit ? T.difficulty.tip.limit(limit) : T.difficulty.tip.none }];
    }),
  );

  function setKind(k: Kind) {
    app.kind.reinforce = k;
    keep("kind", app.kind);
  }

  // the speed goal, picked by hand: the server keeps the step, and the stats follow
  function setStep(step: number) {
    post<Step>("/api/reinforce/step", { step })
      .then(refreshReinforce)
      .catch(() => toast(T.server));
  }
</script>

{#if s}
  <span class="flex items-center gap-7 max-md:flex-wrap max-md:justify-center max-md:gap-x-5 max-md:gap-y-1">
    <span class="flex items-center gap-1.5">
      <span class="lowercase">{T.goal.label}</span>
      <!-- the round on the page reached the goal: the goal turns green, so nothing comes and nothing moves -->
      <span class={app.speedGoalHit ? "[&_[role=spinbutton]]:text-good-text" : ""} use:tip={app.speedGoalHit ? T.result.goalReached : undefined}>
        <Picker
          quiet
          label={app.speedGoalHit ? `${T.goal.speed}: ${T.result.goalReached}` : T.goal.speed}
          value={s.step}
          pick={setStep}
          options={s.goals.map((g, i) => ({ value: i, label: T.goal.wpm(g) }))}
        />
      </span>
    </span>
    <Segmented
      quiet
      label={T.kind.label}
      value={app.kind.reinforce}
      pick={setKind}
      options={KINDS.map((k) => ({ value: k, label: T.kind[k], tip: T.kind.tip[k] }))}
    />
    <Segmented
      quiet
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
