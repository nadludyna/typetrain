<script lang="ts">
  // A ring that closes as something gets done: a step of Basics, the way to the next letter in Learn. It fills its parent.
  let { way }: { /** how much is done, 0 to 1 */ way: number } = $props();

  const AROUND = 100; // the length of the whole ring, as the drawing counts it
</script>

<svg class="around" viewBox="0 0 36 36" fill="none" aria-hidden="true">
  <circle cx="18" cy="18" r="16" />
  <!-- with nothing done its round ends would still be a dot -->
  <circle class="run" class:none={way <= 0} cx="18" cy="18" r="16" pathLength={AROUND} style:stroke-dashoffset={AROUND * (1 - way)} />
</svg>

<style>
  .around {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    rotate: -90deg; /* it begins at the top */
    pointer-events: none;
  }
  circle {
    stroke: var(--ring, var(--ghost));
    stroke-width: 3;
  }
  .run {
    stroke: var(--progress);
    stroke-dasharray: 100;
    stroke-linecap: round;
    transition: stroke-dashoffset 420ms var(--ease);
  }
  .none {
    visibility: hidden;
  }
  @media (forced-colors: active) {
    circle {
      stroke: GrayText;
    }
    .run {
      stroke: Highlight;
    }
  }
</style>
