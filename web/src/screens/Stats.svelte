<script lang="ts">
  // The stats of the open mode, above the board. The board shows every key's number, and in Learn how often other keys
  // were hit instead of the letter in progress; the space bar counts letters or words of the level. Above: the mode's
  // main measure, large, two others, and the measure round by round with its target. Esc, ~ or Tab closes them. Export
  // and import are in the footer (ui/Footer.svelte), or here before the first round.
  import { layer, Rank } from "../core/route.svelte";
  import type { Round } from "../core/api-types";
  import { app, type Mode } from "../core/state.svelte";
  import { roundsToday } from "../core/today";
  import { fingerColor } from "../core/keys";
  import { T } from "../core/texts.svelte";
  import { learnTarget, openNote } from "../modes/learn";
  import Card from "../modes/Card.svelte";
  import { toNext } from "../modes/practice";
  import { board, Layer } from "../typing/board.svelte";
  import { type Caps, learnCaps, practiceCaps } from "../typing/caps";
  import Band from "../ui/Band.svelte";
  import Figure from "../ui/Figure.svelte";
  import { edge, nearest } from "../ui/nearest";
  import Data from "./Data.svelte";
  import { trendChart } from "./trend";

  let { mode }: { mode: Mode } = $props();

  const W = 600; // the line's field, in its own units: the page scales it to the room
  const H = 170;
  const LATELY = 10; // the number shown is the mean of this many last rounds, its change is against as many before
  const SMOOTH = 5; // the line's mean is taken over this many rounds: one round's luck is not the way it goes

  const history = $derived(mode === "learn" ? app.learn?.history : app.practice?.history);
  const empty = $derived(!history || history.count === 0);
  const rounds = $derived([...(history?.rounds ?? [])].reverse()); // oldest first
  const day = (r: Round) => new Date(r.finishedAt).toLocaleDateString(app.lang, { day: "numeric", month: "short" });

  const learn = $derived(app.learn);
  const practice = $derived(mode === "practice" ? app.practice : null);

  // the board: every key with its number, and in Learn the keys hit instead of the letter in work
  const target = $derived(mode === "learn" ? learnTarget() : null);
  const mark = $derived(target?.letter.char ?? "");
  const slips = $derived((mode === "learn" ? (learn?.confusions ?? []) : []).filter((c) => c.want === mark));
  const caps = $derived.by((): Caps => {
    if (mode !== "learn") return practiceCaps(null, true);
    const out = learnCaps(null, true);
    // a letter picked here is practised at once: the stats give way to its round
    for (const k of Object.values(out)) {
      const pick = k.pick;
      if (pick)
        k.pick = () => {
          pick();
          app.statsOpen = false;
        };
    }
    for (const c of slips) {
      const key = out[c.typed] ?? { fill: 0, closed: true };
      const said = `${c.n} ${T.stats.slips(mark, c.n)}.`;
      out[c.typed] = {
        ...key,
        slips: c.n,
        tip: [said, key.tip].filter(Boolean).join(" "),
        name: `${key.name ?? `${c.typed.toUpperCase()}.`} ${said}`,
      };
    }
    return out;
  });
  const times = $derived(
    mode === "learn" && learn
      ? [learn.finished ? T.stats.finished(learn.finished) : "", learn.restarts ? T.stats.restarts(learn.restarts) : ""].filter(Boolean).join(" · ")
      : "",
  );
  const space = $derived.by(() => {
    if (mode === "learn") {
      if (!learn) return undefined;
      const [n, all] = [learn.unlocked, learn.letters.length];
      const more = [n === all ? openNote() : "", times].filter(Boolean).join(". ");
      return { fill: n / all, label: T.letter.openOf(n, all), tip: more || undefined };
    }
    const [own, of] = [app.practice?.owned[app.level - 1] ?? 0, app.practice?.wordLevels[app.level - 1] ?? 0];
    return of ? { fill: own / of, label: `${own} / ${of} ${T.stats.owned}`, tip: toNext()?.said ?? T.stats.topLevel } : undefined;
  });
  board(Layer.page, () => ({ caps, space }));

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
      tone: d > 0 ? "text-ink" : d < 0 ? "text-bad" : "",
    };
  }
  const accuracy = $derived(measure(T.result.accuracy, "%", (r) => r.accuracy));
  const speed = $derived(measure(T.result.speed, T.live.wpm, (r) => r.wpm));
  // the mode's own measure is the first number, in the accent, and the line; the other stands beside it
  const first = $derived(mode === "learn" ? accuracy : speed);
  const other = $derived(mode === "learn" ? speed : accuracy);
  const trend = $derived(
    trendChart(
      rounds.map((r, n) => ({ value: first.values[n] ?? 0, day: day(r) })),
      W,
      H,
      mode === "learn" ? { step: 5, most: 100, mark: learn?.mastery, smooth: SMOOTH } : { step: 10, mark: practice?.goal, smooth: SMOOTH },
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

  const all = $derived([app.learn, app.practice].reduce((n, s) => n + (s?.history.count ?? 0), 0));
  // the round of the line the pointer is over: its number and its day stand by its point
  let pointed = $state<number | null>(null);
  const shown = $derived(pointed === null ? null : trend?.points[pointed]);

  layer(
    Rank.stats,
    (e) => {
      if (e.key === "Escape" || e.code === "Backquote" || e.key === "Tab") {
        e.preventDefault();
        if (!e.repeat) app.statsOpen = false;
      }
    },
    () => app.statsOpen,
  );
</script>

<section class="h-full" aria-label="{T.nav[mode]} {T.nav.stats}">
  {#if empty}
    <Card title={T.nav.stats}>
      <p class="text-[17px] font-medium text-sub">{T.stats.none}{#if times}<br />{times}{/if}</p>
      <Data start />
    </Card>
  {:else}
    <Band>
      {#snippet name()}{first.label}, <span class={first.tone}>{first.note}</span>{/snippet}
      {#snippet main()}<Figure value={first.now} unit={first.unit} label={first.label} main />{/snippet}
      {#snippet others()}
        <Figure value={other.now} unit={other.unit} label={other.label} />
        <Figure value={all} label={T.footer.rounds(all)}>{#snippet note()}, {roundsToday()} {T.stats.today}{/snippet}</Figure>
      {/snippet}
      {#snippet said()}
        {#if trend}
          <span class="lowercase">{first.label}<span class="max-md:hidden">, {T.stats.byRound}</span></span>
          <span class="flex items-center gap-5">
            {#if trend.mark !== null}<span class="flex items-center gap-2 lowercase"><span class="w-5 border-t-2 border-dashed border-faint"></span>{mode === "learn" ? T.stats.mark : T.goal.label} <b class="font-mono font-semibold text-ink">{mode === "learn" ? learn?.mastery : practice?.goal}</b></span>{/if}
            <span class="flex items-center gap-2"><span class="size-2.5 rounded-full border-2 border-accent-text"></span>{T.stats.record}{#if best}{" "}<b class="font-mono font-semibold text-ink">{Math.round(best.value)}</b>{/if}</span>
          </span>
        {/if}
      {/snippet}
      {#snippet chart()}
        {#if trend}
          <div class="relative {opens.length ? 'mt-8' : 'mt-2'} min-h-0 flex-1 max-md:h-[120px] max-md:flex-none" use:nearest={{ xs: trend.points.map((p) => p.x), width: W, pick: (i) => (pointed = i) }} data-trend>
            <svg viewBox="0 0 {W} {H}" preserveAspectRatio="none" class="absolute inset-0 size-full overflow-visible" aria-hidden="true">
              <g class="rise">
                <path d={trend.line} fill="none" stroke="var(--accent-text)" stroke-opacity="0.35" stroke-width="1.25" stroke-linejoin="round" vector-effect="non-scaling-stroke" />
                <path d={trend.mean} fill="none" stroke="var(--accent-text)" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke" />
              </g>
              {#if trend.mark !== null}<line x1="0" x2={W} y1={trend.mark} y2={trend.mark} stroke="var(--faint)" stroke-dasharray="4 5" vector-effect="non-scaling-stroke" />{/if}
              {#if shown}<line x1={shown.x} x2={shown.x} y1="0" y2={H} stroke="var(--faint)" vector-effect="non-scaling-stroke" />{/if}
            </svg>
            <!-- the scale: its top and its foot -->
            {#each [trend.ticks[0], trend.ticks.at(-1)] as t (t?.y)}{#if t}<span class="absolute right-full -translate-y-1/2 pr-3 font-mono text-[13px] text-faint max-md:hidden" style:top="{(t.y / H) * 100}%">{t.value}</span>{/if}{/each}
            <!-- Learn: the round a letter opened in, the letter over it, in its finger's colour -->
            {#each opens as o (o.char)}
              {@const p = trend.points[o.round]}
              {#if p}<span
                  class="finger-text pointer-events-none absolute -top-6 -translate-x-1/2 font-mono text-[15px] leading-none font-semibold uppercase max-md:hidden"
                  style:--finger={fingerColor(o.char)}
                  style:left="{(p.x / W) * 100}%">{o.char}</span
                >{/if}
            {/each}
            <!-- the marked rounds are dots of the page, not of the drawing: they stay round where the line is stretched -->
            {#each [{ p: last, fill: "var(--accent-text)" }, { p: best, fill: "var(--paper)" }, { p: shown, fill: "var(--ink)" }] as dot, n (n)}
              {#if dot.p}<span
                  class="pointer-events-none absolute size-3 -translate-1/2 rounded-full shadow-[0_0_0_3px_var(--paper)] {dot.p === best && dot.p !== shown ? 'border-[2.5px] border-accent-text' : ''}"
                  style:left="{(dot.p.x / W) * 100}%"
                  style:top="{(dot.p.y / H) * 100}%"
                  style:background={dot.fill}
                ></span>{/if}
            {/each}
            {#if shown}
              <span
                class="pointer-events-none absolute z-10 -translate-y-full rounded-lg {edge(shown.x / W)} bg-(--key) px-2.5 py-1 font-mono text-[13px] font-semibold whitespace-nowrap"
                style:left="{(shown.x / W) * 100}%"
                style:top="calc({(shown.y / H) * 100}% - 12px)"
                >{Math.round(shown.value)}<span class="{first.unit === '%' ? '' : 'ml-1'} text-sub">{first.unit}</span><span class="ml-2 font-normal text-sub">{shown.day}</span></span
              >
            {/if}
          </div>
          <div class="mt-3 flex h-4 flex-none justify-between font-mono text-[13px] leading-none text-faint" aria-hidden="true">
            <span>{trend.points[0]?.day}</span><span>{last?.day}</span>
          </div>
        {/if}
      {/snippet}
    </Band>
  {/if}
</section>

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
