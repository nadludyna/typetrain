<script lang="ts">
  // The footer, as wide as the board. In the middle the keys of the screen that no button names; a message of the page
  // takes their place (ui/Toasts.svelte), and a page still on its way says so there. In the right corner, while a mode's
  // stats are open, the progress data (starting over, export and import); while the guide is, the source code. The outer
  // columns are equal, so the keys stand in the middle of the page, unless the words in the corner need more: they never
  // take a second line, which would move the board.
  import { app, type Mode } from "../core/state.svelte";
  import { cardUp } from "../core/route.svelte";
  import { T } from "../core/texts.svelte";
  import Data from "../screens/Data.svelte";
  import { toasts } from "./messages.svelte";

  let { ready, mode, over, asking }: {
    /** the screen is on the page: until then it has no keys to name */
    ready: boolean;
    mode: Mode | null;
    /** what is open over the screen */
    over: "" | "guide" | "stats";
    /** the first visit's question is on the screen */
    asking: boolean;
  } = $props();
  const data = $derived(over === "stats" && !!mode);

  const away = $derived(app.calm ? "away" : "");

  // only a slow start says that it is loading: a usual one is over before the word could be read
  const LOADING_MS = 1000;
  let slow = $state(false);
  $effect(() => {
    if (ready) return;
    const timer = setTimeout(() => (slow = true), LOADING_MS);
    return () => {
      clearTimeout(timer);
      slow = false;
    };
  });

  // hints to read, not buttons: each key works by itself
  interface Hint {
    chip: string;
    label: string;
    /** the hint that takes turns with this one: its room is kept, so the hints beside them do not move */
    turns?: Hint;
  }
  // A card, the first question and the guide take the keys and name their own
  const hints: Hint[] = $derived.by(() => {
    if (over === "stats") return [{ chip: "esc", label: T.stats.back }];
    if (!ready || cardUp() || asking || over) return [];
    if (!mode)
      return [
        { chip: "← →", label: T.footer.steps },
        { chip: "esc", label: T.welcome.skip },
      ];
    const next = { chip: "tab", label: T.result.next };
    const details = { chip: "enter", label: T.result.details };
    const back = { chip: "esc", label: T.stats.back };
    if (app.resultOpen) return [next, { ...back, turns: details }];
    if (app.lastRound) return [next, { ...details, turns: back }];
    return [{ chip: "tab", label: T.result.again }];
  });
</script>

{#snippet hint(h: Hint, look = "")}
  <span class="flex items-center gap-1.5 px-2 [grid-area:1/1] {look}"><kbd class="kbd">{h.chip}</kbd>{h.label}</span>
{/snippet}

<footer class="mx-auto grid w-full max-w-[calc(var(--board-w)*1px+64px)] grid-cols-[1fr_auto_minmax(max-content,1fr)] items-center gap-6 px-8 pt-3 pb-6 font-ui text-[14px] font-medium text-faint max-sm:grid-cols-[minmax(min-content,1fr)_auto] max-sm:gap-2 max-sm:px-4 max-sm:pb-3 snug:pt-0.5 snug:pb-2 tiny:pb-1">
  <span class="max-sm:hidden"></span>
  <!-- the height is fixed, so the footer is as tall with no keys to name as with them; a very narrow window has room for
       two rows of them -->
  <div class="calm flex h-8 flex-wrap content-center items-center justify-center gap-x-2 gap-y-1.5 max-sm:-ml-2 max-sm:justify-start max-[26.4rem]:h-14 phone:invisible {away} {toasts.length ? 'opacity-0' : ''}" data-keys>
    {#if slow}<span class="appear" role="status">{T.footer.loading}</span>{/if}{#each hints as h (h.chip + h.label)}
      <span class="appear grid whitespace-nowrap lowercase">{@render hint(h)}{#if h.turns}{@render hint(h.turns, "invisible")}{/if}</span>
    {/each}
  </div>

  <div class="calm flex items-center justify-self-end {away}">
    {#if data}<Data />{:else if over === "guide"}<a
      href="https://github.com/nadludyna/typetrain"
      target="_blank"
      rel="noreferrer"
      aria-label={T.footer.github}
      class="icon-button -my-0.5 snug:my-0 snug:h-8"
    >
      <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"
        ><path
          d="M12 2a10 10 0 0 0-3.2 19.5c.5.1.7-.2.7-.5v-1.7c-2.8.6-3.4-1.3-3.4-1.3-.5-1.2-1.1-1.5-1.1-1.5-.9-.6.1-.6.1-.6 1 .1 1.5 1 1.5 1 .9 1.5 2.3 1.1 2.9.8.1-.6.3-1.1.6-1.3-2.2-.3-4.6-1.1-4.6-5 0-1.1.4-2 1-2.7-.1-.3-.4-1.3.1-2.7 0 0 .8-.3 2.7 1a9.4 9.4 0 0 1 5 0c1.9-1.3 2.7-1 2.7-1 .5 1.4.2 2.4.1 2.7.6.7 1 1.6 1 2.7 0 3.9-2.4 4.7-4.6 5 .4.3.7.9.7 1.9v2.8c0 .3.2.6.7.5A10 10 0 0 0 12 2z"
        /></svg
      >
    </a>{/if}
  </div>
</footer>
