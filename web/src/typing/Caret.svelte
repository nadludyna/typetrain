<script lang="ts">
  // The caret of every mode: a vertical bar at the left edge of the character to type. Its parent sets the text's font
  // (app.css, typed) and is the positioned box the first character stands in. The element is one character cell in
  // size and moves by percents of itself, so it stays on its character when the font or the zoom changes.
  let {
    col,
    row = 0,
    line,
    rival = 0,
    chases = false,
  }: {
    col: number;
    row?: number;
    /** changes with the line of text: on another line the caret appears at once, along one it glides */
    line: unknown;
    /** the other caret of a race: it goes evenly, and this is how often it is moved, in ms */
    rival?: number;
    /** it comes from behind, to catch the typist */
    chases?: boolean;
  } = $props();

  // rounded to whole pixels of the screen: between two pixels the bar would be soft, and differently at each letter
  const cells = (n: number) => `round(${n * 100}%, 1px / var(--zoom))`;
</script>

{#key line}<i aria-hidden="true" class={{ rival, chases }} data-caret={rival ? undefined : ""} data-rival={rival ? "" : undefined} style:translate="{cells(col)} {cells(row)}" style:--each="{rival}ms"></i>{/key}

<style>
  i {
    position: absolute;
    top: 0;
    left: 0;
    height: 1lh;
    font-style: normal; /* an italic character may be rounded to another width, and the caret then falls behind */
    /* a gentle in-out; a key pressed during the glide starts the next one from where the caret is */
    transition: translate 85ms
      linear(0, 0.0281, 0.0669, 0.111, 0.1591, 0.2102, 0.264, 0.3201, 0.3783, 0.4383, 0.5, 0.5617, 0.6217, 0.6799,
        0.736, 0.7898, 0.8409, 0.889, 0.9331, 0.9719, 1);
    will-change: translate;
    pointer-events: none;
  }
  .rival {
    transition: translate var(--each) linear;
  }
  /* a hidden character gives the cell the width the browser gives the letters */
  i::after {
    content: "0";
    visibility: hidden;
  }
  /* in the space between two characters, from the top of the tallest letter to the end of the longest tail, over the line
     that marks a mistake (app.css): 3px wide at the text's full size, a whole number of the screen's pixels. That is all
     the room there is: only the w is so wide that its tip reaches the bar, and it is drawn over it */
  i::before {
    --wide: round(1em / 12, var(--dot));
    content: "";
    position: absolute;
    top: calc(50% - 0.47em);
    left: calc(-1 * var(--wide));
    width: var(--wide);
    height: 1em;
    border-radius: 0.04em;
    background: var(--accent-line);
  }
  i.rival::before {
    background: var(--sub);
    opacity: 0.55;
  }
  i.chases::before {
    background: var(--bad);
    opacity: 1;
  }
  @media (forced-colors: active) {
    /* the browser paints a plate under every text: the caret stands over the letters' one, and its own cell has none, as
       that would cover the letter in it */
    i {
      z-index: 1;
      forced-color-adjust: none;
    }
    i::before {
      background: CanvasText;
    }
  }
</style>
