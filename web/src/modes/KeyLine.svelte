<script lang="ts">
  // What the line on a key's side is, said on the board's own label beside two keys to go by: one on its way and one whose
  // line has run to its end. Without it the lines could be read only by pointing at a key.
  import { app, type Mode } from "../core/state.svelte";
  import { T } from "../core/texts.svelte";
  import { isAccuracy } from "./learn";
  import { speedGoal } from "./practice";

  let { mode, example = false }: {
    mode: Mode;
    /** the keys are the guide's example, of letters that are still opening */
    example?: boolean;
  } = $props();
  const level = $derived(example || isAccuracy() ? T.line.accuracy : T.line.mastery);
  const goal = $derived(speedGoal());
  const end = $derived(mode === "learn" ? T.line.mastered(app.learn?.mastery ?? 95) : goal && T.line.goal(goal));
</script>

{#snippet key(way: number)}<span class="hue key" aria-hidden="true"><i style:width="{way}%"></i></span>{/snippet}

<p id="board-says" class="flex flex-wrap items-center gap-x-5 text-[14px] leading-[20px] whitespace-nowrap text-sub"
  ><span class="item">{@render key(45)}{mode === "learn" ? level : T.line.speed}</span>{" "}{#if end}<span class="item">{@render key(100)}{end}</span>{/if}</p
>

<style>
  .item {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .key {
    --c: var(--green);
    position: relative;
    width: 22px;
    height: 17px;
    border-radius: 5px;
    background: linear-gradient(var(--open-face) 13px, var(--rail) 13px);
    overflow: hidden;
  }
  .key i {
    position: absolute;
    bottom: 0;
    left: 0;
    height: 4px;
    background: var(--open-side);
  }
  @media (forced-colors: active) {
    .key {
      outline: 1px solid CanvasText;
      outline-offset: -1px;
    }
    .key i {
      forced-color-adjust: none;
      background: CanvasText;
    }
  }
</style>
