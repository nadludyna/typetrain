<script lang="ts">
  // The settings of a round on the back of the board (roundSettings.ts), under the text they change: a row for each, and
  // one of them is chosen. The arrow keys work as in the menu of a game: up and down choose the row, left and right change
  // it. Space, Enter and Esc turn the board back. No other key does anything: a letter typed by habit changes no setting.
  import { tick } from "svelte";
  import { keys } from "../core/route.svelte";
  import { T } from "../core/texts.svelte";
  import { board, Layer } from "../typing/boardState.svelte";
  import Cap from "../ui/Cap.svelte";
  import { tip } from "../ui/tip";
  import { type Setting, settings, unitOf } from "./roundSettings";
  import SettingSign from "./SettingSign.svelte";
  import Steps from "./Steps.svelte";

  let { close }: { close: () => void } = $props();

  const DONE = "M5 12.5l4.5 4.5L19 7.5";
  const all = $derived(settings());
  const rows = $derived<Setting[]>(all ? [all.words, all.goal, all.round] : []);
  let row = $state(0);
  let sheet = $state<HTMLElement>();
  let said = $state(""); // for a screen reader: what opened and the row chosen, then every change
  const HEARD_MS = 100; // a live region is read when it changes, not for the words that it comes with
  $effect(() => {
    if (!sheet) return;
    const timer = setTimeout(() => (said = `${T.settings.open}. ${valueOf(row)}`), HEARD_MS);
    return () => clearTimeout(timer);
  });

  const valueOf = (n: number) => (rows[n] ? `${rows[n].title}: ${rows[n].choices[rows[n].at]?.name}` : "");
  function choose(to: number) {
    const before = row;
    row = Math.min(rows.length - 1, Math.max(0, to));
    if (row !== before) said = valueOf(row);
    void follow();
  }
  /** follow keeps the focus, for whoever goes over the controls with it, on the row chosen and on its value in use. */
  async function follow() {
    if (!sheet?.contains(document.activeElement)) return;
    await tick(); // the value in use may be another button by then
    sheet?.querySelectorAll<HTMLElement>("[data-control]")[row]?.focus();
  }
  function pick(setting: Setting, to: number) {
    const choice = setting.choices[to];
    if (!choice || to === setting.at) return;
    choice.pick();
    said = `${setting.title}: ${choice.name}`;
  }

  const ARROWS: Record<string, () => void> = {
    ArrowUp: () => choose(row - 1),
    ArrowDown: () => choose(row + 1),
    ArrowLeft: () => step(-1),
    ArrowRight: () => step(1),
  };
  function step(by: number) {
    const setting = rows[row];
    if (!setting) return;
    pick(setting, setting.at + by);
    void follow();
  }
  function onKey(e: KeyboardEvent) {
    // a round that waits under the settings loses no letter, and the board that they are on is not hidden
    if (e.key === "Backspace" || (e.altKey && e.code === "KeyK")) return e.preventDefault();
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    // the next round is asked for: the settings are done, and the page gets the key
    if (e.key === "Tab") return close();
    const arrow = ARROWS[e.key];
    if (e.key === " " || e.key === "Enter" || e.key === "Escape") {
      e.preventDefault();
      if (!e.repeat) close();
    } else if (arrow) {
      e.preventDefault();
      arrow();
    } else if (e.key.length === 1 && e.code !== "Backquote") e.preventDefault(); // the text under the settings does not get it
  }
  keys(onKey);
  /** onControl: Space and Enter on a slider or a radio button are its own keys, and close the settings too. */
  function onControl(e: KeyboardEvent) {
    if ((e.key === " " || e.key === "Enter") && e.target instanceof Element && e.target.matches("[data-control], [role=radio]")) onKey(e);
  }

  board(Layer.card, () => ({ panel }));
</script>

{#snippet arrow(setting: Setting, by: -1 | 1)}
  <button type="button" class="arrow" tabindex="-1" aria-hidden="true" disabled={!setting.choices[setting.at + by]} onclick={() => pick(setting, setting.at + by)}>
    <svg viewBox="0 0 24 24" width="16" height="16"><path d={by < 0 ? "M15 5l-7 7 7 7" : "M9 5l7 7-7 7"} /></svg>
  </button>
{/snippet}

{#snippet panel()}
  <!-- svelte-ignore a11y_no_noninteractive_element_interactions (the controls inside take the focus) -->
  <section bind:this={sheet} class="sheet" aria-label={T.settings.open} onkeydown={onControl}>
    <!-- in here and not beside the text, which would be laid out again when it leaves the page -->
    <span class="sr-only" aria-live="polite">{said}</span>
    <div class="rows">
      {#each rows as setting, i (setting.id)}
        {@const now = setting.choices[setting.at]}
        <!-- svelte-ignore a11y_no_static_element_interactions, a11y_click_events_have_key_events (up and down choose a row) -->
        <div class="row hue {setting.id}" class:on={i === row} onclick={() => (row = i)} onfocusin={() => (row = i)}>
          <SettingSign {setting} />
          <div class="name">
            <h2>{setting.title}</h2>
            <p>{setting.about}</p>
          </div>
          {@render arrow(setting, -1)}
          {#if setting.id === "round" && all}
            <div class="lengths" role="radiogroup" aria-label={setting.title}>
              {#each ["words", "time"] as const as kind (kind)}
                <div class="kind">
                  {#each all.round.lengths as length, n (n)}
                    {@const choice = setting.choices[n]}
                    {@const on = n === setting.at}
                    {#if length.kind === kind && choice}
                      <button type="button" role="radio" class="length" class:on aria-checked={on} aria-label={choice.name} data-control={on || undefined} tabindex={on ? 0 : -1} onclick={() => pick(setting, n)} use:tip={choice.tip}>{choice.label}</button>
                    {/if}
                  {/each}
                  <span class="unit" aria-hidden="true">{unitOf({ kind, n: 60 })}</span>
                </div>
              {/each}
            </div>
          {:else}
            <Steps {setting} pick={(to) => pick(setting, to)} />
          {/if}
          {@render arrow(setting, 1)}
          <p class="value" aria-hidden="true">
            {#if setting.before}<small>{setting.before}</small>{/if}<b>{now?.label}</b>{#if setting.unit}<small>{setting.unit}</small>{/if}
          </p>
        </div>
      {/each}
    </div>
    <div class="foot">
      <p class="hint"><kbd class="kbd">↑</kbd><kbd class="kbd">↓</kbd>{T.settings.choose}</p>
      <div class="done"><Cap label={T.settings.done} state={{ sign: DONE, pick: close }} across><kbd class="kbd esc" aria-hidden="true">esc</kbd></Cap></div>
      <p class="hint"><kbd class="kbd">←</kbd><kbd class="kbd">→</kbd>{T.settings.change}</p>
    </div>
  </section>
{/snippet}

<style>
  .sheet {
    display: flex;
    min-width: 0;
    flex-direction: column;
    gap: 8px;
    padding: 12px;
    container-type: inline-size;
  }
  .rows {
    display: grid;
    flex: 1;
    grid-auto-rows: 1fr;
    gap: 6px;
  }
  /* each setting has a colour of its own, on its picture, its choices and its value */
  .words {
    --c: oklch(0.76 0.12 250);
  }
  .goal {
    --c: oklch(0.78 0.14 60);
  }
  .round {
    --c: oklch(0.78 0.15 155);
  }
  .row {
    --say: var(--lit-face); /* the colour as a number or a line */
    display: grid;
    grid-template-columns: auto 182px auto minmax(0, 1fr) auto 116px;
    align-items: center;
    gap: 0 10px;
    min-height: 52px;
    padding: 0 16px 0 8px;
    border-radius: 14px;
  }
  :global(:root[data-theme="light"]) .row {
    --say: oklch(from var(--c) 0.55 c h);
  }
  .row.on {
    background: var(--well);
    box-shadow: inset 0 0 0 2px var(--open-side);
  }
  .name {
    min-width: 0;
    padding-left: 4px;
  }
  h2 {
    font-size: 18px;
    font-weight: 600;
    line-height: 22px;
  }
  .name p {
    color: var(--sub);
    font-size: 14px;
    font-weight: 500;
    line-height: 18px;
  }
  .arrow {
    display: grid;
    width: 32px;
    height: 32px;
    place-items: center;
    border-radius: 9px;
    color: var(--faint);
  }
  .on > .arrow {
    background: var(--open-face);
    box-shadow: 0 3px 0 var(--key-side);
    color: var(--ink);
  }
  .arrow:hover {
    color: var(--ink);
  }
  .arrow:disabled {
    opacity: 0.35;
    pointer-events: none;
  }
  .arrow path {
    fill: none;
    stroke: currentColor;
    stroke-width: 2.6;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .lengths {
    display: flex;
    justify-content: space-between;
    gap: 12px;
  }
  .kind {
    display: flex;
    align-items: center;
    gap: 5px;
  }
  .length {
    width: 34px;
    height: 36px;
    border-radius: 9px;
    background: var(--key);
    color: var(--ink);
    font: 600 16px/1 var(--font-mono);
  }
  .on .length,
  .length:hover {
    background: var(--open-face);
  }
  .length.on {
    background: var(--lit-face);
    color: var(--on-key);
  }
  .unit {
    margin-left: 2px;
    color: var(--sub);
    font-size: 14px;
    font-weight: 500;
  }
  .value {
    display: flex;
    align-items: baseline;
    justify-content: flex-end;
    gap: 6px;
    white-space: nowrap;
  }
  .value b {
    color: var(--say);
    font: 600 30px/1 var(--font-mono);
    letter-spacing: -0.04em;
  }
  .value small {
    color: var(--sub);
    font-size: 14px;
    font-weight: 500;
  }
  .foot {
    display: grid;
    grid-template-columns: 1fr minmax(0, 48%) 1fr;
    align-items: center;
    gap: 12px;
  }
  .hint {
    display: flex;
    align-items: center;
    gap: 5px;
    color: var(--sub);
    font-size: 15px;
    font-weight: 500;
  }
  .hint:last-child {
    justify-content: flex-end;
  }
  .hint kbd:nth-of-type(2) {
    margin-right: 5px;
  }
  .done {
    height: 46px;
  }
  .esc {
    position: absolute;
    top: 9px;
    right: 9px;
  }
  /* forced colours drop every fill and shadow */
  @media (forced-colors: active) {
    .row.on {
      outline: 2px solid;
      outline-offset: -2px;
    }
    .length.on {
      forced-color-adjust: none;
      background: Highlight;
      color: HighlightText;
    }
  }
  /* a low window: the board is low too, and the rows with it */
  @media (max-height: 34.99em) {
    .sheet {
      gap: 6px;
      padding: 8px;
    }
    .rows {
      gap: 3px;
    }
    .row {
      min-height: 43px;
      --sign: 34px;
    }
    h2 {
      line-height: 19px;
    }
    .name p {
      font-size: 13px;
      line-height: 15px;
    }
    .length {
      height: 32px;
    }
    .value b {
      font-size: 26px;
    }
    .done {
      height: 40px;
    }
    .esc {
      top: 6px;
    }
  }
  /* a smaller board: the lengths and their units take the place of the value beside them */
  @container (max-width: 820px) {
    .round {
      grid-template-columns: auto 182px auto minmax(0, 1fr) auto;
      padding-right: 8px;
    }
    .round .value {
      display: none;
    }
  }
  /* a narrow window, as a laptop at 200 % zoom */
  @container (max-width: 700px) {
    .row {
      grid-template-columns: auto 72px auto minmax(0, 1fr) auto 112px;
      gap: 0 8px;
    }
    .round {
      grid-template-columns: auto 72px auto minmax(0, 1fr) auto;
    }
    .name p {
      display: none;
    }
  }
  @container (max-width: 600px) {
    .row {
      --sign: 0px;
    }
  }
  /* and as one at 400 %: the choices are under the name */
  @container (max-width: 520px) {
    .rows {
      grid-auto-rows: auto;
    }
    .row,
    .round {
      --sign: 34px;
      grid-template-columns: auto 1fr auto;
      gap: 6px 8px;
      padding: 6px 8px;
    }
    .arrow {
      display: none;
    }
    .round .value {
      display: flex;
    }
    .row > :global([data-control]),
    .lengths {
      grid-row: 2;
      grid-column: 1 / -1;
    }
    .lengths {
      flex-wrap: wrap;
      gap: 6px 12px;
    }
    .foot {
      grid-template-columns: 1fr 1fr;
      gap: 8px;
    }
    .done {
      order: 1;
      grid-column: 1 / -1;
    }
  }
</style>
