<script lang="ts">
  // Starting over: a word beside the export and the import. It opens a panel with the two ways to start over, Learn alone
  // or everything, each with what it erases. The panel is the confirmation: a click on a way erases. Esc, a click
  // elsewhere or a typed key closes it. It comes and goes twice a second at most, so a button hammered does not make a
  // large area flash.
  import { dropUnsaved, post } from "../core/api";
  import { app } from "../core/state.svelte";
  import { T } from "../core/texts.svelte";
  import { refreshAll } from "../modes/refresh";
  import { settled, VIEW_MS } from "../typing/board.svelte";
  import { dismiss, toast } from "../ui/messages.svelte";

  let { look, disabled }: {
    /** the classes of the words beside it */
    look: string;
    /** another panel is open in the same place */
    disabled: boolean;
  } = $props();

  let open = $state(false);
  const shown = settled(() => open, VIEW_MS);
  let root = $state<HTMLElement>();
  const learnRounds = $derived((app.learn?.history.count ?? 0) > 0);

  async function erase(what: "learn" | "all") {
    open = false;
    try {
      await post(what === "learn" ? "/api/learn/reset" : "/api/reset");
    } catch {
      // nothing was erased: the page says why
      toast(T.server);
      return;
    }
    dropUnsaved(what);
    dismiss(T.save.failed);
    await refreshAll(what).catch(() => toast(T.server));
  }
</script>

<!-- before the page's own keys (core/route.svelte.ts): Esc closes it and goes no further; a key typed anywhere but in
     the panel closes it and goes on to the page -->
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

<div bind:this={root} data-reset>
  <button type="button" class={look} {disabled} aria-expanded={open} aria-controls="reset" onclick={() => (open = !open)}>{T.footer.reset}</button>
  {#if shown()}
    <!-- closed and still on the screen for a moment, it takes no click -->
    <div
      id="reset"
      inert={!open}
      role="dialog"
      aria-label={T.footer.reset}
      class="pop floating absolute right-0 bottom-[calc(100%+8px)] z-30 flex w-[400px] max-w-[calc(100vw-32px)] flex-col gap-2 p-2"
    >
      {#if learnRounds}{@render way(T.settings.restartLearn, T.settings.confirmLearn, "learn")}{/if}
      {@render way(T.settings.reset, T.settings.confirmReset, "all")}
      <button type="button" class="ctl self-end rounded-lg px-3 py-1.5 lowercase" onclick={() => (open = false)}>{T.settings.cancel}</button>
    </div>
  {/if}
</div>

{#snippet way(name: string, erases: string, what: "learn" | "all")}
  <button type="button" class="flex flex-col gap-0.5 rounded-lg px-3 py-2 text-left hover:bg-bad-soft" aria-describedby="erases-{what}" aria-label={name} onclick={() => erase(what)}>
    <span class="font-semibold text-bad">{name}</span>
    <span id="erases-{what}" class="text-pretty text-sub">{erases}</span>
  </button>
{/snippet}
