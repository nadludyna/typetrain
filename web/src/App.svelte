<script lang="ts">
  // The page: the header and the footer at the window's edges, and between them one frame, as wide as the board. The frame
  // is a column with two places: in the
  // first the screens change, in the second the board stays (typing/boardState.svelte.ts). A message comes between the two
  // (ui/Toasts.svelte).
  import { onMount, tick, untrack } from "svelte";
  import { get, onChangedElsewhere, onNewGuest, onNotKept, onServerBack, RETRY_MS, sendUnsaved } from "./core/api";
  import type { Layout } from "./core/api-types";
  import { fingerOf } from "./core/keys";
  import { backCloses } from "./core/back.svelte";
  import { noKeys } from "./core/phone.svelte";
  import { EASE, reduced } from "./core/motion";
  import { app, type Mode, type Over, SCREENS, type Screen } from "./core/state.svelte";
  import { cardUp, deliver, keys, layer, modeKey, Rank } from "./core/route.svelte";
  import { T } from "./core/texts.svelte";

  import { refreshStats } from "./modes/refresh";
  import Checkin from "./modes/Checkin.svelte";
  import ModeScreen from "./screens/ModeScreen.svelte";
  import Stats from "./screens/Stats.svelte";
  import Basics from "./screens/Basics.svelte";
  import Board from "./typing/Board.svelte";
  import { keysHidden, settled, VIEW_MS } from "./typing/boardState.svelte";
  import NoKeyboard from "./screens/NoKeyboard.svelte";
  import Footer from "./ui/Footer.svelte";
  import Header from "./ui/Header.svelte";
  import { NAME } from "./ui/Name.svelte";
  import Toasts from "./ui/Toasts.svelte";
  import { dismiss, toast } from "./ui/messages.svelte";
  import { scrollKey } from "./ui/scroll";
  import { stack } from "./ui/stack";

  const modeOf = (screen: Screen): Mode | null => (screen === "basics" ? null : screen);
  const mode = $derived(modeOf(app.screen));

  // what stands above the board: a screen and what is open over it
  interface View {
    screen: Screen;
    asking: boolean;
    over: Over;
  }
  const asking = $derived(app.asking);
  const wanted = $derived<View>({ screen: app.screen, asking, over: app.over });
  // it changes twice a second at most, as the board does: a shortcut pressed again and again must not make it flicker
  const settledView = settled(() => wanted, VIEW_MS);
  const view = $derived(settledView());
  const viewMode = $derived(modeOf(view.screen));
  // the page is shown once its numbers and its first text (or the first visit's question) are there, or could not be
  // loaded: whole, not part by part
  let asked = $state(false);
  const ready = $derived(asked && !app.unsure && (!viewMode || app.firstText || view.asking));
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
  // The board, once shown, stays: a mode opened from Basics or from the first question has no text yet, and only its own
  // screen waits for it
  let boardShown = $state(false);
  $effect.pre(() => {
    if (ready) boardShown = true;
  });

  const calm = settled(() => app.focus && !wanted.over, VIEW_MS);
  $effect.pre(() => {
    app.calm = calm();
  });
  // The mouse ends it, and so does Shift+Tab, which puts the focus on a control. A move of the mouse in the middle of
  // typing does not: with a hand that brushes it, what is still while the user types would move again at every letter
  let keyAt = Number.NEGATIVE_INFINITY;
  const REST_MS = 500;

  // A window too short for the whole page scrolls: a round that starts brings the text and the keys into it. With the
  // keyboard hidden the round stands in the middle of what the top of the page shows (low, app.css)
  let frame = $state<HTMLElement>();
  let fit = $state(1); // how much the keyboard is scaled down
  // The mode on the screen has its keyboard hidden. One with its keyboard on, or Basics, can open while the board still
  // waits for its turn to come back: it has the usual place at once. The mode's choice is read only when the board or the
  // screen changes, so a hammered shortcut moves the round no more often than the board
  const low = $derived(keysHidden() && !!viewMode && untrack(() => !app.keyboard[viewMode]));
  const topOf = (el: Element) => el.getBoundingClientRect().top;
  function bringRound() {
    if (!frame || document.documentElement.scrollHeight <= innerHeight + 1) return;
    if (low) scrollTo(0, 0);
    else if (app.focus) {
      // only as far as the keys need
      const last = frame.querySelector('[data-board] [data-key=" "]')?.getBoundingClientRect().bottom ?? 0;
      if (last > innerHeight) scrollBy(0, last + 4 - innerHeight);
      // a board that turns back from the settings is drawn lower than it is: again when it has turned
      const turns = frame.querySelector("[data-board] > .whole")?.getAnimations() ?? [];
      if (turns.length) void Promise.allSettled(turns.map((turn) => turn.finished)).then(bringRound);
    }
    if (app.focus) frame.querySelector("[data-text]")?.parentElement?.scrollIntoView({ block: "nearest" });
  }
  $effect(() => {
    if (app.focus) untrack(bringRound);
  });
  // The keyboard, hidden or shown again, gives the round another place, and the round goes there in sight. The board
  // leaves before it comes, and comes up as it leaves (Board.svelte), so the text does not cross the keys
  const GO_MS = 240;
  const KEYS_MS = 90;
  const roundNow = () => frame?.querySelector("[data-text-block] > section");
  $effect.pre(() => {
    void low;
    const round = untrack(roundNow);
    const from = round ? topOf(round) : 0;
    // after a tick: an effect that this change starts still finds the page as it was
    void tick().then(() => {
      bringRound();
      if (!round || round !== roundNow() || reduced()) return;
      const by = (from - topOf(round)) / (round.currentCSSZoom || 1);
      if (by) round.animate([{ translate: `0 ${by}px` }, { translate: "0 0" }], { duration: GO_MS, easing: EASE, delay: low ? KEYS_MS : 0, fill: "backwards" });
    });
  });
  // and what opens over the round, a card or the stats, is brought back into it from its first line
  $effect(() => {
    if ((cardUp() || view.over) && frame && frame.getBoundingClientRect().top < 0) frame.scrollIntoView();
  });

  // rounds that could not be saved are sent again when the page opens, when the browser is back online and when the
  // server answers again
  async function resend() {
    try {
      const { sent, refused } = await sendUnsaved();
      if (refused) toast(T.save.refused);
      if (sent) {
        toast(T.save.done);
        const open = app.learn?.unlocked ?? 0;
        await refreshStats();
        // a letter that such a round has opened had no card
        for (const { char } of app.learn?.letters.slice(open, app.learn.unlocked) ?? [])
          toast(`${T.letter.newTitle}: ${char.toUpperCase()}. ${T.letter.by(fingerOf(char))}.`);
      }
    } catch {
      toast(T.server);
    }
  }

  onServerBack(resend);

  // the guest cookie expired or was cleared: the server made a new guest, so load its data. The round on the screen
  // goes on and is saved for the new guest
  onNewGuest(() => {
    toast(T.session.new);
    refreshStats().catch(() => toast(T.server));
  });

  // rounds typed in another tab show when this one is opened again. Nobody asked for it, so a failure says nothing:
  // the numbers stay as they were until the next return
  onChangedElsewhere(() => refreshStats().catch(() => {}));

  onNotKept(() => toast(T.save.notKept));

  // without the board and the numbers there is nothing on the page to try again with, so it asks again by itself
  async function load() {
    try {
      app.layout ??= await get<Layout>("/api/layout");
      await refreshStats();
      asked = true;
      dismiss(T.server); // from the load that failed before this one
      await resend();
    } catch {
      asked = true;
      toast(T.server);
      setTimeout(load, RETRY_MS);
    }
  }

  onMount(() => {
    load();
    addEventListener("online", resend);
    return () => removeEventListener("online", resend);
  });

  // the shortcuts of the page; a layer (the stats, a card) takes the keys instead while it is open. A held key counts
  // once: repeating, it would switch the board on and off many times a second
  function shortcut(e: KeyboardEvent) {
    const to = SCREENS[modeKey(e) - 1];
    if (to) {
      e.preventDefault();
      if (!e.repeat) app.choose(to);
    } else if (mode && e.altKey && e.code === "KeyK") {
      e.preventDefault();
      if (!e.repeat) app.toggleKeyboard(mode);
    } else if (mode && e.code === "Backquote") {
      // the key left of 1, whatever the system layout prints on it (` or ё)
      e.preventDefault();
      if (!e.repeat) app.toggleStats();
    } else if (e.key === "Escape" && wanted.over) {
      // what was asked for and is not on the screen yet (VIEW_MS) has no keys of its own to close it with
      e.preventDefault();
      app.over = "";
    }
  }
  keys(shortcut);
  backCloses();

  const EDGE = "tier w-full flex-none"; // the header and the footer

  // A screen asked for so soon after a change that it is not shown yet (VIEW_MS): the keys typed meanwhile are meant for
  // it, not for the text still on the page. They wait and are given to it when it comes, with the times they were typed at
  const coming = () => view.screen !== wanted.screen || (wanted.over !== "" && view !== wanted);
  let early: { e: KeyboardEvent; to: View }[] = [];
  layer(
    Rank.coming,
    (e) => {
      shortcut(e);
      if (e.defaultPrevented) return;
      if (e.key === "Tab" || e.key === " ") e.preventDefault(); // no jump of the focus or the page meanwhile
      early.push({ e, to: wanted });
    },
    coming,
  );
  $effect(() => {
    if (coming()) return;
    void tick().then(() => {
      const typed = early.filter(({ to }) => to === view);
      early = [];
      for (const { e } of typed) deliver(e);
    });
  });
</script>

<!-- a click with the mouse does not keep the focus: the next Space or Enter belongs to the text, not to the button. A
     chart keeps it: the arrow keys go on from the point clicked -->
<svelte:window
  onkeydown={(e) => scrollKey(e, frame?.querySelector(".stack > .scrolls:not(.under)"))}
  onkeydowncapture={(e) => {
    keyAt = performance.now();
    // held on a button, Enter clicks it about 30 times a second, and what it switches would flash
    if (e.repeat && e.key === "Enter" && e.target instanceof Element && e.target.closest("a, button")) e.preventDefault();
  }}
  onmousemove={() => {
    if (app.focus && performance.now() - keyAt > REST_MS) app.focus = false;
  }}
  onfocusin={() => (app.focus = false)}
  onclick={(e) => {
    if (e.detail > 0 && e.target instanceof Element) e.target.closest<HTMLElement>("a, button, [role=button], [tabindex='0']:not([role=slider]), [data-key]")?.blur();
  }}
/>

{#if noKeys()}
  <!-- a phone without a keyboard cannot type: no round is started and no mode is shown -->
  <main class="grid min-h-dvh grid-cols-[minmax(0,1fr)] place-items-center px-5"><NoKeyboard /></main>
  <div class="tier fixed inset-x-4 top-0"><Toasts top /></div>
{:else}
<!-- The page is as tall as the window. Every size in it comes from the window (app.css), none from the content: a
     shorter window has less space around the frame, then fewer lines of text, then a smaller board (ui/fit.ts), and
     only then does the page scroll. -->
<div class="{boardShown ? 'appear' : ''} flex min-h-dvh flex-col items-center px-8 [container-type:inline-size] max-sm:px-4">
  <div class="{EDGE} h-(--bar) {boardShown ? '' : 'invisible'}"><Header screen={view.asking ? null : view.screen} over={view.over} /></div>
  <!-- a tall window leaves room around the frame, above and under it alike -->
  <div class="flex w-full flex-1 flex-col items-center justify-center">
  <!-- size containment: nothing in the frame changes its height -->
  <div bind:this={frame} data-frame class="tier relative flex max-h-(--frame-most) min-h-(--frame-least) w-full max-w-(--board-wide-most) flex-1 flex-col [contain:size]" style:--fit={fit}>
    <main class="flex min-h-(--text-room) flex-[0_9999_var(--room)] flex-col">
      <h1 class="sr-only">{view.asking ? NAME : T.nav[view.screen]}</h1>
      <!-- a screen taller than its place scrolls in it (scrolls, app.css) and never moves the board. With the keyboard
           hidden the round has the board's place too -->
      <div class="stack min-h-0 flex-1" use:stack>
        {#key view.asking ? "asking" : view.screen}
          <div class="scrolls {!ready ? 'invisible' : view.over ? 'under' : ''} {low ? 'low' : ''}">
            {#if view.asking}<Checkin />{:else if view.screen === "basics"}<Basics />{:else}<ModeScreen mode={view.screen} />{/if}
          </div>
        {/key}
        {#if view.over && viewMode}<div class="scrolls"><Stats mode={viewMode} /></div>{/if}
        {#if slow}<p class="headline pt-(--head-room) text-sub" role="status">{T.page.loading}</p>{/if}
      </div>
    </main>
    <Toasts top={low} />
    <Board ready={boardShown} bind:zoom={fit} />
  </div>
  </div>
  <!-- positioned, so that the board's shadow is under it and the panel of the reset hangs from it -->
  <div class="{EDGE} relative h-(--foot) {boardShown ? '' : 'invisible'}"><Footer screen={view.asking ? null : view.screen} over={view.over} /></div>
</div>
{/if}
