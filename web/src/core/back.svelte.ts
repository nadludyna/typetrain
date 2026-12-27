// The browser's Back closes the stats and the guide, as Esc does, and stays on the site; its Forward opens them again.
// What is open over the round is a step of its own in the tab's history. Closed in any other way, it takes that step back,
// so the next Back leaves the site as it always did.

import { app, type Over } from "./state.svelte";

/** backCloses is for the page's one root component. */
export function backCloses() {
  // our own step back is on its way: it is made a moment later, and something may be opened again before that
  let going = false;
  const at = (): Over => (["stats", "guide"] as const).find((o) => o === history.state?.over) ?? "";

  function follow() {
    if (going || app.over === at()) return;
    if (!app.over) {
      going = true;
      history.back();
    } else if (at()) history.replaceState({ over: app.over }, "");
    else history.pushState({ over: app.over }, "");
  }

  $effect(() => {
    void app.over;
    follow();
  });
  $effect(() => {
    const moved = () => {
      if (going) going = false;
      // Basics has no stats to go forward to
      else app.over = at() === "stats" && app.screen === "basics" ? "" : at();
      follow();
    };
    addEventListener("popstate", moved);
    return () => removeEventListener("popstate", moved);
  });
}
