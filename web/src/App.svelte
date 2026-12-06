<script lang="ts">
  // The page: the header with the modes, and the screen of the one you are in.
  // ~ opens that mode's stats, alt+k shows or hides its keyboard, Esc the
  // settings, alt+1 to alt+3 open the modes.
  import { onMount } from "svelte";
  import { get, onNewGuest, sendUnsaved } from "./core/api";
  import type { Layout } from "./core/api-types";
  import { noKeys } from "./core/phone.svelte";
  import { app, keep, type Mode, SCREENS } from "./core/state.svelte";
  import { keys } from "./core/route.svelte";
  import { T } from "./core/texts.svelte";
  import { saved, todayKey } from "./core/today";
  import { refreshLearn } from "./modes/learn";
  import { refreshReinforce } from "./modes/reinforce";
  import ModeScreen from "./screens/ModeScreen.svelte";
  import Settings from "./screens/Settings.svelte";
  import Stats from "./screens/Stats.svelte";
  import Welcome from "./screens/Welcome.svelte";
  import Guide from "./screens/Guide.svelte";
  import NoKeyboard from "./screens/NoKeyboard.svelte";
  import Intro from "./screens/Intro.svelte";
  import Footer from "./ui/Footer.svelte";
  import Backdrop from "./ui/Backdrop.svelte";
  import { edge, fit } from "./ui/fit";
  import Header from "./ui/Header.svelte";
  import Toasts from "./ui/Toasts.svelte";
  import { toast } from "./ui/messages.svelte";

  const mode = $derived<Mode | null>(app.screen === "welcome" ? null : app.screen);
  // a mode's screen comes in whole, once its first text (or Learn's first question) is there: not its frame first
  const whole = $derived(!mode || app.firstText || (mode === "learn" && app.asking));

  const refreshAll = () => Promise.all([refreshLearn(), refreshReinforce()]);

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

  // The daily goal, reached: once a day, between rounds (rounds are saved, so this follows a round)
  $effect(() => {
    const day = todayKey();
    if (app.goal > 0 && app.goalDay !== day && saved().seconds >= app.goal * 60) {
      app.goalDay = day;
      keep("goalDay", day);
      app.goalReached = true;
    }
  });

  // the page's own keys; a layer over the page (stats, settings, a card) takes them instead
  keys((e) => {
    const n = e.altKey && !e.ctrlKey && !e.metaKey ? /^Digit([1-9])$/.exec(e.code) : null;
    const to = n ? SCREENS[Number(n[1]) - 1] : undefined;
    if (to) {
      // the modes from the keyboard alone: Tab is the typing screen's new round
      e.preventDefault();
      app.go(to);
    } else if (mode && e.altKey && e.code === "KeyK") {
      e.preventDefault();
      app.toggleKeyboard(mode);
    } else if (mode && e.code === "Backquote") {
      // the key left of 1, whatever the system layout prints on it (` or ё)
      e.preventDefault();
      app.statsOpen = true;
    } else if (e.key === "Escape") {
      e.preventDefault(); // else the same Escape closes the dialog it opens
      app.settingsOpen = true;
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

<!-- One screen: the page is as tall as the window and never scrolls. Every
     screen lives in the same frame, one column of fixed size with fixed places
     (the mode's line, the text, the keyboard), so nothing moves between
     screens; a window too small for the frame scales it down whole, the same
     for every screen, and the header and the footer with it (ui/fit.ts). Under 768 px the frame takes the height of
     what it holds instead, so the page scrolls when the window is short: a
     phone on its side, a laptop zoomed to 200 %. -->
<div class="flex h-dvh flex-col overflow-hidden max-md:h-auto max-md:min-h-dvh max-md:overflow-visible">
  <Backdrop />
  <div use:edge={true} class="calm {app.calm ? 'away' : ''}"><Header /></div>

  <main class="flex min-h-0 flex-1 flex-col items-center px-8 pt-1 pb-2 max-md:px-4 {app.shown ? 'rise' : 'opacity-0'}">
    <!-- a phone has no keyboard drawn and room to spare below: the screen starts at the top there, under the modes -->
    <div class="flex min-h-0 w-full flex-1 items-center justify-center max-md:items-start max-md:pt-6 {app.statsOpen ? 'hidden' : ''}">
      {#if noKeys()}
        <!-- a phone with no keyboard has nothing to type on: no round is started for it -->
        <NoKeyboard />
      {:else}
        <div use:fit data-frame class="flex h-[580px] w-[894px] flex-col max-md:h-auto max-md:w-full">
          <!-- a new screen comes in at once, the old one simply goes: switching fast never waits on a motion -->
          {#key app.screen}
            <div class="relative flex min-h-0 w-full flex-1 flex-col gap-7 {whole ? 'enter' : 'invisible'}">
              {#if app.screen === "welcome"}<Welcome />{:else}<ModeScreen mode={app.screen} />{/if}
            </div>
          {/key}
        </div>
      {/if}
    </div>
    <!-- a margin, not a padding: the stats are scaled to this box, and stand clear of the header and the footer.
         Scaled, they never scroll, and nothing cuts the glow round their cards; on a phone the box scrolls. -->
    {#if app.statsOpen && mode}<div class="my-3 flex min-h-0 w-full flex-1 justify-center max-md:overflow-y-auto"><Stats {mode} /></div>{/if}
  </main>
  <!-- the footer steps back part by part: today's clock stays in sight while you type (ui/Footer.svelte) -->
  <div use:edge={true} class={app.shown ? "rise" : "opacity-0"}><Footer {mode} /></div>
</div>

{#if app.settingsOpen}
  <Settings close={() => (app.settingsOpen = false)} />
{/if}
<!-- the guide points at the parts of a round: a phone with no keyboard has none, and gets it once it has -->
{#if app.intro === "logo"}<Intro />{:else if app.intro === "guide" && !noKeys()}<Guide />{/if}
<Toasts />
