<script lang="ts">
  // The stats of the mode you are in, over the typing screen, read top down as three questions and no more. Where
  // am I: the mode's rail, as over the text. Am I getting better: three numbers, then the mode's own measure round
  // by round against the line to reach. What holds me back: the letter keys coloured by how right or how fast each
  // is. No cards: groups stand apart by space. Esc, ~ or Tab goes back to the round; a round on the line says more
  // when pointed at. At the foot, quietly, the progress data: export, import, start over.
  import { fit } from "../ui/fit";
  import { layer, Rank } from "../core/route.svelte";
  import type { Round } from "../core/api-types";
  import { app, type Mode } from "../core/state.svelte";
  import { roundsToday } from "../core/today";
  import { T } from "../core/texts.svelte";
  import { learnTarget, liveLevel } from "../modes/learn";
  import LearnLine from "../modes/LearnLine.svelte";
  import ReinforceLine from "../modes/ReinforceLine.svelte";
  import Keyboard from "../typing/Keyboard.svelte";
  import Data from "./Data.svelte";
  import { trendChart } from "./trend";

  let { mode }: { mode: Mode } = $props();

  const W = 520; // the line's field, in its own units: the page scales it to the room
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
  // the heatmap's five colours, worst to best, as its legend shows them (typing/Keyboard.svelte draws the keys)
  const SCALE = ["#f28885", "#e99355", "#e9c85e", "#98b958", "#69c27e"];

  const history = $derived(mode === "learn" ? app.learn?.history : app.reinforce?.history);
  const empty = $derived(!history || history.count === 0);
  const rounds = $derived([...(history?.rounds ?? [])].reverse()); // oldest first
  const day = (r: Round) => new Date(r.finishedAt).toLocaleDateString(app.lang, { day: "numeric", month: "short" });

  const learn = $derived(app.learn);
  // the letter that holds the next one back, as the rail's note names it: its key is marked on the board
  const target = $derived(mode === "learn" ? learnTarget() : null);
  const reinforce = $derived(mode === "reinforce" ? app.reinforce : null);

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
        : // Learn's by the rail's own count, so a letter reads the same on both
          letters.map((l) => [l.char, mode === "learn" ? liveLevel(l, learn) : Math.round(l.level)]),
    ),
  );
  const labels = $derived(bySpeed ? Object.fromEntries(timed.map((l) => [l.char, `${Math.round(l.avgMs)}`])) : null);
  const mark = $derived(target?.letter.char ?? "");
  const slips = $derived(
    Object.fromEntries((mode === "learn" ? (learn?.confusions ?? []) : []).filter((c) => c.want === mark).map((c) => [c.typed, c.n])),
  );
  const mostSlips = $derived(Math.max(0, ...Object.values(slips)));

  const avg = (vs: number[]) => (vs.length ? vs.reduce((s, v) => s + v, 0) / vs.length : 0);
  /** measure is one number over the rounds: what it is lately and how that changed. */
  function measure(label: string, unit: string, f: (r: Round) => number) {
    const vs = rounds.map(f);
    const now = avg(vs.slice(-LATELY));
    const before = vs.length > LATELY ? avg(vs.slice(-2 * LATELY, -LATELY)) : null;
    const d = before === null ? 0 : Math.round(now - before);
    return {
      label,
      unit,
      values: vs,
      now: Math.round(now),
      note: d > 0 ? T.stats.up(d) : d < 0 ? T.stats.down(d) : T.stats.steady,
      tone: d > 0 ? "text-good-text" : d < 0 ? "text-bad" : "",
    };
  }
  const accuracy = $derived(measure(T.result.accuracy, "%", (r) => r.accuracy));
  const speed = $derived(measure(T.result.speed, T.live.wpm, (r) => r.wpm));
  // the mode's own measure is the first number, in the accent, and the line; the other stands beside it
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
    const out: { char: string; round: number }[] = [];
    rounds.forEach((r, n) => {
      const before = rounds[n - 1]?.unlocked;
      if (n === 0 || r.unlocked === undefined || before === undefined || r.unlocked <= before) return;
      for (const l of learn.letters.slice(before, r.unlocked)) out.push({ char: l.char, round: n });
    });
    return out;
  });

  // three numbers in one row: the mode's own measure, then the other one, then the rounds typed in both modes;
  // beside each name, what moved lately or what today added
  const numbers = $derived.by(() => {
    const all = [app.learn, app.reinforce].reduce((n, s) => n + (s?.history.count ?? 0), 0);
    return [
      { label: main.label, value: main.now, unit: main.unit, note: main.note, tone: main.tone },
      { label: other.label, value: other.now, unit: other.unit, note: other.note, tone: other.tone },
      { label: T.footer.rounds(all), value: all, unit: "", note: `${roundsToday()} ${T.stats.today}`, tone: "" },
      // Reinforce's words owned of its level's: said nowhere else. Learn's letters open are its rail already
      ...(mode === "reinforce"
        ? [
            {
              label: T.stats.owned,
              value: app.reinforce?.owned[app.level - 1] ?? 0,
              unit: `/ ${app.reinforce?.wordLevels[app.level - 1] ?? 0}`,
              note: "",
              tone: "",
            },
          ]
        : []),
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

<!-- how many times Learn was finished and restarted: only once there is something to count, a restart with no round after it too -->
{#snippet times()}
  {#if mode === "learn" && learn && (learn.finished || learn.restarts)}
    <p class="font-mono text-sm font-medium text-sub">
      {[learn.finished ? T.stats.finished(learn.finished) : "", learn.restarts ? T.stats.restarts(learn.restarts) : ""].filter(Boolean).join(" · ")}
    </p>
  {/if}
{/snippet}

<!-- scaled, whole, to the room between the header and the footer, as a typing screen is: a short laptop sees all of it;
     as wide as the typing screen's column, so the rail stands where it stands over the text -->
<div class="flex w-full justify-center md:h-full md:min-h-0">
<section use:fit={true} class="enter flex w-full max-w-[960px] flex-col gap-11 max-md:gap-9 {empty ? 'self-center' : 'self-start'}" aria-label="{T.nav[mode]} {T.nav.stats}">
  {#if empty}
    <!-- nothing typed yet: one sentence, in the middle of the room -->
    <div class="flex flex-col items-center gap-5 py-16 text-center">
      <p class="text-lg font-medium text-balance text-sub">{T.stats.none}</p>
      {@render times()}
    </div>
    <Data center />
  {:else}
    <!-- 1. Where I am: the rail, as over the text; on a phone in from the edges, where its end stations would be cut -->
    <div class="flex flex-col gap-3 max-md:px-3">
      {#if mode === "learn"}<LearnLine plain />{:else}<ReinforceLine stats />{/if}
      {@render times()}
    </div>

    <!-- 2. The numbers across the whole row: the mode's own measure in the accent, the other one, the rounds typed and,
         in Reinforce, the words of its level owned -->
    <div class="flex items-end justify-between gap-10 max-md:flex-wrap max-md:justify-start max-md:gap-x-10 max-md:gap-y-6" data-numbers>
      {#each numbers as n, i (n.label)}
        <div class="flex flex-col gap-1.5">
          <b class="font-mono text-[52px] leading-none font-semibold tracking-[-0.03em] whitespace-nowrap max-md:text-[40px] {i ? 'text-ink' : 'text-accent-text'}"
            >{n.value}{#if n.unit}<small class="{n.unit === '%' ? '' : 'ml-1'} text-lg font-medium tracking-normal text-sub">{n.unit}</small>{/if}</b
          >
          <span class="font-mono text-[13px] font-medium whitespace-nowrap text-sub lowercase">{n.label}{#if n.note}{" · "}<span class={n.tone}>{n.note}</span>{/if}</span>
        </div>
      {/each}
    </div>

    <!-- 3. Two columns. Left, what moves: the mode's measure round by round against the line to reach. Right, what
         holds me back: the letter keys, coloured by the mode's own measure. -->
    <div class="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-14 max-md:grid-cols-1 max-md:gap-9">
      {#if trend}
        <!-- room over the line for the letters that opened, which stand over their rounds -->
        <div class="flex flex-col {opens.length ? 'gap-7' : 'gap-3'}">
          <div class="flex items-center justify-between gap-4 pl-[38px] font-mono text-[13px] font-medium whitespace-nowrap text-sub">
            <span class="lowercase">{main.label}<span class="max-md:hidden">&nbsp;· {T.stats.byRound}</span></span>
            <span class="flex items-center gap-5">
              <span class="flex items-center gap-1.5"><span class="size-2 rounded-full bg-clean"></span>{T.stats.record}</span>
              {#if trend.mark !== null}<span class="flex items-center gap-1.5"
                  ><span class="w-4 border-t-2 border-dashed border-faint"></span><span class="lowercase">{mode === "learn" ? T.stats.mark : T.goal.label}</span></span
                >{/if}
            </span>
          </div>
          <div class="grid grid-cols-[26px_1fr] gap-x-3">
            <div class="relative font-mono text-xs text-faint" aria-hidden="true">
              {#each trend.ticks as t (t.value)}<span class="absolute right-0 -translate-y-1/2 leading-none" style:top="{(t.y / H) * 100}%">{t.value}</span>{/each}
            </div>
            <div class="relative max-md:!aspect-[5/2]" style:aspect-ratio="{W} / {H}" use:point data-trend>
              <svg viewBox="0 0 {W} {H}" preserveAspectRatio="none" class="absolute inset-0 size-full overflow-visible" aria-hidden="true">
                {#each trend.ticks as t (t.value)}<line x1="0" x2={W} y1={t.y} y2={t.y} stroke="var(--ghost)" vector-effect="non-scaling-stroke" />{/each}
                {#if trend.mark !== null}<line
                    x1="0"
                    x2={W}
                    y1={trend.mark}
                    y2={trend.mark}
                    stroke="var(--faint)"
                    stroke-dasharray="4 5"
                    vector-effect="non-scaling-stroke"
                  />{/if}
                <g class="rise">
                  <path d={trend.area} fill="var(--accent-text)" fill-opacity="0.07" />
                  <path d={trend.line} fill="none" stroke="var(--accent-text)" stroke-opacity="0.3" stroke-width="1.25" stroke-linejoin="round" vector-effect="non-scaling-stroke" />
                  <path d={trend.mean} fill="none" stroke="var(--accent-text)" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke" />
                </g>
                {#if shown}<line x1={shown.x} x2={shown.x} y1="0" y2={H} stroke="var(--faint)" vector-effect="non-scaling-stroke" />{/if}
              </svg>
              <!-- Learn: the round a letter opened in, the letter over it: in grey, as the keys under it colour by accuracy -->
              {#each opens as o (o.char)}
                {@const p = trend.points[o.round]}
                {#if p}<span
                    class="pointer-events-none absolute -top-6 -translate-x-1/2 font-mono text-xs font-semibold text-sub max-md:hidden"
                    style:left="{(p.x / W) * 100}%">{o.char}</span
                  >{/if}
              {/each}
              <!-- the marked rounds are dots of the page, not of the drawing: they stay round where the line is stretched -->
              {#each [{ p: best, color: "var(--clean)" }, { p: last === best ? undefined : last, color: "var(--accent-text)" }, { p: shown, color: "var(--ink)" }] as dot, n (n)}
                {#if dot.p}<span
                    class="pointer-events-none absolute size-2.5 -translate-1/2 rounded-full shadow-[0_0_0_2px_var(--paper)]"
                    style:left="{(dot.p.x / W) * 100}%"
                    style:top="{(dot.p.y / H) * 100}%"
                    style:background={dot.color}
                  ></span>{/if}
              {/each}
              {#if shown}
                <span
                  class="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full rounded-lg bg-surface px-2.5 py-1 font-mono text-[13px] font-semibold whitespace-nowrap"
                  style:left="{(shown.x / W) * 100}%"
                  style:top="calc({(shown.y / H) * 100}% - 10px)"
                  >{Math.round(shown.value)}<span class="{main.unit === '%' ? '' : 'ml-1'} text-sub">{main.unit}</span><span class="ml-2 font-normal text-sub">{shown.day}</span></span
                >
              {/if}
            </div>
            <div class="relative col-start-2 mt-2 h-4 font-mono text-xs text-faint max-md:hidden" aria-hidden="true">
              {#each trend.days as d (d.x)}<span class="absolute whitespace-nowrap" style:left="{(d.x / W) * 100}%">{d.label}</span>{/each}
            </div>
            <!-- a phone has room for the two ends only -->
            <div class="col-start-2 mt-2 hidden justify-between font-mono text-xs text-faint max-md:flex" aria-hidden="true">
              <span>{trend.points[0]?.day}</span><span>{last?.day}</span>
            </div>
          </div>
        </div>
      {:else}<span></span>{/if}
      {#if app.layout}
        <div class="flex flex-col gap-3">
          <div class="flex items-center justify-between gap-6 font-mono text-[13px] font-medium whitespace-nowrap text-sub">
            <span class="lowercase">{bySpeed ? T.stats.byKeySpeed : T.stats.byKey}</span>
            <!-- the five colours, worst to best: five dots, not a gradient -->
            <span class="flex items-center gap-2 text-xs">
              {bySpeed ? `${Math.round(usual * 1.2)} ${T.live.ms}` : "80%"}
              <span class="flex gap-1">{#each SCALE as c (c)}<span class="size-2 rounded-full" style:background={c}></span>{/each}</span>
              {bySpeed ? `${Math.round(usual * 0.92)} ${T.live.ms}` : "98%"}
            </span>
          </div>
          <!-- drawn smaller than over the text: here it shares the row with the line -->
          <div class="self-center pt-1 max-md:hidden" style:zoom="0.8"><Keyboard layout={app.layout} {heat} {labels} {mark} {slips} /></div>
          <!-- a phone's column is narrower than the board: drawn smaller, its values left out as too small to read -->
          <div class="hidden h-[95px] w-[326px] self-center max-md:block">
            <div class="origin-top-left scale-[.62]"><Keyboard layout={app.layout} {heat} {mark} {slips} showPct={false} /></div>
          </div>
          {#if mostSlips}
            <span class="flex items-center gap-2.5 self-center font-mono text-[13px] font-medium text-sub">
              <span class="grid h-6 min-w-6 place-items-center rounded-full bg-bad px-1.5 text-[13px] font-bold text-on-accent">{mostSlips}</span>
              {T.stats.slips(mark, mostSlips)}
            </span>
          {/if}
        </div>
      {:else}<span></span>{/if}
    </div>
    <Data />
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
