<script lang="ts">
  // The page: the header, the footer and between them the frame, a column with two places: what the open screen shows,
  // and the board under it. The screens change in the first place; the board stays (typing/board.svelte.ts).
  import { onMount } from "svelte";
  import { get, onChangedElsewhere, onNewGuest, sendUnsaved } from "./core/api";
  import type { Layout } from "./core/api-types";
  import { noKeys } from "./core/phone.svelte";
  import { app, type Mode, SCREENS } from "./core/state.svelte";
  import { keys } from "./core/route.svelte";
  import { T } from "./core/texts.svelte";

  import { refreshLearn } from "./modes/learn";
  import { refreshPractice } from "./modes/practice";
  import Checkin from "./modes/Checkin.svelte";
  import ModeScreen from "./screens/ModeScreen.svelte";
  import Guide from "./screens/Guide.svelte";
  import Stats from "./screens/Stats.svelte";
  import Welcome from "./screens/Welcome.svelte";
  import Board from "./typing/Board.svelte";
  import NoKeyboard from "./screens/NoKeyboard.svelte";
  import Footer from "./ui/Footer.svelte";
  import Header from "./ui/Header.svelte";
  import Toasts from "./ui/Toasts.svelte";
  import { toast } from "./ui/messages.svelte";
  import { stack } from "./ui/stack";

  const mode = $derived<Mode | null>(app.screen === "welcome" ? null : app.screen);
  // the page is shown once its first text (or the first visit's question) is there, not as an empty frame first
  const ready = $derived(!app.unsure && (!mode || app.firstText || app.asking));
  const over = $derived(app.guideOpen || app.statsOpen);

  const refreshAll = () => Promise.all([refreshLearn(), refreshPractice()]);

  // rounds that could not be saved are sent again when the page opens and when the browser is back online
  async function resend() {
    try {
      if ((await sendUnsaved()) > 0) {
        toast(T.save.done);
        await refreshAll();
      }
    } catch {
      toast(T.server);
    }
  }

  // the guest cookie expired or was cleared: the server made a new guest, so load its data. The round on the screen
  // goes on and is saved for the new guest
  onNewGuest(() => {
    toast(T.session.new);
    refreshAll().catch(() => toast(T.server));
  });

  // GitHub Pages keeps the data in the browser: rounds typed in another tab show when this one is opened again
  onChangedElsewhere(() => refreshAll().catch(() => toast(T.server)));

  onMount(() => {
    (async () => {
      try {
        app.layout = await get<Layout>("/api/layout");
        await refreshAll();
      } catch {
        toast(T.server);
      }
      await resend();
    })();
    addEventListener("online", resend);
    return () => removeEventListener("online", resend);
  });

  // the shortcuts of the page; a layer (the stats, a card) takes the keys instead while it is open. A held key counts
  // once: repeating, it would switch the board on and off many times a second
  keys((e) => {
    const n = e.altKey && !e.ctrlKey && !e.metaKey ? /^Digit([1-9])$/.exec(e.code) : null;
    const to = n ? SCREENS[Number(n[1]) - 1] : undefined;
    if (to) {
      e.preventDefault();
      if (!e.repeat) app.choose(to);
    } else if (mode && e.altKey && e.code === "KeyK") {
      e.preventDefault();
      if (!e.repeat) app.toggleKeyboard(mode);
    } else if (mode && e.code === "Backquote") {
      // the key left of 1, whatever the system layout prints on it (` or ё)
      e.preventDefault();
      if (!e.repeat) app.statsOpen = true;
    }
  });
</script>

<!-- a click with the mouse does not keep the focus: the next Space or Enter belongs to the text, not to the button -->
<!-- moving the mouse while typing shows the controls again -->
<svelte:window
  onmousemove={() => {
    if (app.focus) app.focus = false;
  }}
  onclick={(e) => {
    if (e.detail > 0 && e.target instanceof Element) e.target.closest<HTMLElement>("button, [role=button], [data-key]")?.blur();
  }}
/>

{#if noKeys()}
  <!-- a phone without a keyboard cannot type: no round is started and no mode is shown -->
  <main class="grid min-h-dvh place-items-center px-5"><NoKeyboard /></main>
{:else}
<!-- The page is as tall as the window. The text keeps its size at any browser zoom; a short window gets fewer lines
     of text (app.css, --lines), then a smaller board (ui/fit.ts), and only then scrolls. -->
<div class="page flex min-h-dvh flex-col">
  <div class="tier calm {app.calm ? 'away' : ''}"><Header /></div>

  <main class="flex flex-1 flex-col items-center justify-center px-8 pt-1 pb-2 max-md:px-4 tiny:py-0 phone:justify-start phone:pt-6 rise">
    <!-- narrow windows: the content may be taller than its place, so the frame grows and the page scrolls -->
    <div data-frame class="tier flex max-h-(--frame-most) min-h-0 w-full max-w-[894px] flex-1 flex-col max-md:min-h-min phone:max-h-none phone:flex-none">
      <div class="stack min-h-(--text-room) flex-none md:h-(--text-room) phone:min-h-0" use:stack>
        {#key app.asking ? "asking" : app.screen}
          <div class={!ready ? "invisible" : over ? "under" : ""}>
            {#if app.asking}<Checkin />{:else if app.screen === "welcome"}<Welcome />{:else}<ModeScreen mode={app.screen} />{/if}
          </div>
        {/key}
        {#if app.guideOpen}<div><Guide /></div>{:else if app.statsOpen && mode}<div><Stats {mode} /></div>{/if}
      </div>
      <Board {ready} />
    </div>
  </main>
  <div class="tier rise"><Footer {mode} /></div>
</div>
{/if}

<Toasts />
