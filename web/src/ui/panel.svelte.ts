// The panel that a button of the footer opens over itself: the question of an import (ui/Data.svelte) and the reset
// (ui/Reset.svelte). Esc, a click or the focus elsewhere, a key typed outside the panel or another mode closes it. It
// changes twice a second at most, so a button hammered does not make a large area flash.

import { untrack } from "svelte";
import { deliver, layer, Rank } from "../core/route.svelte";
import { app } from "../core/state.svelte";
import { settled, VIEW_MS } from "../typing/boardState.svelte";

export const PANEL = "appear floating absolute z-30 flex max-w-[calc(100vw-32px)] flex-col p-1.5";
export const ROW = "ctl rounded-lg px-3 py-1.5 text-left lowercase";

/** Panel belongs to the component that creates it. V is what the panel can show; "" is closed. */
export class Panel<V extends string> {
  /** view: what was asked for last */
  view = $state<V | "">("");
  /** root holds the button and the panel */
  root = $state<HTMLElement>();
  opener = $state<HTMLButtonElement>();
  /** no: the cancel of a question; it has the focus as the question opens */
  no = $state<HTMLButtonElement>();
  /** busy: what was chosen in the panel is being done. The panel is closed, and the page gets no key yet */
  busy = $state(false);
  /** walked: the focus came into the panel by the keyboard. Asked as it comes: a key pressed later, the Esc that closes
   * the panel too, makes the browser show the focus of a panel opened with the mouse */
  private walked = false;
  /** shown: what is on the screen. Closed, the panel stays there for a moment, inert */
  readonly shown: () => V | "";

  /** onclose forgets what a question was about. */
  constructor(private readonly onclose: () => void = () => {}) {
    this.shown = settled(() => this.view, VIEW_MS);
    $effect(() => this.no?.focus());
    layer(
      Rank.question,
      (e) => {
        if (this.busy) {
          // no jump of the focus or the page meanwhile; the browser's own shortcuts, the reload too, still work
          if (e.key === "Tab" || e.key === " ") e.preventDefault();
        } else if (e.key === "Escape") {
          e.preventDefault();
          this.close();
        } else if (!this.holds(document.activeElement) && !["Tab", "Shift", "Control", "Alt", "Meta"].includes(e.key)) {
          this.close();
          deliver(e);
        }
      },
      () => this.view !== "" || this.busy,
    );
    $effect(() => {
      const at = (e: Event) => {
        if (!this.holds(e.target)) this.close();
        else if (e.type === "focusin") this.walked = e.target instanceof Element && e.target.matches(":focus-visible");
      };
      addEventListener("pointerdown", at);
      addEventListener("focusin", at);
      return () => {
        removeEventListener("pointerdown", at);
        removeEventListener("focusin", at);
      };
    });
    $effect(() => {
      void app.screen;
      untrack(() => this.close());
    });
  }

  private holds(what: EventTarget | null) {
    return what instanceof Node && !!this.root?.contains(what);
  }

  /** close puts the panel away. The keyboard's focus goes back to the button that opened it; without one nothing keeps
   * the focus, so the next key belongs to the page. */
  close() {
    if (!this.view) return;
    const at = document.activeElement;
    this.view = "";
    this.onclose();
    if (!this.holds(at)) return;
    if (this.walked) this.opener?.focus();
    else if (at instanceof HTMLElement) at.blur();
  }

  /** toggle opens the panel on a view, or closes it. */
  toggle(view: V) {
    if (this.busy) return;
    if (this.view) this.close();
    else this.view = view;
  }
}
