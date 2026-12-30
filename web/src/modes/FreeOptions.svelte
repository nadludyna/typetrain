<script lang="ts">
  // What a round of free typing is made of, on one row over the text: how many of the most common words, and how long it is,
  // in words or in seconds. Every value is in sight, and a click takes it. While a round is typed the row steps back and
  // takes no click: a pick begins a new round, so a stray one would lose this one.
  import { app } from "../core/state.svelte";
  import { T } from "../core/texts.svelte";
  import Option from "../ui/Option.svelte";
  import { freeLength, freeLevel, LENGTHS, setLength, setLevel } from "./free";
  import { type Length, lengthId } from "./source";

  let {}: { fresh: string } = $props(); // no letter opens here

  const now = $derived(lengthId(freeLength()));
  const unit = ({ kind, n }: Length) => (kind === "time" ? T.round.seconds(n) : T.round.unit(n));
</script>

<div class={["options", { away: app.calm }]}>
  <div class="group" role="radiogroup" aria-label={T.settings.words} aria-disabled={app.calm}>
    <span class="unit" aria-hidden="true" data-top>{T.level.top}</span>
    {#each app.free?.wordLevels ?? [] as n, i (n)}<Option group="level" value={`${n}`} label={T.words(n)} name={T.level.name(T.words(n))} on={i + 1 === freeLevel()} pick={() => setLevel(i + 1)} />{/each}
  </div>
  <div class="group lengths" role="radiogroup" aria-label={T.settings.round} aria-disabled={app.calm}>
    {#each ["words", "time"] as const as kind (kind)}
      <span class="kind">
        {#each LENGTHS.filter((l) => l.kind === kind) as l (l.n)}<Option group="round" value={lengthId(l)} label={`${l.n}`} name={`${l.n} ${unit(l)}`} on={lengthId(l) === now} pick={() => setLength(l)} />{/each}
        <span class="unit" aria-hidden="true">{kind === "time" ? T.live.seconds : unit({ kind, n: 60 })}</span>
      </span>
    {/each}
  </div>
</div>

<style>
  .options {
    --option-room: 5px;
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
    margin-left: auto;
  }
  .unit {
    padding-inline: 5px;
    color: var(--faint);
    font-size: 15px;
    font-weight: 500;
    line-height: 20px;
  }
  /* one line still, in smaller words */
  @media (max-width: 59.94em) {
    .options {
      --option-room: 3px;
      --option-size: 14px;
      column-gap: 6px;
      margin-inline: -3px;
    }
    .unit {
      padding-inline: 3px;
      font-size: 14px;
    }
    .kind + .kind {
      margin-left: 4px;
    }
  }
  @media (min-width: 40em) and (max-width: 47.94em) {
    .options {
      --option-room: 2px;
      --option-size: 13px;
      column-gap: 2px;
    }
    .unit {
      padding-inline: 2px;
      font-size: 13px;
    }
  }
  /* no room for every word: the numbers of the first group say enough without theirs */
  @media (min-width: 40em) and (max-width: 41.94em) {
    [data-top] {
      display: none;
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
