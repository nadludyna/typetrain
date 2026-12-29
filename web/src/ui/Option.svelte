<script lang="ts">
  // One value of a choice on the row over the text (how many words, how long a round is): a radio button that shows its
  // value alone. While a round is typed it takes no click.
  import { app } from "../core/state.svelte";

  let { group, value, label, name, on, pick }: {
    /** the choice it is a value of */
    group: string;
    value: string;
    label: string;
    /** the value in words */
    name: string;
    on: boolean;
    pick: () => void;
  } = $props();
</script>

<!-- a click with the mouse leaves no focus: the next key belongs to the text -->
<label class={["option", { on }]}
  ><input type="radio" name={group} {value} checked={on} disabled={app.calm} aria-label={name} onchange={pick} onpointerup={(e) => e.currentTarget.blur()} /><span aria-hidden="true">{label}</span></label
>

<style>
  .option {
    position: relative;
    display: grid;
    height: 30px;
    padding-inline: 5px;
    place-items: center;
    border-radius: 7px;
    color: var(--sub);
    cursor: pointer;
    font: 500 15px/20px var(--font-ui);
    font-variant-numeric: tabular-nums;
    transition: color 120ms var(--ease);
  }
  .option:hover {
    color: var(--ink);
  }
  .option.on {
    background: var(--ghost);
    color: var(--ink);
    font-weight: 600;
  }
  input {
    position: absolute;
    inset: 0;
    margin: 0;
    appearance: none;
    cursor: inherit;
    outline: none;
  }
  .option:has(:focus-visible) {
    outline: 2px solid var(--color-accent-text);
    outline-offset: 1px;
  }
  @media (max-width: 59.94em) {
    .option {
      padding-inline: 3px;
      font-size: 14px;
    }
  }
  @media (min-width: 40em) and (max-width: 47.94em) {
    .option {
      padding-inline: 2px;
      font-size: 13px;
    }
  }
  @media (forced-colors: active) {
    .option.on {
      forced-color-adjust: none;
      background: Highlight;
      color: HighlightText;
    }
  }
</style>
