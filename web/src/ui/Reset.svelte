<script lang="ts">
  // The reset: a button of the footer, once there is something to erase, and the panel it opens over itself. Its buttons
  // say what they erase, so a click on one is the yes; the focus is on the cancel. The mode on the screen comes first, then
  // everything. Basics has no way of its own: its steps are gone through again from their own list at any time.
  import { dropUnsaved, type Erase, post } from "../core/api";
  import { progressOf } from "../core/basics";
  import { app } from "../core/state.svelte";
  import { T } from "../core/texts";
  import { refreshAll } from "../modes/refresh";
  import { dismiss, toast } from "./messages.svelte";
  import { once } from "./once";
  import { Panel, PANEL } from "./panel.svelte";

  const panel = new Panel<"ways">();

  const counts = $derived({ learn: app.learn?.history.count ?? 0, practice: app.practice?.history.count ?? 0 });
  const rounds = $derived(counts.learn + counts.practice);
  const here = $derived((["learn", "practice"] as const).find((mode) => mode === app.screen && counts[mode]));
  // the rounds of Basics are in no stats: only the browser knows of them
  const basics = $derived(progressOf(app.basics));
  const begun = $derived(rounds > 0 || basics.round > 0 || basics.done.length > 0 || basics.laps.length > 0);
  // the round on the screen stops while the question is open and until the answer to it is there
  $effect(() => {
    app.resetting = panel.view !== "" || panel.busy;
  });

  async function erase(what: Erase) {
    panel.busy = true;
    panel.close();
    try {
      await post(what === "all" ? "/api/reset" : `/api/${what}/reset`);
      dropUnsaved(what);
      for (const old of [T.server, T.save.failed, T.data.erased.learn, T.data.erased.practice]) dismiss(old); // no longer true, or said again
      // it is erased: stats that do not come say so, not that the reset failed
      await refreshAll(what).catch(() => toast(T.server));
      toast(T.data.erased[what]);
    } catch {
      toast(T.server); // nothing was erased
    } finally {
      panel.busy = false;
    }
  }
  const BIN = "M4 6.5h16M9 6.5V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2.5M6 6.5l.8 12.6a2 2 0 0 0 2 1.9h6.4a2 2 0 0 0 2-1.9L18 6.5";
</script>

<!-- the panel hangs from the footer's right end (App.svelte), so it is as wide as it needs in a narrow window too -->
<div bind:this={panel.root} class="contents" data-reset>
  <button bind:this={panel.opener} type="button" class="tab quiet erase -mr-2.5 ml-auto flex gap-1.5 px-2.5 portrait:max-[24rem]:-mr-0.75" aria-expanded={panel.view !== ""} aria-controls="reset" disabled={!begun} onclick={once(() => panel.toggle("ways"))}><svg class="opacity-85" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d={BIN} /></svg><span>{T.data.resetButton}</span></button>
  {#if panel.shown()}
    <div id="reset" class="{PANEL} right-0 bottom-[calc(50%+26px)] w-[236px] gap-1.5" role="dialog" aria-label={T.data.resetButton} aria-describedby="reset-asks" inert={!panel.view}>
      <p id="reset-asks" class="pb-1 text-(length:--note) leading-5 text-sub">{T.data.forGood}</p>
      {#if here}{@render way(here)}{/if}
      {@render way("all")}
      <button bind:this={panel.no} type="button" class="ctl h-8 flex-none rounded-lg px-3 text-(length:--note) font-semibold" onclick={() => panel.close()}>{T.data.cancel}</button>
    </div>
  {/if}
</div>

{#snippet way(what: Erase)}
  <button type="button" class={["way", { every: what === "all" }, "h-8 flex-none rounded-lg px-3 text-(length:--note) font-semibold whitespace-nowrap"]} onclick={() => erase(what)}>{T.data.reset[what]}</button>
{/snippet}

<style>
  /* red says that it erases: in the panel, and on the button only while the pointer is on it or it is open */
  .way {
    background: color-mix(in oklab, var(--bad) 14%, transparent);
    color: color-mix(in oklab, var(--bad) 80%, var(--ink)); /* 4.5:1 on its own red */
  }
  .way:hover {
    background: color-mix(in oklab, var(--bad) 20%, transparent);
    color: color-mix(in oklab, var(--bad) 65%, var(--ink));
  }
  /* everything is another size of loss than one stage: whole in red, and apart from it */
  .every {
    background: var(--bad);
    color: var(--on-accent);
  }
  .every:hover {
    background: color-mix(in oklab, var(--bad) 88%, var(--ink));
    color: var(--on-accent);
  }
  .way:not(.every) {
    margin-bottom: 8px;
  }
  .erase:not(:disabled):is(:hover, [aria-expanded="true"]) {
    color: var(--bad);
  }
</style>
