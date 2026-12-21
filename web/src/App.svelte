<script lang="ts">
  // The page: the header with the modes, and the screen of the one you are in.
  // ~ opens that mode's stats, alt+k shows or hides its keyboard, alt+1 to
  // alt+3 open the modes.
  import { onMount } from "svelte";
  import { get, onChangedElsewhere, onNewGuest, sendUnsaved } from "./core/api";
  import type { Layout } from "./core/api-types";
  import { noKeys } from "./core/phone.svelte";
  import { app, type Mode, SCREENS } from "./core/state.svelte";
  import { keys } from "./core/route.svelte";
  import { T } from "./core/texts.svelte";

  import { refreshLearn } from "./modes/learn";
  import { refreshReinforce } from "./modes/reinforce";
  import Checkin from "./modes/Checkin.svelte";
  import ModeScreen from "./screens/ModeScreen.svelte";
  import Guide from "./screens/Guide.svelte";
  import Stats from "./screens/Stats.svelte";
  import Welcome from "./screens/Welcome.svelte";
  import NoKeyboard from "./screens/NoKeyboard.svelte";
  import Footer from "./ui/Footer.svelte";
  import Header from "./ui/Header.svelte";
  import Toasts from "./ui/Toasts.svelte";
  import { toast } from "./ui/messages.svelte";

  const mode = $derived<Mode | null>(app.screen === "welcome" ? null : app.screen);
  // a screen comes in whole, once its first text (or the first visit's question) is there: not its frame first
  const whole = $derived(!app.unsure && (!mode || app.firstText || app.asking));

  // the stats (or the guide) were open once: from then on the screen fades back in each time they close
  let backFromStats = $state(false);
  const over = $derived(app.guideOpen || app.statsOpen);
  $effect(() => {
    if (over) backFromStats = true;
  });

  const refreshAll = () => Promise.all([refreshLearn(), refreshReinforce()]);

  // every screen's frame: one column whose places come from the window alone (app.css)
  const FRAME =
    "tier flex max-h-(--frame-most) min-h-0 w-full max-w-[894px] flex-1 flex-col phone:max-h-none phone:flex-none";

  // rounds that did not get through to the server go when the page opens and
  // whenever the browser is online again; the stats follow them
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

  // the guest cookie went (expired or cleared): the page is a new guest's now, so say so and show its data;
  // the round in front of you goes on and is kept for the new guest
  onNewGuest(() => {
    toast(T.session.new);
    refreshAll().catch(() => toast(T.server));
  });

  // on GitHub Pages, back to a tab after rounds in another: it shows them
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


  // the page's own keys; a layer over the page (the stats, a card) takes them instead
  keys((e) => {
    const n = e.altKey && !e.ctrlKey && !e.metaKey ? /^Digit([1-9])$/.exec(e.code) : null;
    const to = n ? SCREENS[Number(n[1]) - 1] : undefined;
    if (to) {
      // the modes from the keyboard alone: Tab is the typing screen's new round
      e.preventDefault();
      app.choose(to);
    } else if (mode && e.altKey && e.code === "KeyK") {
      e.preventDefault();
      app.toggleKeyboard(mode);
    } else if (mode && e.code === "Backquote") {
      // the key left of 1, whatever the system layout prints on it (` or ё)
      e.preventDefault();
      app.statsOpen = true;
    }
  });
</script>

<!-- a button clicked with the mouse lets go of the focus, so the next Space or Enter goes to the text, not to it -->
<!-- the mouse brings the page back while you type -->
<svelte:window
  onmousemove={() => {
    if (app.focus) app.focus = false;
  }}
  onclick={(e) => {
    if (e.detail > 0 && e.target instanceof Element) e.target.closest("button")?.blur();
  }}
/>

<!-- One screen: the page is as tall as the window. The text and the page around it are drawn at their own size, so
     the browser's zoom makes them bigger, as it should; a window too short for the text, the rail and a keyboard
     takes fewer lines of text (app.css, --lines), then a smaller keyboard (typing/Board.svelte), and only then
     scrolls. Every screen lives in the same frame, one column with fixed places (the text, the rail, the keyboard;
     app.css), whose heights come from the window and never from what a screen holds: so nothing moves between
     screens, and nothing a screen holds can push the page a pixel past the window. -->
{#if noKeys()}
  <!-- a phone with no keyboard has nothing to type on: no round is started for it, and nothing of the page that
       serves a round (the modes, the stats) is shown -->
  <main class="grid min-h-dvh place-items-center px-5"><NoKeyboard /></main>
{:else}
<div class="page flex min-h-dvh flex-col">
  <div class="tier calm {app.calm ? 'away' : ''}"><Header /></div>

  <main class="flex flex-1 flex-col items-center px-8 pt-1 pb-2 max-md:px-4 tiny:py-0 rise">
    <!-- a phone has no keyboard drawn and room to spare below: the screen starts at the top there, under the modes -->
    <!-- back from the stats, the screen under them fades back in (display: none to shown restarts the animation) -->
    <div class="flex w-full flex-1 flex-col items-center justify-center phone:justify-start phone:pt-6 {over ? 'hidden' : backFromStats ? 'appear' : ''}">
        <div data-frame class={FRAME}>
          <!-- a new screen comes in at once, the old one simply goes: switching fast never waits on a motion. It only
               fades in: the header, the text's place and the keyboard's stay where they were -->
          {#key app.screen}
            <div class="relative flex min-h-0 w-full flex-1 flex-col {whole ? 'appear' : 'invisible'}">
              {#if app.asking}<Checkin />{:else if app.screen === "welcome"}<Welcome />{:else}<ModeScreen mode={app.screen} />{/if}
            </div>
          {/key}
        </div>
    </div>
    <!-- a margin, not a padding: the stats stand clear of the header and the footer; a page too short for them scrolls -->
    {#if app.guideOpen}<div class="tier my-3 flex w-full flex-1 justify-center"><Guide /></div>
    {:else if app.statsOpen && mode}
      <!-- the same frame, so the board under the stats is where the round's is -->
      <div class="flex w-full flex-1 flex-col items-center justify-center phone:justify-start phone:pt-6"><div data-frame class="appear {FRAME}"><Stats {mode} /></div></div>
    {/if}
  </main>
  <!-- the footer steps back while you type (ui/Footer.svelte) -->
  <div class="tier rise"><Footer {mode} /></div>
</div>
{/if}

<Toasts />
