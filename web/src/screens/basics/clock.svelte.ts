// The time and the keys of a mini-game. The time is measured in frames, so it stands still while the window is hidden. It
// also stops when the window loses the focus and while the reset asks its question: nobody plays then. The next key only
// starts it again and is no move in the game.

import { typed } from "../../core/keys";
import { keys } from "../../core/route.svelte";
import { app } from "../../core/state.svelte";

const LEAP_MS = 100; // the most that one frame may add: a page that froze for a second takes no life

export class Clock {
  /** the game is stopped: the player is away */
  away = $state(false);

  /** tick is called every frame with the ms since the last one, press with the character of every key pressed. */
  constructor(tick: (ms: number) => void, press: (ch: string) => void) {
    $effect(() => {
      if (this.away) return;
      let last = performance.now();
      const frame = (now: number) => {
        id = requestAnimationFrame(frame);
        const ms = Math.min(Math.max(now - last, 0), LEAP_MS);
        last = now;
        tick(ms);
      };
      let id = requestAnimationFrame(frame);
      return () => cancelAnimationFrame(id);
    });
    $effect(() => {
      const leave = () => {
        this.away = true;
      };
      addEventListener("blur", leave);
      return () => removeEventListener("blur", leave);
    });
    $effect(() => {
      if (app.resetting) this.away = true;
    });
    keys((e) => {
      const ch = typed(e);
      if (this.away) {
        if (ch || e.key === "Enter") this.away = false;
      } else if (ch) press(ch);
    });
  }
}
