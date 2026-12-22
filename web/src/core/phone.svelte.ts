// A phone has no keys, and this page teaches typing on them: until a key is
// pressed, a phone shows what the page needs instead of a round. A keyboard
// connected to the phone is known by its first key press, which only brings
// the page: it is not typed into the round that comes. A tablet has room for the
// page and is often used with a keyboard, so it says what it needs only when the
// text or a key is tapped, as one does who has no keys.

import { MediaQuery } from "svelte/reactivity";
import { toast } from "../ui/messages.svelte";
import { app } from "./state.svelte";
import { T } from "./texts.svelte";

// the same window as the "phone" variant in app.css: a touch screen in a narrow window, or in a low one (a phone on its
// side)
const phone = new MediaQuery("(pointer: coarse) and ((max-width: 767px) or (max-height: 500px))");
const touch = new MediaQuery("(pointer: coarse)");

/** noKeys: this is a phone and no key was pressed on it in this visit. */
export const noKeys = () => phone.current && !app.hasKeys;

if (typeof window !== "undefined") {
  window.addEventListener("click", (e) => {
    if (app.hasKeys || !touch.current || app.statsOpen || app.guideOpen || !(e.target instanceof Element)) return;
    if (e.target.closest(".typed, [data-key]")) toast(T.phone);
  });
  window.addEventListener(
    "keydown",
    (e) => {
      // an on-screen keyboard writing into a field is not a keyboard to type on
      if (app.hasKeys || e.isComposing || e.key === "Unidentified") return;
      if (noKeys()) {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
      app.hasKeys = true;
    },
    // before the page's own keys (core/route.svelte.ts), which must not get this one
    true,
  );
}
