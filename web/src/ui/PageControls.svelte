<script lang="ts">
  // The page's own buttons, in the header's right corner: on a mode's screen its keyboard, shown or
  // hidden (alt+k does the same); then the language and the theme, which concern the whole site.
  import { app } from "../core/state.svelte";
  import { LANGS, T } from "../core/texts.svelte";
  import { swap } from "./swap";

  const MOON = "M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z";
  const SUN =
    "M12 3v2M12 19v2M5 5l1.4 1.4M17.6 17.6 19 19M3 12h2M19 12h2M5 19l1.4-1.4M17.6 6.4 19 5M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z";
  // a keyboard: its case, two rows of keys and the space bar
  const KEYBOARD = "M3 6.5h18v11H3zM7 10h.01M11 10h.01M15 10h.01M19 10h.01M8 14h8";
  // the language goes round: en, pl, ru, en
  const nextLang = $derived(LANGS[(LANGS.indexOf(app.lang) + 1) % LANGS.length] ?? "en");
  const icon = "grid size-10 place-items-center rounded-[10px] text-faint hover:text-ink";
  import { tip } from "./tip";

  const mode = $derived(app.screen === "welcome" ? null : app.screen);
  // the keyboard's button is there where a round's is on the screen: not over the stats, the guide or a result, whose
  // board stays, nor on a phone. Its place stays empty then, so the buttons beside it never move under the pointer
  const keyboardHere = $derived(!app.statsOpen && !app.resultOpen && !app.guideOpen);
</script>

<div class="-my-1.5 flex items-center gap-0.5">
  {#if mode && !app.asking}
    {@const shown = app.keyboard[mode]}
    <!-- lit while the keyboard is shown; the key that does the same is named in its tip -->
    <button
      type="button"
      class="{icon} phone:hidden {shown ? 'text-sub' : ''} {keyboardHere ? '' : 'invisible'}"
      aria-label={T.footer.keyboard}
      aria-pressed={shown}
      aria-keyshortcuts="Alt+K"
      use:tip={{ text: shown ? T.keyboard.hide : T.keyboard.show, keys: "alt k" }}
      onclick={() => app.toggleKeyboard(mode)}
    >
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"
        ><path d={KEYBOARD} />{#if !shown}<path d="M4 4l16 16" />{/if}</svg
      >
    </button>
  {/if}
  <button
    type="button"
    class="ctl flex h-10 items-center rounded-[10px] px-2.5 font-mono text-[14px] font-medium text-faint lowercase"
    aria-label="{app.lang} {T.nav.language}"
    use:tip={T.nav.language}
    onclick={() => swap(() => app.setLang(nextLang))}
  >
    {app.lang}
  </button>
  <button
    type="button"
    class={icon}
    aria-label={T.nav.theme}
    use:tip={T.nav.theme}
    onclick={(e) => swap(() => app.setTheme(app.theme === "dark" ? "light" : "dark"), e.currentTarget)}
  >
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"
      ><path d={app.theme === "dark" ? MOON : SUN} /></svg
    >
  </button>
</div>
