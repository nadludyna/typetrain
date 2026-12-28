<script lang="ts">
  // The reset: a red word in the footer, on every screen once there are rounds, and the panel it opens over itself. The
  // panel says what each way erases, so a click on one is the yes; the focus is on the cancel.
  import { dropUnsaved, post } from "../core/api";
  import { app } from "../core/state.svelte";
  import { T } from "../core/texts.svelte";
  import { refreshAll } from "../modes/refresh";
  import { dismiss, toast } from "./messages.svelte";
  import { once } from "./once";
  import { Panel, PANEL, ROW } from "./panel.svelte";
  import { tip } from "./tip";

  const panel = new Panel<"ways">();

  const learnRounds = $derived(app.learn?.history.count ?? 0);
  const rounds = $derived(learnRounds + (app.practice?.history.count ?? 0));
  // the round on the screen stops while the question is open and until the answer to it is there
  $effect(() => {
    app.resetting = panel.view !== "" || panel.busy;
  });

  const hint = $derived([...(learnRounds ? [T.data.restartLearn] : []), T.data.reset].join(", ").toLowerCase());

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
</script>

<!-- the panel hangs from the footer's left end (App.svelte), so it is as wide as it needs in a narrow window too -->
<div bind:this={panel.root} class={rounds ? "" : "invisible"} data-reset>
  <button bind:this={panel.opener} type="button" class="tab quiet danger flex" aria-label={T.data.resetButton} aria-expanded={panel.view !== ""} aria-controls="reset" use:tip={panel.view ? undefined : hint} onclick={once(() => panel.toggle("ways"))}>
    <span aria-hidden="true">{T.data.resetButton}</span>
  </button>
  {#if panel.shown()}
    <div id="reset" class="{PANEL} bottom-[calc(50%+26px)] left-0 w-[400px] gap-1.5" role="dialog" aria-label={T.data.resetButton} inert={!panel.view}>
      {#if learnRounds}{@render way(T.data.restartLearn, T.data.confirmLearn, "learn")}{/if}
      {@render way(T.data.reset, T.data.confirmReset, "all")}
      <div class="flex justify-end"><button bind:this={panel.no} type="button" class={ROW} onclick={() => panel.close()}>{T.data.cancel}</button></div>
    </div>
  {/if}
</div>

{#snippet way(name: string, erases: string, what: "learn" | "all")}
  <button type="button" class="flex flex-col gap-0.5 rounded-lg bg-(--key) px-3 py-2 text-left hover:bg-bad-soft" aria-describedby="erases-{what}" aria-label={name} onclick={() => erase(what)}>
    <span class="font-semibold text-bad lowercase">{name}</span>
    <span id="erases-{what}" class="text-pretty text-sub">{erases}</span>
  </button>
{/snippet}
