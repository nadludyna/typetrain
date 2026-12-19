<script lang="ts">
  // Starting over, at hand on every screen: a button in the footer's corner, there once there is a round to erase.
  // It opens a small panel over itself with the two ways to start over, each with what it erases said beside it:
  // Learn alone, or everything. The panel is the question: a click on a way is the yes. Esc, a click elsewhere or a
  // key typed closes it. Nothing is erased here but by the server's own restart and reset.
  import { post } from "../core/api";
  import { app } from "../core/state.svelte";
  import { T } from "../core/texts.svelte";
  import { refreshAll } from "../modes/refresh";
  import { toast } from "./messages.svelte";
  import { tip } from "./tip";

  // a counter-clockwise arrow: back to the start
  const BACK = "M3 12a9 9 0 1 0 2.6-6.4L3 8M3 3v5h5";

  let open = $state(false);
  let root = $state<HTMLElement>();
  const learnRounds = $derived((app.learn?.history.count ?? 0) > 0);
  const anyRounds = $derived(learnRounds || (app.reinforce?.history.count ?? 0) > 0);

  // a round under way takes the page, and a reset that left nothing to erase takes the button: either closes it
  $effect(() => {
    if (app.calm || !anyRounds) open = false;
  });

  async function erase(what: "learn" | "all") {
    open = false;
    try {
      await post(what === "learn" ? "/api/learn/reset" : "/api/reset");
    } catch {
      // nothing was erased: the page says why
      toast(T.server);
      return;
    }
    await refreshAll().catch(() => toast(T.server));
  }

  const act = "ctl shrink-0 rounded-md px-2 py-1 font-mono text-[13px] font-semibold whitespace-nowrap lowercase text-bad";
</script>

<!-- before the page's own keys (core/route.svelte.ts): Esc closes it and goes no further; a key typed anywhere but in
     the panel closes it and goes on to the text -->
<svelte:window
  onpointerdown={(e) => {
    if (open && root && e.target instanceof Node && !root.contains(e.target)) open = false;
  }}
  onkeydowncapture={(e) => {
    if (!open) return;
    if (e.key === "Escape") {
      e.preventDefault();
      open = false;
    } else if (!root?.contains(document.activeElement)) open = false;
  }}
/>

{#if anyRounds}
  <div class="relative" bind:this={root} data-reset>
    <button
      type="button"
      class="grid size-10 place-items-center rounded-[10px] text-faint hover:text-ink {open ? 'text-ink' : ''}"
      aria-label={T.footer.reset}
      aria-expanded={open}
      aria-controls="reset"
      use:tip={T.footer.reset}
      onclick={() => (open = !open)}
    >
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"
        ><path d={BACK} /></svg
      >
    </button>
    {#if open}
      <div
        id="reset"
        role="dialog"
        aria-label={T.footer.reset}
        class="pop absolute right-0 bottom-[calc(100%+10px)] z-30 flex w-[380px] max-w-[calc(100vw-32px)] flex-col gap-3 rounded-2xl bg-surface p-4 font-ui text-sm text-sub normal-case shadow"
      >
        {#if learnRounds}
          <div class="flex items-center justify-between gap-4">
            <span class="text-pretty">{T.settings.confirmLearn}</span>
            <button type="button" class={act} onclick={() => erase("learn")}>{T.settings.restartLearn}</button>
          </div>
        {/if}
        <div class="flex items-center justify-between gap-4">
          <span class="text-pretty">{T.settings.confirmReset}</span>
          <button type="button" class={act} onclick={() => erase("all")}>{T.settings.reset}</button>
        </div>
        <button type="button" class="ctl self-end rounded-md px-2 py-1 font-mono text-[13px] font-medium lowercase" onclick={() => (open = false)}
          >{T.settings.cancel}</button
        >
      </div>
    {/if}
  </div>
{/if}

