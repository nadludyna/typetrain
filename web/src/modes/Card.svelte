<script module lang="ts">
  export interface Action {
    /** the keys that do it, as KeyboardEvent.key; a letter in lower case */
    keys: string[];
    /** the key the button names */
    chip: string;
    label: string;
    go: () => void;
  }
</script>

<script lang="ts">
  // A message above the board: a headline, a note and the actions, always in the same three places. A card with actions
  // takes the keyboard and stays until one of them is chosen by its key or with the mouse.
  import type { Snippet } from "svelte";
  import { fingerColor, letterOf } from "../core/keys";
  import { layer, Rank } from "../core/route.svelte";

  let { title, letter, children, actions }: { title: string; /** a letter after the title, in its finger's colour */ letter?: string; children: Snippet; actions?: Action[] } =
    $props();

  // The card opens while the user may still be typing the round before it. No key acts until the card has been open for
  // this long, and as long after the last typed character that means nothing here.
  const QUIET_MS = 500;
  let actsFrom = performance.now() + QUIET_MS;

  let row = $state<HTMLElement>();

  function onKey(e: KeyboardEvent) {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === "Tab") {
      // into the card, wherever the focus was: Tab is also the key for a new round, so it comes here out of habit, and
      // the Enter after it must not press what the page has next
      e.preventDefault();
      row?.querySelector("button")?.focus();
      return;
    }
    const char = e.key.length === 1;
    const key = char ? letterOf(e).toLowerCase() : e.key;
    const action = actions?.find((a) => a.keys.includes(key));
    if (!action && !char) return; // the browser's own key
    e.preventDefault();
    if (!action) {
      actsFrom = Math.max(actsFrom, e.timeStamp + QUIET_MS);
      // typing goes on: the next Space must not press the button Tab came to
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    } else if (!e.repeat && e.timeStamp >= actsFrom) action.go();
  }
  // svelte-ignore state_referenced_locally (a card has actions or not for its whole life)
  if (actions) layer(Rank.card, onKey);
</script>

<div class="flex flex-col items-start pt-(--head-room) short:pt-2 phone:pt-0" role={actions ? "status" : undefined}>
  <h2 class="headline">{title}{#if letter}{" "}<span class="finger-text uppercase" style:--finger={fingerColor(letter)}>{letter}</span>{/if}</h2>
  <div class="note text-pretty">{@render children()}</div>
  {#if actions}
    <div bind:this={row} class="mt-4 flex flex-wrap items-center gap-x-6 gap-y-1 text-[16px] leading-6 font-medium text-sub short:mt-1.5">
      {#each actions as a, i (a.chip)}
        <button type="button" class="ctl -mx-2 flex items-center gap-2 rounded-lg px-2 py-1.5 {i ? '' : 'text-ink'}" onclick={a.go}><kbd class="kbd">{a.chip}</kbd>{a.label}</button>
      {/each}
    </div>
  {/if}
</div>
