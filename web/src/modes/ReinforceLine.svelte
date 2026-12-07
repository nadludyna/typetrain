<script lang="ts">
  // Reinforce's rail over the text: the word levels, yours the station, the run as far as your rounds at the goal
  // have taken you toward the next level, through a dot on the line for each round it asks for at the goal. A level
  // is a button: a click picks it; the next one's tip says what opens it. On the right the speed goal, a
  // picker, marked when the round on the page reached it. In the stats the right says how much of the level is
  // yours already: its words typed fast and right.
  import { post } from "../core/api";
  import type { Step } from "../core/api-types";
  import { app } from "../core/state.svelte";
  import { T } from "../core/texts.svelte";
  import { toast } from "../ui/messages.svelte";
  import Picker from "../ui/Picker.svelte";
  import Rail from "../ui/Rail.svelte";
  import { tip } from "../ui/tip";
  import { refreshReinforce, setLevel } from "./reinforce";

  let { quiet = false, stats = false }: { quiet?: boolean; stats?: boolean } = $props();

  const s = $derived(app.reinforce);
  // the standing counts the last run of rounds at one level: toward the next level only while that is the one picked
  const standing = $derived(s && s.standing.level === app.level ? s.standing : null);
  const nextWords = $derived(s?.wordLevels[app.level]);
  const up = $derived(standing?.passesUp ?? s?.standing.passesUp ?? 0);
  const passes = $derived(standing?.passes ?? 0);
  const toNext = $derived(nextWords ? T.toNext(Math.max(0, up - passes), T.words(nextWords)) : undefined);
  const stations = $derived(
    (s?.wordLevels ?? []).map((n, i) => ({
      label: T.words(n),
      pick: i + 1 === app.level ? undefined : () => setLevel(i + 1),
      tip: i === app.level ? toNext : undefined, // the next level says what opens it
    })),
  );

  // the speed goal, picked by hand: the server keeps the step, and the stats follow
  function setStep(step: number) {
    post<Step>("/api/reinforce/step", { step })
      .then(refreshReinforce)
      .catch(() => toast(T.server));
  }
</script>

{#if s}
  <Rail
    {stations}
    here={app.level - 1}
    run={standing ? standing.passes / standing.passesUp : 0}
    label={T.level.label}
    noteTip={toNext}
    rounds={nextWords ? up : 0}
    {quiet}
  >
    {#snippet note()}{#if !nextWords}{T.stats.topLevel}{/if}{/snippet}
    {#snippet aside()}
      {#if stats}
        {@const words = s.wordLevels[app.level - 1] ?? 0}
        {#if words}<span class="tabular-nums"><b class="font-semibold text-ink">{s.owned[app.level - 1] ?? 0}</b> / {words} {T.stats.owned}</span>{/if}
      {:else}
      <span class="lowercase">{T.goal.label}</span>
      <!-- the round on the page reached the goal: the goal turns green, so nothing comes and nothing moves -->
      <span class={app.speedGoalHit ? "[&_[role=spinbutton]]:text-good-text" : ""} use:tip={app.speedGoalHit ? T.result.goalReached : undefined}>
        <Picker quiet label={app.speedGoalHit ? `${T.goal.speed}: ${T.result.goalReached}` : T.goal.speed} value={s.step} pick={setStep} options={s.goals.map((g, i) => ({ value: i, label: T.goal.wpm(g) }))} />
      </span>
      {/if}
    {/snippet}
  </Rail>
{/if}
