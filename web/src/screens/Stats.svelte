<script lang="ts">
  // The stats of the mode you are in, over the typing screen, read top down as three questions and no more. Where
  // am I: the mode's path as a line of stations (Learn's letters, Reinforce's word levels), mine marked.
  // Am I getting better: the mode's own measure round by round, against the line to reach, with three numbers
  // over it. What holds me back: the board coloured by how right or how fast each key is. Nothing to press: Esc,
  // ~ or Tab goes back to the round; a round on the line says more when pointed at.
  import { fit } from "../ui/fit";
  import { layer, Rank } from "../core/route.svelte";
  import type { Round } from "../core/api-types";
  import { fingerColor } from "../core/keys";
  import { app, type Mode } from "../core/state.svelte";
  import { saved } from "../core/today";
  import { type Part, T } from "../core/texts.svelte";
  import { learnTarget } from "../modes/learn";
  import LetterTile from "../modes/LetterTile.svelte";
  import Keyboard from "../typing/Keyboard.svelte";
  import Gauge from "../ui/Gauge.svelte";
  import { tip } from "../ui/tip";
  import { trendChart } from "./trend";

  let { mode }: { mode: Mode } = $props();

  const W = 868; // the line's field, in its own units: the page scales it to the room
  const H = 170;
  const LATELY = 10; // the number shown is the mean of this many last rounds, its change is against as many before
  const SMOOTH = 5; // the line's mean is taken over this many rounds: one round's luck is not the way it goes
  // a key's time against the typist's usual one, as the board's five colours: from 8 % faster to 20 % slower
  const PACE = [
    { upTo: 0.92, shade: 98 },
    { upTo: 1, shade: 94 },
    { upTo: 1.08, shade: 90 },
    { upTo: 1.2, shade: 85 },
  ];

  const history = $derived(mode === "learn" ? app.learn?.history : app.reinforce?.history);
  const empty = $derived(!history || history.count === 0);
  const rounds = $derived([...(history?.rounds ?? [])].reverse()); // oldest first
  const day = (r: Round) => new Date(r.finishedAt).toLocaleDateString(app.lang, { day: "numeric", month: "short" });

  // Learn's path: the letters in the order they open
  const learn = $derived(app.learn);
  // the letter that holds the next one back and the line it must reach, as on the line under the text
  const target = $derived(mode === "learn" ? learnTarget() : null);
  const focused = $derived(target?.letter);
  const waiting = $derived(target?.next);
  // Reinforce's path: the word levels, the rounds at the goal's speed that open the next one
  const reinforce = $derived(mode === "reinforce" ? app.reinforce : null);
  const nextWords = $derived(reinforce?.wordLevels[app.level]);

  // the board: open letters by how right they are; the marked key and the keys hit instead of it
  // the board, each mode by its own measure: Learn's open letters by how right they are, Reinforce's by how long
  // a key takes against the typist's usual time for one
  const letters = $derived((mode === "learn" ? (learn?.letters ?? []) : (app.reinforce?.letters ?? [])).filter((l) => l.open && l.count > 0));
  const timed = $derived(letters.filter((l) => l.avgMs > 0));
  const usual = $derived(timed.reduce((s, l) => s + l.avgMs * l.count, 0) / Math.max(1, timed.reduce((s, l) => s + l.count, 0)));
  const bySpeed = $derived(mode === "reinforce" && usual > 0);
  const heat = $derived(
    Object.fromEntries(
      bySpeed
        ? timed.map((l) => [l.char, PACE.find((p) => l.avgMs / usual <= p.upTo)?.shade ?? 70])
        : letters.map((l) => [l.char, Math.round(l.level)]),
    ),
  );
  const labels = $derived(bySpeed ? Object.fromEntries(timed.map((l) => [l.char, `${Math.round(l.avgMs)}`])) : null);
  const mark = $derived(focused?.char ?? "");
  const slips = $derived(
    Object.fromEntries((mode === "learn" ? (learn?.confusions ?? []) : []).filter((c) => c.want === mark).map((c) => [c.typed, c.n])),
  );
  const mostSlips = $derived(Math.max(0, ...Object.values(slips)));

  const avg = (vs: number[]) => (vs.length ? vs.reduce((s, v) => s + v, 0) / vs.length : 0);
  /** measure is one number over the rounds: what it is lately and how that changed. */
  function measure(label: string, color: string, unit: string, f: (r: Round) => number) {
    const vs = rounds.map(f);
    const now = avg(vs.slice(-LATELY));
    const before = vs.length > LATELY ? avg(vs.slice(-2 * LATELY, -LATELY)) : null;
    const d = before === null ? 0 : Math.round(now - before);
    return {
      label,
      color,
      unit,
      values: vs,
      now: Math.round(now),
      chip: d > 0 ? T.stats.up(d) : d < 0 ? T.stats.down(d) : T.stats.steady,
      tone: d > 0 ? "bg-good/15 text-good-text" : d < 0 ? "bg-bad-soft text-bad" : "bg-raised text-sub",
    };
  }
  const accuracy = $derived(measure(T.result.accuracy, "var(--good-text)", "%", (r) => r.accuracy));
  const speed = $derived(measure(T.result.speed, "var(--accent-text)", T.live.wpm, (r) => r.wpm));
  // the mode's own measure is the big one, with the line; the other stands small under it
  const main = $derived(mode === "learn" ? accuracy : speed);
  const other = $derived(mode === "learn" ? speed : accuracy);
  const trend = $derived(
    trendChart(
      rounds.map((r, n) => ({ value: main.values[n] ?? 0, day: day(r) })),
      W,
      H,
      mode === "learn" ? { step: 5, most: 100, mark: learn?.mastery, smooth: SMOOTH } : { step: 10, mark: reinforce?.goal, smooth: SMOOTH },
    ),
  );
  const last = $derived(trend?.points.at(-1));
  const best = $derived(trend?.points.find((p) => p.best));

  // The rounds where a letter opened in Learn: the line marks them. A round keeps the number of letters open after
  // it; the letters open in their order.
  const opens = $derived.by(() => {
    if (mode !== "learn" || !learn) return [];
    const whole = (history?.count ?? 0) <= rounds.length; // the first of these rounds is the first ever
    const out: { char: string; round: number; took: number | null }[] = [];
    let from = whole ? -1 : null;
    rounds.forEach((r, n) => {
      const before = rounds[n - 1]?.unlocked;
      if (n === 0 || r.unlocked === undefined || before === undefined || r.unlocked <= before) return;
      for (const l of learn.letters.slice(before, r.unlocked)) out.push({ char: l.char, round: n, took: from === null ? null : n - from });
      from = n;
    });
    return out;
  });

  // three numbers, in one row: the mode's own measure first, in its colour, then the other one, then the rounds
  // typed in both modes; under each, what moved lately or what today added
  const tiles = $derived.by(() => {
    const all = [app.learn, app.reinforce].reduce((n, s) => n + (s?.history.all ?? 0), 0);
    const of = (m: typeof main, own: boolean) => ({
      label: m.label,
      color: own ? m.color : "var(--dim)",
      value: `${m.now}`,
      unit: m.unit,
      note: m.chip,
      tone: m.tone.replace(/bg-\S+ ?/, ""),
    });
    return [
      of(main, true),
      of(other, false),
      { label: T.footer.rounds(all), color: "var(--dim)", value: `${all}`, unit: "", note: `${saved().rounds} ${T.stats.today}`, tone: "text-sub" },
    ];
  });

  // the round of the line the pointer is over: its number and its day stand by its point
  let pointed = $state<number | null>(null);
  const shown = $derived(pointed === null ? null : trend?.points[pointed]);
  function point(node: HTMLElement) {
    const over = (e: PointerEvent) => {
      const box = node.getBoundingClientRect();
      const x = ((e.clientX - box.left) / box.width) * W;
      const points = trend?.points ?? [];
      pointed = points.length ? points.reduce((near, p, n) => (Math.abs(p.x - x) < Math.abs((points[near]?.x ?? 0) - x) ? n : near), 0) : null;
    };
    const gone = () => (pointed = null);
    node.addEventListener("pointermove", over);
    node.addEventListener("pointerleave", gone);
    return {
      destroy() {
        node.removeEventListener("pointermove", over);
        node.removeEventListener("pointerleave", gone);
      },
    };
  }

  layer(Rank.stats, (e) => {
    if (e.key === "Escape" || e.code === "Backquote" || e.key === "Tab") {
      e.preventDefault();
      app.statsOpen = false;
    }
  });
</script>

<!-- a text with its letters in tiles: the open letter in its finger's colour, the waiting one outlined -->
{#snippet text(parts: Part[])}
  {#each parts as p, i (i)}{#if p.letter}{@const char = p.text.toLowerCase()}<LetterTile
        {char}
        state={char === focused?.char ? "open" : "next"}
        class="mx-[0.1em] inline-grid h-[1.2em] min-w-[1.2em] rounded-[0.28em] align-[-0.1em] text-[0.85em] leading-none"
      />{:else}{p.text}{/if}{/each}
{/snippet}

<!-- the big number of the path, with its name and what stands beside it -->
{#snippet where(big: string, name: string, beside: string)}
  <div class="flex items-end gap-3.5">
    <b class="font-mono text-[76px] leading-[0.78] font-semibold max-md:text-[52px]">{big}</b>
    <span class="flex flex-col gap-2 pb-px">
      <span class="caption text-accent-text">{name}</span>
      <span class="font-mono text-lg leading-none text-sub">{beside}</span>
    </span>
  </div>
{/snippet}

<!-- how many times Learn was finished and restarted: only once there is something to count, a restart with no round after it too -->
{#snippet times()}
  {#if mode === "learn" && learn && (learn.finished || learn.restarts)}
    <p class="text-sm font-medium text-sub">
      {[learn.finished ? T.stats.finished(learn.finished) : "", learn.restarts ? T.stats.restarts(learn.restarts) : ""].filter(Boolean).join(" · ")}
    </p>
  {/if}
{/snippet}

<!-- scaled, whole, to the room between the header and the footer, as a typing screen is: a short laptop sees all of it;
     the room is no wider than a wide laptop's, so a big screen does not blow the numbers up -->
<div class="flex w-full justify-center md:h-full md:min-h-0">
<section use:fit={true} class="enter flex w-full max-w-[1500px] flex-col gap-7 max-md:gap-8 {empty ? 'self-center' : 'self-start'}" aria-label="{T.nav[mode]} {T.nav.stats}">
  {#if empty}
    <!-- nothing typed yet: one sentence, in the middle of the room -->
    <div class="flex flex-col items-center gap-5 py-16 text-center">
      <p class="text-lg font-medium text-balance text-sub">{T.stats.none}</p>
      {@render times()}
    </div>
  {:else}
    <!-- 1. Where I am: the path, my station marked. -->
    <div class="flex flex-col gap-3">
      <div class="flex items-end justify-between gap-8 max-md:flex-col max-md:items-start max-md:gap-4">
        {#if mode === "learn" && learn}
          {@render where(`${learn.unlocked}`, T.stats.letters, `/ ${learn.letters.length}`)}
          <div class="flex items-center gap-4">
            <p class="max-w-[440px] text-right text-[17px] leading-snug font-medium text-balance text-sub max-md:text-left max-md:text-sm">
              {#if target && focused && waiting}{@render text(T.stats.tiled.bring(focused.char, target.line, waiting.char))}{:else}{T.stats.allOpen}. {T.stats.toReinforce}{/if}
            </p>
            {#if target && focused}
              <Gauge letter={focused.char} value={focused.level} mark={target.line} color={fingerColor(focused.char)} size={64} />
            {/if}
          </div>
        {:else if reinforce}
          {@render where(T.words(reinforce.wordLevels[app.level - 1] ?? 0), T.level.label, `${T.goal.label.toLowerCase()} ${T.goal.wpm(reinforce.goal)}`)}
          {@const words = reinforce.wordLevels[app.level - 1] ?? 0}
          {@const own = reinforce.owned[app.level - 1] ?? 0}
          <div class="flex items-center gap-6 max-md:flex-col max-md:items-start max-md:gap-4">
            <p class="max-w-[420px] text-right text-[17px] leading-snug font-medium text-balance text-sub max-md:text-left max-md:text-sm">
              {nextWords ? T.toNext(Math.max(0, reinforce.standing.passesUp - reinforce.standing.passes), T.words(nextWords)) : T.stats.topLevel}
            </p>
            <!-- how much of the level is the typist's already: the words typed fast and right -->
            {#if words}
              <div class="flex flex-none flex-col gap-2">
                <span class="font-mono text-[26px] leading-none font-semibold">{own}<span class="ml-1.5 text-base font-medium text-sub">/ {words}</span></span>
                <span class="h-1.5 w-[150px] overflow-hidden rounded-full bg-track"
                  ><span class="block h-full rounded-full bg-accent" style:width="{Math.max(3, (own / words) * 100)}%"></span></span
                >
                <span class="caption text-xs text-dim">{T.stats.owned}</span>
              </div>
            {/if}
          </div>
        {/if}
      </div>
      <!-- the stations stand on a rail (Learn's letters on it, Reinforce's levels along it); a phone has no room for a line of them, so they wrap there and the rail and the train go -->
      <div class="relative flex items-end justify-between gap-1 pt-10 max-md:flex-wrap max-md:justify-start max-md:gap-1.5 max-md:pt-0 {mode === 'learn' ? 'mb-2' : ''}">
        <span class="absolute inset-x-0 h-0.5 rounded-full bg-track max-md:hidden {mode === 'learn' ? '-bottom-2' : 'bottom-[15px]'}"></span>
        {#if mode === "learn" && learn}
          {#each learn.letters as l, i (l.char)}
            <span class="relative">
              <LetterTile
                char={l.char}
                state={l.open ? "open" : i === learn.unlocked ? "next" : "later"}
                class="grid size-8 rounded-lg text-[15px] max-md:size-[22px] max-md:rounded-[7px] max-md:text-xs"
                about={l.open ? T.letter.accuracy(Math.round(l.level)) : i === learn.unlocked ? T.letter.next : undefined}
              />
            </span>
          {/each}
        {:else if reinforce}
          {#each reinforce.wordLevels as words, i (words)}
            {@const at = i + 1 === app.level}
            <span
              class="relative grid h-8 min-w-16 place-items-center rounded-lg px-3 font-mono text-[15px] font-semibold {at
                ? 'bg-accent text-on-accent'
                : i + 1 < app.level
                  ? 'bg-surface text-accent-text shadow-[inset_0_0_0_1px_var(--color-accent-edge)]'
                  : 'bg-raised text-dim'}"
            >
              {T.words(words)}
            </span>
            <!-- between my level and the next: the rounds at the goal's speed, of those the next one takes -->
            {#if at && nextWords}
              <span
                class="relative flex h-8 items-center gap-2 bg-paper px-3 max-md:px-1"
                role="img"
                aria-label={T.standing(reinforce.standing.passes, reinforce.standing.passesUp)}
              >
                {#each Array(reinforce.standing.passesUp) as _, n (n)}
                  <span class="size-2.5 rounded-full {n < reinforce.standing.passes ? 'bg-accent' : 'bg-track'}"></span>
                {/each}
              </span>
            {/if}
          {/each}
        {/if}
      </div>
      <span class="self-end">{@render times()}</span>
    </div>

    <!-- 2. Three numbers in one row: the mode's own measure first, then the other one and the rounds typed. -->
    <div class="grid grid-cols-[1.5fr_1fr_1fr] gap-3 max-md:grid-cols-2">
      {#each tiles as t, n (t.label)}
        <div
          class="flex flex-col items-start justify-between gap-2 rounded-xl px-4 py-3.5"
          style:background={n ? "var(--surface)" : `color-mix(in oklab, ${t.color} 12%, var(--surface))`}
        >
          <span class="caption text-xs" style:color={t.color}>{t.label}</span>
          <b class="font-mono leading-none font-semibold whitespace-nowrap {n ? 'text-[28px]' : 'text-[46px] max-md:text-[38px]'}"
            >{t.value}<span class="ml-1.5 text-sm text-sub">{t.unit}</span></b
          >
          <span class="font-mono text-[13px] leading-none font-medium whitespace-nowrap {t.tone}">{t.note}</span>
        </div>
      {/each}
    </div>

    <!-- 3. Two fields side by side. Left, what moves: the mode's measure round by round against the line to reach. Right, what holds me back: the letters' keys, coloured by the mode's own measure. -->
    <div class="grid grid-cols-[minmax(0,1fr)_548px] gap-x-10 gap-y-7 max-md:grid-cols-1 max-md:gap-y-8">
      {#if trend}
      <div class="flex flex-col gap-3">
        <div class="flex items-center justify-between gap-4 pl-[44px] max-md:justify-end">
          <span class="caption text-xs" style:color={main.color}>{main.label}<span class="text-dim max-md:hidden">&nbsp;· {T.stats.byRound}</span></span>
          <span class="flex items-center gap-5 text-xs text-sub">
            <span class="flex items-center gap-1.5"><span class="size-2 rounded-full bg-clean"></span>{T.stats.record}</span>
            {#if trend.mark !== null}<span class="flex items-center gap-1.5"
                ><span class="w-4 border-t border-dashed border-dim"></span><span class="lowercase">{mode === "learn" ? T.stats.mark : T.goal.label}</span></span
              >{/if}
          </span>
        </div>
        <div class="grid grid-cols-[32px_1fr] gap-x-3">
          <div class="relative font-mono text-xs text-dim" aria-hidden="true">
            {#each trend.ticks as t (t.value)}<span class="absolute right-0 -translate-y-1/2 leading-none" style:top="{(t.y / H) * 100}%">{t.value}</span>{/each}
          </div>
          <div class="relative max-md:!aspect-[5/2]" style:aspect-ratio="{W} / {H}" use:point>
            <svg viewBox="0 0 {W} {H}" preserveAspectRatio="none" class="absolute inset-0 size-full overflow-visible" aria-hidden="true">
              <defs
                ><linearGradient id="trend-line" x1="0" y1="0" x2="0" y2="1"
                  ><stop offset="0" stop-color={main.color} stop-opacity="0.2" /><stop offset="1" stop-color={main.color} stop-opacity="0" /></linearGradient
                ></defs
              >
              {#each trend.ticks as t (t.value)}<line x1="0" x2={W} y1={t.y} y2={t.y} stroke="var(--line)" />{/each}
              {#each trend.days.slice(1) as d (d.x)}<line x1={d.x} x2={d.x} y1="0" y2={H} stroke="var(--line)" />{/each}
              {#if trend.mark !== null}<line x1="0" x2={W} y1={trend.mark} y2={trend.mark} stroke="var(--dim)" stroke-dasharray="3 5" />{/if}
              <g class="rise">
                <path d={trend.area} fill="url(#trend-line)" />
                <path d={trend.line} fill="none" stroke={main.color} stroke-opacity="0.38" stroke-width="1.25" stroke-linejoin="round" vector-effect="non-scaling-stroke" />
                <path d={trend.mean} fill="none" stroke={main.color} stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke" />
              </g>
              {#if shown}<line x1={shown.x} x2={shown.x} y1="0" y2={H} stroke="var(--dim)" />{/if}
            </svg>
            <!-- Learn: the round a letter opened in, the letter standing over it -->
            {#each opens as o (o.char)}
              {@const p = trend.points[o.round]}
              {#if p}<span class="pointer-events-none absolute -top-2.5 -translate-x-1/2 max-md:hidden" style:left="{(p.x / W) * 100}%"
                  ><LetterTile char={o.char} state="open" class="grid size-5 rounded-[5px] text-[11px]" /></span
                >{/if}
            {/each}
            <!-- the marked rounds are dots of the page, not of the drawing: they stay round where the line is stretched -->
            {#each [{ p: best, color: "var(--clean)" }, { p: last === best ? undefined : last, color: "var(--ink)" }, { p: shown, color: main.color }] as dot, n (n)}
              {#if dot.p}<span
                  class="pointer-events-none absolute size-2.5 -translate-1/2 rounded-full shadow-[0_0_0_2px_var(--paper)]"
                  style:left="{(dot.p.x / W) * 100}%"
                  style:top="{(dot.p.y / H) * 100}%"
                  style:background={dot.color}
                ></span>{/if}
            {/each}
            {#if shown}
              <span
                class="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full rounded-lg border border-line bg-raised px-2.5 py-1 font-mono text-[13px] font-semibold whitespace-nowrap shadow-[0_8px_24px_rgb(0_0_0/.3)]"
                style:left="{(shown.x / W) * 100}%"
                style:top="calc({(shown.y / H) * 100}% - 10px)"
                >{Math.round(shown.value)}<span class="ml-1 text-sub">{main.unit}</span><span class="ml-2 font-normal text-dim">{shown.day}</span></span
              >
            {/if}
          </div>
          <div class="relative col-start-2 mt-2 h-4 font-mono text-xs text-dim max-md:hidden" aria-hidden="true">
            {#each trend.days as d (d.x)}<span class="absolute whitespace-nowrap" style:left="{(d.x / W) * 100}%">{d.label}</span>{/each}
          </div>
          <!-- a phone has room for the two ends only -->
          <div class="col-start-2 mt-2 hidden justify-between font-mono text-xs text-dim max-md:flex" aria-hidden="true">
            <span>{trend.points[0]?.day}</span><span>{last?.day}</span>
          </div>
        </div>
      </div>
      {:else}<span></span>{/if}
      {#if app.layout}
        <div class="flex flex-col gap-3">
          <div class="flex items-center justify-between gap-4">
            <span class="caption text-xs text-dim">{bySpeed ? T.stats.byKeySpeed : T.stats.byKey}</span>
            <span class="flex items-center gap-2 font-mono text-xs text-sub">
              {bySpeed ? `${Math.round(usual * 1.2)} ${T.live.ms}` : "80%"}
              <span class="h-2 w-[90px] rounded-full bg-[linear-gradient(90deg,#f28885,#e99355,#e9c85e,#98b958,#69c27e)]"></span>
              {bySpeed ? `${Math.round(usual * 0.92)} ${T.live.ms}` : "98%"}
            </span>
          </div>
          <div class="h-[211px] w-[548px] max-md:hidden">
            <div class="w-[609px] origin-top-left scale-[.9]"><Keyboard layout={app.layout} {heat} {labels} {mark} {slips} lettersOnly /></div>
          </div>
          <div class="hidden h-[125px] w-[326px] self-center max-md:block">
            <div class="w-[609px] origin-top-left scale-[.535]"><Keyboard layout={app.layout} {heat} {mark} {slips} lettersOnly showPct={false} /></div>
          </div>
          {#if mostSlips}
            <span class="flex items-center gap-2.5 self-center text-[15px] font-medium text-sub">
              <span class="grid h-6 min-w-6 place-items-center rounded-full bg-[#f28885] px-1.5 font-mono text-[13px] font-bold text-on-accent">{mostSlips}</span>
              {T.stats.slips(mark, mostSlips)}
            </span>
          {/if}
        </div>
      {:else}<span></span>{/if}
    </div>
  {/if}
</section>
</div>

<style>
  .rise {
    transform-origin: 0 100%;
    transform-box: fill-box;
    animation: rise 420ms var(--ease) backwards;
  }
  @keyframes rise {
    from {
      transform: scaleY(0.2);
      opacity: 0;
    }
  }
</style>
