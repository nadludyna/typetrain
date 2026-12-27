<script lang="ts">
  // The stats of the open mode, above the board. Left, the last round: its numbers, the mode's main one first, and how
  // fast each of its words was, with a red cross on a word with a mistake. Right, all rounds: the main number round by
  // round, its average, the value to reach and the record. An accent dot stands for the last round on both sides.
  // The board shows every key's number and, for the letter in progress in Learn or the slow pairs in Practice, which keys
  // go with it; right after a round also what the round changed. Pointing at a key shows what is known about its letter.
  // The space bar counts letters or words. Esc, the key in the board's corner, or ~ closes them, and Tab goes to the
  // controls. Export, import and starting over are in the header (ui/Data.svelte).
  import type { Round } from "../core/api-types";
  import { fingerColor } from "../core/keys";
  import { layer, Rank } from "../core/route.svelte";
  import { app, type Mode } from "../core/state.svelte";
  import { T } from "../core/texts.svelte";
  import { todayIn } from "../core/today";
  import { pairsLabel, pairText } from "../modes/about";
  import KeyLine from "../modes/KeyLine.svelte";
  import { landed } from "../modes/landed.svelte";
  import { changeText, MEASURE } from "../modes/look";
  import { MODES } from "../modes/modes";
  import { LATELY, type MeasureKind, signed, VALUE } from "../modes/result";
  import { board, Layer, pointed } from "../typing/boardState.svelte";
  import { explain } from "../typing/caps";
  import Band from "../ui/Band.svelte";
  import Figure from "../ui/Figure.svelte";
  import { unspoken } from "../ui/messages.svelte";
  import Plot from "../ui/Plot.svelte";
  import { tip as hint } from "../ui/tip";
  import { spaced, trendChart, typedShare, wordLine } from "./trend";

  let { mode }: { mode: Mode } = $props();
  const view = $derived(MODES[mode]);
  const main = $derived(view.numbers[0]);
  const unit = $derived(MEASURE[main].unit());
  const percent = $derived(unit === "%" ? "%" : ""); // after each of the mode's main numbers; a speed's unit is not repeated

  const history = $derived(app[mode]?.history);
  const last = $derived(history?.last);
  const rounds = $derived([...(history?.rounds ?? [])].reverse()); // the whole ones, oldest first
  const none = $derived(!!history && !rounds.length); // until they are loaded nothing is said, not even that there are none
  const thisYear = new Date().getFullYear();
  const day = (r: Round | undefined) => {
    const at = new Date(r?.finishedAt ?? 0);
    const year = at.getFullYear() === thisYear ? undefined : "numeric";
    return r ? at.toLocaleDateString(app.lang, { day: "numeric", month: "short", year }) : "";
  };

  // --- the board ---
  const letter = $derived(view.about(pointed(), landed()));
  const work = $derived(view.work?.());
  const pairs = $derived(view.pairs?.(landed()) ?? []);
  const caps = $derived(view.caps(landed(), true));
  const space = $derived(view.count());
  const marked = $derived(explain(caps, letter, { slips: work?.slips ?? [], pairs }));
  const close = () => (app.over = "");
  const free = unspoken();
  board(Layer.page, () => ({ ...marked, label: free() ? line : undefined, explained: true, space, event: landed() ?? undefined, corner: { key: "esc", name: T.stats.back, press: close } }));

  // --- the last round ---
  const figure = (kind: MeasureKind) => {
    const value = last ? VALUE[kind](last) : null;
    const { whole, unit, label } = MEASURE[kind];
    // speed and accuracy say what they are
    const tip = kind === "steadiness" ? T.result.tip[kind] : undefined;
    return { value: value === null ? null : whole(value), unit: unit(), label: label(), tip };
  };
  let strip = $state({ width: 252, height: 28 }); // the size of its line
  const words = $derived(last ? wordLine(last.words, strip.width, strip.height, typedShare(last)) : null);
  let aim = $state<number | null>(null);
  const word = $derived(aim === null ? undefined : words?.points[aim]?.word); // the one pointed at on its line

  // --- all rounds ---
  const OPENED = 18; // px a letter over the line needs to itself, across and down
  let size = $state({ width: 590, height: 143 }); // until the chart is on the page and measured
  const values = $derived(rounds.map((r) => VALUE[main](r) ?? 0));
  const whole = $derived(MEASURE[main].whole);
  const goal = $derived(view.goal() || undefined);
  const head = $derived(view.opens ? OPENED : 0);
  const trend = $derived(trendChart(values, size.width, size.height, { ...view.scale, mark: goal, head }));
  const change = $derived(trend.average?.change ?? 0);
  const newGoal = $derived(landed()?.changes.find((c) => c.kind === "goal" && c.from));
  const measuring = $derived(view.measured?.());
  // the record may be older than the rounds on the chart: then no round there has its ring
  const record = $derived(whole(history?.best ?? 0));
  const ringed = $derived(whole(values[trend.best] ?? 0) === record ? trend.points[trend.best] : undefined);
  // a round that the mistake limit ended is not on the chart
  const newest = $derived(last && !last.struck ? trend.points.at(-1) : undefined);
  const side = (r: Round | undefined) => {
    const kind = view.numbers[1];
    const value = r && VALUE[kind](r);
    return value ? [MEASURE[kind].whole(value), kind === "speed" ? ` ${T.live.wpm}` : "%"] : undefined;
  };
  const typed = $derived([history?.count ? T.stats.all(history.count) : "", todayIn(mode) ? T.stats.today(todayIn(mode)) : ""].filter(Boolean).join(", "));

  // The letters and the rounds they opened in. A round keeps the number of letters open after it, and the letters open in
  // their order. In a backup joined by hand a letter can open twice: only the first time counts.
  const opened = $derived.by(() => {
    const learn = app.learn;
    if (!view.opens || !learn) return [];
    const out: { char: string; round: number }[] = [];
    rounds.forEach((r, round) => {
      const before = rounds[round - 1]?.unlocked;
      if (r.unlocked === undefined || before === undefined || r.unlocked <= before) return;
      for (const { char } of learn.letters.slice(before, r.unlocked))
        if (!out.some((o) => o.char === char)) out.push({ char, round });
    });
    return out;
  });
  // those over the line, where they have room
  const above = $derived(spaced(opened.map((o) => ({ ...o, x: trend.points[o.round]?.x ?? 0 })), OPENED, (o) => o.char === letter?.char));
  const openedIn = (round: number) => {
    const chars = opened.filter((o) => o.round === round).map((o) => o.char.toUpperCase());
    return chars.length ? `${T.letter.newTitle} ${chars.join(" ")}` : "";
  };

  layer(
    Rank.stats,
    (e) => {
      if (e.key === "Escape" || e.code === "Backquote") {
        e.preventDefault();
        if (!e.repeat) close();
      }
    },
    () => app.over === "stats",
  );
</script>

{#snippet line()}<KeyLine {mode} />{/snippet}

<section class="relative h-full" aria-label="{T.nav[mode]} {T.nav.stats}">
  {#if none}<h2 class="headline absolute top-(--head-room) left-0 transition-opacity {letter ? 'opacity-0' : ''}">{T.stats.none}</h2>{/if}
  <!-- the last round word by word, in words a minute: beside the speed, also where the large number is the accuracy -->
  {#snippet byWord()}
    {#if words}
      <div class="{main === 'speed' ? 'mt-auto' : 'mt-3'} short:hidden">
        <Plot name={T.result.byWord} points={words.points} line={words.line} behind={words.left} small bind:size={strip} bind:picked={aim} said={(n) => {
          const w = words.points[n]?.word;
          return w ? `${w.word}: ${w.wpm} ${T.live.wpm}, ${w.accuracy} %` : "";
        }}>
          {#snippet marks(picked)}
            {@const missed = words.points.filter((p, n) => n !== picked && p.word.accuracy < 100)}
            <!-- the line ends before a cross. All these gaps first, or one would cut into the cross of the word before -->
            {#each missed as p, n (n)}<span class="pointer-events-none absolute size-3 -translate-1/2 rounded-full bg-paper" style:left="{p.x}px" style:top="{p.y}px"></span>{/each}
            {#each missed as p, n (n)}
              <svg class="pointer-events-none absolute size-3.5 -translate-1/2 stroke-bad" style:left="{p.x}px" style:top="{p.y}px" viewBox="-7 -7 14 14" fill="none" stroke-width="2.5" stroke-linecap="round" aria-hidden="true" data-miss><path d="M-2.6-2.6 2.6 2.6M2.6-2.6-2.6 2.6" /></svg>
            {/each}
          {/snippet}
        </Plot>
      </div>
    {/if}
  {/snippet}
  <Band {letter} hint={pointed() === " " ? space?.tip : ""}>
    {#snippet name()}
      {#if word}
        <b class="min-w-0 truncate font-mono font-semibold text-ink">{word.word}</b><span class="ml-3 flex-none font-mono">{word.wpm} {T.live.wpm}</span>{#if word.accuracy < 100}<span class="ml-3 flex-none font-mono text-bad">{word.accuracy}%</span>{/if}
      {:else if last}{#if newest}<span class="mr-2 size-3 rounded-full bg-accent-line forced-color-adjust-none forced-colors:bg-[CanvasText]"></span>{/if}<span>{T.stats.last} · {#if last.struck}<span class="text-bad">{T.stats.struck}</span>{:else}{MEASURE[main].label()}{/if}</span>{/if}
    {/snippet}
    {#snippet numbers()}
      {#if last}<Figure {...figure(main)} main />{/if}
      {#if main === "speed"}{@render byWord()}{/if}
      <div class="others">{#each view.numbers.slice(1).map(figure).filter((f) => f.value !== null) as f (f.label)}<Figure {...f} />{/each}</div>
      {#if main !== "speed"}{@render byWord()}{/if}
    {/snippet}
    {#snippet row()}
      {#if landed() && app[mode]?.tired}<span>{T.tired}</span>{/if}
      {#if trend.average}
        <!-- svelte-ignore a11y_no_noninteractive_tabindex (it takes the focus to show its tip) -->
        <span class="-mx-1.5 rounded-md px-1.5 -outline-offset-2 lowercase" role="img" aria-label="{T.stats.average}: {whole(trend.average.now)}{percent}{change ? `, ${signed(change)}` : ''}" tabindex="0" use:hint={T.stats.lately(LATELY)}
          ><span class="w-4 rounded-full border-t-[3px] border-accent-line"></span>{T.stats.average} <b class="font-mono font-semibold text-ink">{whole(trend.average.now)}{percent}</b>{#if change}<span class="font-mono {change > 0 ? '' : 'text-bad'}">{change > 0 ? "↑" : "↓"}{Math.abs(change)}</span>{/if}</span
        >
      {/if}
      {#if rounds.length}<span>{#if ringed}<span class="size-3 rounded-full border-[2.5px] border-accent-line" data-ring></span>{/if}{T.stats.record} <b class="font-mono font-semibold text-ink">{record}{percent}</b></span>{/if}
      {#if measuring && rounds.length}<span>{T.result.measuring(measuring.n, measuring.of)}</span>
      {:else if goal && rounds.length}
        <span class="lowercase"
          ><svg class="flex-none" width="22" height="2" aria-hidden="true"><line x2="22" y1="1" y2="1" class="stroke-faint forced-colors:stroke-[GrayText]" stroke-dasharray="4 5" shape-rendering="crispEdges" style:stroke-width="var(--dot)" /></svg>{#if newGoal}<b class="font-semibold text-accent-text">{changeText(newGoal)}</b>{:else}{T.goal.label} <b class="font-mono font-semibold text-ink">{goal}{percent}</b>{/if}</span
        >
      {/if}
      {#if above.length}<span class="lowercase max-md:hidden!"><b class="font-mono font-semibold text-ink uppercase">{above[0]?.char}</b>{T.letter.newTitle}</span>{/if}
      {#if work?.slips.length}<span><b class="chip slips">{work.slips.reduce((n, s) => n + s.n, 0)}×</b>{T.letter.instead(work.char)}</span>{/if}
      {#if pairs[0]}<span><b class="chip next" aria-hidden="true">{pairText(pairs[0])}</b>{pairsLabel(pairs)}</span>{/if}
    {/snippet}
    {#snippet chart()}
      <Plot name="{MEASURE[main].label()}, {T.stats.byRound}" points={trend.points} line={trend.line} behind={trend.rounds} ticks={rounds.length ? trend.ticks : []} stops={trend.stops} unit={percent} corner={percent ? "" : unit} mark={rounds.length ? trend.mark : null} {head} bind:size said={(n) => [`${whole(values[n] ?? 0)} ${unit}`, side(rounds[n])?.join(""), day(rounds[n]), openedIn(n)].filter(Boolean).join(", ")}>
        {#snippet tip(n)}{#if openedIn(n)}<span class="font-ui">{openedIn(n)}</span>{/if}<span>{whole(values[n] ?? 0)}<span class="text-sub">{percent || ` ${unit}`}</span></span>{@const more = side(rounds[n])}{#if more}<span>{more[0]}<span class="text-sub">{more[1]}</span></span>{/if}<span class="text-sub">{day(rounds[n])}</span>{/snippet}
        {#snippet marks()}
          {#if ringed}<span class="dot border-[2.5px] border-accent-line bg-paper" style:left="{ringed.x}px" style:top="{ringed.y}px" data-ring></span>{/if}
          {#if newest}<span class="dot bg-accent-line {newest === ringed ? 'both' : ''}" style:left="{newest.x}px" style:top="{newest.y}px" data-newest></span>{/if}
        {/snippet}
        {#snippet over()}
          <!-- a letter over the round it opened in, in its finger's colour; while one is pointed at, the others are grey -->
          {#each above as o (o.char)}
            <span
              class="pointer-events-none absolute top-0 -translate-x-1/2 -translate-y-1 font-mono text-[15px] leading-none font-semibold uppercase max-md:hidden {letter && letter.char !== o.char ? 'text-faint' : 'finger-text'}"
              style:--finger={fingerColor(o.char)}
              style:left="{o.x}px"
              data-opened={o.char}>{o.char}</span
            >
          {/each}
        {/snippet}
        {#snippet foot()}
          {#if day(rounds.at(-1)) !== day(rounds[0])}<span>{day(rounds.at(-1))}</span>{/if}{#if typed}<span><span class="mr-2 inline-block w-4 border-t-[1.5px] border-faint align-middle max-md:hidden"></span>{typed}</span>{/if}<span>{day(rounds[0])}</span>
        {/snippet}
      </Plot>
    {/snippet}
  </Band>
</section>

<style>
  /* the last round is the record too: its dot stands inside the ring, and no line between the two */
  .both {
    outline: 2.5px solid var(--accent-line);
    outline-offset: 2px;
    box-shadow: 0 0 0 2px var(--paper);
  }
  /* the system does not replace the colours of an svg */
  @media (forced-colors: active) {
    [data-miss] {
      stroke: CanvasText;
    }
    .both {
      outline-color: CanvasText;
      box-shadow: 0 0 0 2px Canvas;
    }
  }
</style>
