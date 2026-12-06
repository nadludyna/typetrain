<script lang="ts">
  // Reinforce's line over the text, one row: which words (and, as dots, how
  // many rounds at the goal the next level still needs: the stats name it) and
  // the speed goal. The kind of round and how hard it takes a mistake are in the settings.
  import { post } from "../core/api";
  import type { Step } from "../core/api-types";
  import { app } from "../core/state.svelte";
  import { T } from "../core/texts.svelte";
  import ControlLine from "../ui/ControlLine.svelte";
  import Field from "../ui/Field.svelte";
  import Picker from "../ui/Picker.svelte";
  import { toast } from "../ui/messages.svelte";
  import { refreshReinforce, setLevel } from "./reinforce";

  const s = $derived(app.reinforce);

  // the speed goal, picked by hand: the server keeps the step, and the stats follow
  function setStep(step: number) {
    post<Step>("/api/reinforce/step", { step })
      .then(refreshReinforce)
      .catch(() => toast(T.server));
  }
  import { tip } from "../ui/tip";
</script>

{#if s}
  <ControlLine>
    <Field label={T.level.label}>
      <Picker
        big
        label={T.level.label}
        value={app.level}
        pick={setLevel}
        options={s.wordLevels.map((n, i) => ({ value: i + 1, label: T.words(n) }))}
      />
      <span
        class="flex gap-1"
        role="img"
        aria-label={T.standing(s.standing.passes, s.standing.passesUp)}
        use:tip={T.standing(s.standing.passes, s.standing.passesUp)}
      >
        {#each Array(s.standing.passesUp) as _, i (i)}
          <span class="size-2 rounded-full {i < s.standing.passes ? 'bg-good' : 'bg-track'}"></span>
        {/each}
      </span>
    </Field>
    <Field label={T.goal.label}>
      <!-- the round whose result is on the page reached the goal: marked on the goal itself, on its corner, so it
           takes no room in the row and nothing moves when it comes -->
      <span class="relative flex items-center">
        <Picker big label={T.goal.speed} value={s.step} pick={setStep} options={s.goals.map((g, i) => ({ value: i, label: T.goal.wpm(g) }))} />
        {#if app.speedGoalHit}<span
            class="tick absolute -top-2 -right-2 grid size-[18px] place-items-center rounded-full bg-good text-[11px] leading-none font-bold text-paper"
            role="img"
            aria-label={T.result.goalReached}
            use:tip={T.result.goalReached}>✓</span
          >{/if}
      </span>
    </Field>
  </ControlLine>
{/if}
