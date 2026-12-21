<script lang="ts">
  // Practice's word levels, a row of keys over the letters: ten of them, where a board has its numbers. The levels
  // behind you are full; yours stands on the accent's plate and fills with your rounds at the goal; the one that opens
  // next is ringed, and says in its tip what opens it. A click on a level picks it. Nothing of it changes while a round
  // is typed, so it goes while you type.
  import { app } from "../core/state.svelte";
  import { T } from "../core/texts.svelte";
  import Strip, { type Item } from "../ui/Strip.svelte";
  import { setLevel, toNext } from "./reinforce";

  let { quiet = false }: { quiet?: boolean } = $props();

  const s = $derived(app.reinforce);
  const next = $derived(toNext());
  const items = $derived(
    (s?.wordLevels ?? []).map((n, i): Item => {
      const [here, at] = [i + 1 === app.level, i + 1 < app.level];
      return {
        label: T.words(n),
        fill: at ? 1 : here ? (next ? next.passes / next.up : 1) : 0,
        work: here,
        ahead: i === app.level,
        closed: i > app.level,
        pick: here ? undefined : () => setLevel(i + 1),
        tip: here || i === app.level ? next?.said : undefined,
        name: `${T.level.label}: ${T.words(n)}`,
      };
    }),
  );
</script>

{#if s}<Strip {items} label={T.level.label} {quiet} />{/if}
