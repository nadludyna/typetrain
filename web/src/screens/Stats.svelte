<script lang="ts">
  // The stats of the open mode, above the board. The board shows every key's number and, for the letter in progress in
  // Learn or the slow pairs in Practice, which keys go with it; pointing at a key shows what is known about its letter.
  // The space bar counts letters or words. Above: the mode's main measure, two or three others, and the measure round
  // by round with the line to reach. Esc or ~ closes them, and Tab goes to the controls. Export and import are in the footer.
  import type { Round } from "../core/api-types";
  import { fingerColor } from "../core/keys";
  import { layer, Rank } from "../core/route.svelte";
  import { app, type Mode } from "../core/state.svelte";
  import { T } from "../core/texts.svelte";
  import { roundsToday } from "../core/today";
  import { UNMEASURED } from "../modes/chart";
  import { MEASURE } from "../modes/look";
  import { MODES } from "../modes/modes";
  import { mean, signed } from "../modes/result";
  import { board, Layer, pointed } from "../typing/board.svelte";
  import { explain } from "../typing/caps";
  import Band from "../ui/Band.svelte";
  import Figure from "../ui/Figure.svelte";
  import Plot from "../ui/Plot.svelte";
  import { spaced, trendChart } from "./trend";

  let { mode }: { mode: Mode } = $props();
  const view = $derived(MODES[mode]);

  const LATELY = 10; // the number shown is the mean of this many last rounds, its change is against as many before
  const OPENED = 18; // px a letter over the line needs to itself, across and down
  let size = $state({ ...UNMEASURED }); // of the chart

  const rounds = $derived([...(app[mode]?.history.rounds ?? [])].reverse()); // oldest first
  const loaded = $derived(!!app[mode]); // until then nothing is said about the rounds, not even that there are none
  const empty = $derived(rounds.length === 0);
  const none = $derived(loaded && empty); // before the first whole round the main number and its name have nothing to say
  const thisYear = new Date().getFullYear();
  const day = (r: Round | undefined) => {
    const at = new Date(r?.finishedAt ?? 0);
    const year = at.getFullYear() === thisYear ? undefined : "numeric";
    return r ? at.toLocaleDateString(app.lang, { day: "numeric", month: "short", year }) : "";
  };

  const letter = $derived(view.about(pointed()));
  const work = $derived(view.work?.());
  const pairs = $derived(view.pairs?.(null) ?? []);
  const caps = $derived(view.caps(null, true));
  const space = $derived(view.count());
  const marked = $derived(explain(caps, letter, { slips: work?.slips ?? [], pairs }));
  board(Layer.page, () => ({ ...marked, explained: true, space }));

  const VALUE = { accuracy: (r: Round) => r.accuracy, speed: (r: Round) => r.wpm };
  /** measure is one number over the rounds: what it is lately and how that changed. */
  function measure(kind: keyof typeof VALUE) {
    const values = rounds.map(VALUE[kind]);
    const now = values.slice(-LATELY);
    const before = values.slice(-2 * LATELY, -LATELY);
    const d = before.length ? Math.round(mean(now) - mean(before)) : 0;
    return {
      label: MEASURE[kind].label(),
      unit: MEASURE[kind].unit(),
      values,
      now: now.length ? Math.round(mean(now)) : null,
      note: !before.length ? "" : d ? T.stats.lately(signed(d)) : T.stats.steady,
      change: d ? signed(d) : "",
      tone: d > 0 ? "text-ink" : d < 0 ? "text-bad" : "",
    };
  }
  // the mode's own measure is the main number and the line; the other stands under it
  const first = $derived(measure(view.main));
  const other = $derived(measure(view.main === "speed" ? "accuracy" : "speed"));
  const mark = $derived(view.goal() || undefined);
  const trend = $derived(trendChart(first.values, size.width, size.height, { ...view.scale, mark, head: view.opens ? OPENED : 0 }));
  const said = (n: number) => `${Math.round(first.values[n] ?? 0)} ${first.unit}, ${day(rounds[n])}`;
  // the record may be older than the rounds on the chart: then no round there has its ring
  const record = $derived(Math.round(app[mode]?.history.best ?? 0));
  const ringed = $derived(Math.round(first.values[trend.best] ?? 0) === record ? trend.points[trend.best] : undefined);

  // The rounds in which a letter opened, marked over the line. A round keeps the number of letters open after it, and the
  // letters open in their order. In a backup joined by hand a letter can open twice: only the first time counts.
  const opens = $derived.by(() => {
    const learn = app.learn;
    if (!view.opens || !learn) return [];
    const out: { char: string; x: number }[] = [];
    rounds.forEach((r, n) => {
      const before = rounds[n - 1]?.unlocked;
      if (r.unlocked === undefined || before === undefined || r.unlocked <= before) return;
      for (const { char } of learn.letters.slice(before, r.unlocked))
        if (!out.some((o) => o.char === char)) out.push({ char, x: trend.points[n]?.x ?? 0 });
    });
    return spaced(out, OPENED, (o) => o.char === letter?.char);
  });

  const all = $derived([app.learn, app.practice].reduce((n, s) => n + (s?.history.count ?? 0), 0));

  layer(
    Rank.stats,
    (e) => {
      if (e.key === "Escape" || e.code === "Backquote") {
        e.preventDefault();
        if (!e.repeat) app.statsOpen = false;
      }
    },
    () => app.statsOpen,
  );
</script>

<section class="h-full" aria-label="{T.nav[mode]} {T.nav.stats}">
  <Band {letter} hint={pointed() === " " ? space?.tip : ""}>
    {#snippet name()}{none ? "" : first.label}{#if first.note}<span class="whitespace-pre {first.tone}">, {first.note}</span>{/if}{/snippet}
    {#snippet main()}{#if !none}<Figure value={first.now} unit={first.unit} label={first.label} main />{/if}{/snippet}
    {#snippet others()}
      <Figure value={other.now} unit={other.unit} label={other.label} change={other.change} tone={other.tone} />
      <Figure value={loaded ? all : null} label={T.footer.rounds(all)} />
      {#if loaded && all}<Figure value={roundsToday()} label={T.stats.today} />{/if}
    {/snippet}
    {#snippet row()}
      <span class="lowercase">{first.label}, {first.unit}</span>
      {#if mark}<span class="lowercase"><span class="w-5 border-t-2 border-dashed border-faint"></span>{T.goal.label} <b class="font-mono font-semibold text-ink">{mark}</b></span>{/if}
      {#if work?.slips.length}<span><b class="chip slips">{work.slips.reduce((n, s) => n + s.n, 0)}</b>{T.letter.instead(work.char)}</span>{/if}
      {#if pairs.length}<span><b class="chip next">{T.live.ms}</b>{T.letter.slowPairs}</span>{/if}
      {#if !empty}<span>{#if ringed}<span class="size-[11px] rounded-full border-[2.5px] border-accent-text"></span>{/if}{T.stats.record} <b class="font-mono font-semibold text-ink">{record}</b></span>{/if}
    {/snippet}
    {#snippet chart()}
      <Plot name="{first.label}, {T.stats.byRound}" points={trend.points} line={trend.line} behind={trend.rounds} ticks={loaded ? trend.ticks : []} unit={first.unit === "%" ? "%" : ""} mark={trend.mark} bind:size {said}>
        {#snippet tip(n)}<span>{Math.round(first.values[n] ?? 0)}<span class="text-sub">{first.unit === "%" ? "" : " "}{first.unit}</span></span><span class="font-normal text-sub">{day(rounds[n])}</span>{/snippet}
        {#snippet over()}
          <!-- a letter over the round it opened in, in its finger's colour; while one is pointed at, the others are grey -->
          {#each opens as o (o.char)}
            <span
              class="pointer-events-none absolute top-0 -translate-x-1/2 -translate-y-1 font-mono text-[15px] leading-none font-semibold uppercase max-md:hidden {letter && letter.char !== o.char ? 'text-faint' : 'finger-text'}"
              style:--finger={fingerColor(o.char)}
              style:left="{o.x}px"
              data-opened={o.char}>{o.char}</span
            >
          {/each}
          {#if ringed}<span class="dot border-[2.5px] border-accent-text bg-paper" style:left="{ringed.x}px" style:top="{ringed.y}px"></span>{/if}
          {#if none}<p class="absolute bottom-7 left-0 bg-paper text-[17px] whitespace-normal text-ink max-md:text-[15px] short:bottom-4">{T.stats.none}</p>{/if}
        {/snippet}
        {#snippet foot()}
          <span>{day(rounds[0])}</span>{#if day(rounds.at(-1)) !== day(rounds[0])}<span>{day(rounds.at(-1))}</span>{/if}
        {/snippet}
      </Plot>
    {/snippet}
  </Band>
</section>
