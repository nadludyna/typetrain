<script lang="ts">
  // Legend of the guide's keyboard: what the line on a key's side means. Two small keys show it, one on its way and one
  // whose line has run to its end.
  import { app } from "../core/state.svelte";
  import { T } from "../core/texts.svelte";
</script>

{#snippet key(way: number)}<span class="hue key" aria-hidden="true"><i style:width="{way}%"></i></span>{/snippet}

<p id="board-says" class="flex flex-wrap items-center gap-x-5 text-[14px] leading-[20px] whitespace-nowrap text-sub"
  ><span class="item">{@render key(45)}{T.line.accuracy}</span>{" "}<span class="item">{@render key(100)}{T.line.mastered(app.learn?.mastery ?? 95)}</span></p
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
