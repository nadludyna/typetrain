<script lang="ts">
  // The reset: a button of the footer, once there is something to erase, and the panel it opens over itself. The panel says what
  // each way erases, so a click on one is the yes; the focus is on the cancel.
  import { dropUnsaved, post } from "../core/api";
  import { progressOf } from "../core/basics";
  import { app } from "../core/state.svelte";
  import { T } from "../core/texts.svelte";
  import { refreshAll } from "../modes/refresh";
  import { dismiss, toast } from "./messages.svelte";
  import { once } from "./once";
  import { Panel, PANEL, ROW } from "./panel.svelte";

  const panel = new Panel<"ways">();

  const learnRounds = $derived(app.learn?.history.count ?? 0);
  const rounds = $derived(learnRounds + (app.practice?.history.count ?? 0));
  // the rounds of Basics are in no stats: only the browser knows of them
  const basics = $derived(progressOf(app.basics));
  const begun = $derived(rounds > 0 || basics.round > 0 || basics.done.length > 0);
  // the round on the screen stops while the question is open and until the answer to it is there
  $effect(() => {
    app.resetting = panel.view !== "" || panel.busy;
  });

  async function erase(what: "learn" | "all") {
    panel.busy = true;
    panel.close();
    try {
      await post(what === "learn" ? "/api/learn/reset" : "/api/reset");
      dropUnsaved(what);
      for (const old of [T.server, T.save.failed, T.data.learnErased]) dismiss(old); // no longer true, or said again
      // it is erased: stats that do not come say so, not that the reset failed
      await refreshAll(what).catch(() => toast(T.server));
      toast(what === "learn" ? T.data.learnErased : T.data.allErased);
    } catch {
      toast(T.server); // nothing was erased
    } finally {
      panel.busy = false;
    }
  }
  const RESET = "M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5";
</script>

<!-- the panel hangs from the footer's left end (App.svelte), so it is as wide as it needs in a narrow window too -->
<div bind:this={panel.root} class="contents" data-reset>
  <button bind:this={panel.opener} type="button" class="tab quiet -ml-2.5 flex gap-1.5 px-2.5 max-[24rem]:-ml-0.75" aria-expanded={panel.view !== ""} aria-controls="reset" disabled={!begun} onclick={once(() => panel.toggle("ways"))}><svg class="opacity-85" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d={RESET} /></svg><span>{T.data.resetButton}</span></button>
  {#if panel.shown()}
    {#if learnRounds}
      <div id="reset" class="{PANEL} bottom-[calc(50%+26px)] left-0 w-[400px] gap-1.5" role="dialog" aria-label={T.data.resetButton} inert={!panel.view}>
        {@render way(T.data.restartLearn, T.data.confirmLearn, "learn")}
        {@render way(T.data.reset, T.data.confirmReset, "all")}
        <div class="flex justify-end"><button bind:this={panel.no} type="button" class={ROW} onclick={() => panel.close()}>{T.data.cancel}</button></div>
      </div>
    {:else}
      <div id="reset" class="{PANEL} bottom-[calc(50%+26px)] left-0 w-[340px]" role="dialog" aria-label={T.data.resetButton} aria-describedby="reset-asks" inert={!panel.view}>
        <p id="reset-asks" class="px-3 py-1.5 text-pretty">{T.data.confirmReset}</p>
        <div class="flex justify-end">
          <button bind:this={panel.no} type="button" class={ROW} onclick={() => panel.close()}>{T.data.cancel}</button>
          <button type="button" class="{ROW} font-semibold text-bad" onclick={() => erase("all")}>{T.data.reset}</button>
        </div>
      </div>
    {/if}
  {/if}
</div>

{#snippet way(name: string, erases: string, what: "learn" | "all")}
  <button type="button" class="flex flex-col gap-0.5 rounded-lg bg-(--key) px-3 py-2 text-left hover:bg-bad-soft" onclick={() => erase(what)}>
    <span class="font-semibold text-bad lowercase">{name}</span>
    <span class="text-pretty text-sub">{erases}</span>
  </button>
{/snippet}
