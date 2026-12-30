<script lang="ts" module>
  /** Step is one part of the way: gone, lost again or typed with a mistake, or still to come. */
  export type Step = "done" | "miss" | "";
</script>

<script lang="ts">
  // The way through a round of Learn, as wide as the text. In a round about a letter a right press takes one step, and a
  // miss gives some back. In a check every word is one.
  interface Props {
    steps: Step[];
    /** the colour of those done */
    ink: string;
    /** a wider gap after so many: from there on only the tempo counts */
    part?: number;
  }
  let { steps, ink, part = 0 }: Props = $props();
</script>

<div class="steps" style:--ink-done={ink} aria-hidden="true">
  {#each steps as step, i (i)}<i class={[step, { part: i + 1 === part }]} data-step={step}></i>{/each}
</div>

<style>
  .steps {
    display: flex;
    flex: 1;
    min-width: 0;
    align-self: center;
    gap: 4px;
  }
  i {
    flex: 1;
    height: 8px;
    border-radius: 3px;
    background: var(--ghost);
    transition: background-color 380ms var(--ease);
  }
  .part {
    margin-right: 10px;
  }
  .done {
    background: var(--ink-done);
  }
  .miss {
    background: var(--bad);
  }
  @media (forced-colors: active) {
    i {
      border: 1px solid CanvasText;
    }
    .done {
      forced-color-adjust: none;
      background: CanvasText;
    }
  }
</style>
