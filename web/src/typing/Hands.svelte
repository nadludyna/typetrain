<script lang="ts">
  // The two hands beside Learn's text or its card, level with the middle of it. They stand outside the frame, so a window
  // with no room there has none; the media query of their key (Board.svelte) and of the scrolls utility (app.css) is the
  // same.
  import Hand from "../ui/Hand.svelte";

  let { lit }: { /** the finger to press with, "" for none */ lit: string } = $props();
</script>

<span class="beside left"><Hand {lit} /></span>
<span class="beside right"><Hand right {lit} /></span>

<style>
  .beside {
    position: absolute;
    top: 50%;
    translate: 0 -50%;
    pointer-events: none;
  }
  .left {
    right: calc(100% + 44px);
  }
  .right {
    left: calc(100% + 44px);
  }
  @media (max-width: 73.99em) {
    .beside {
      display: none;
    }
  }
</style>
