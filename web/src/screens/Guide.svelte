<script lang="ts">
  // How the site teaches, in the screen's place as the stats stand: the three stages in their order, a sentence or two
  // each; then what the marks on the screen mean, each beside a small drawing of the mark as the screen draws it. Esc
  // goes back to where you were.
  import { fingerColor } from "../core/keys";
  import { layer, Rank } from "../core/route.svelte";
  import { app } from "../core/state.svelte";
  import { T } from "../core/texts.svelte";

  const mark = $derived(app.learn?.mastery ?? 95);
  const stages = $derived([
    { name: T.nav.welcome, text: T.guide.basics },
    { name: T.nav.learn, text: T.guide.learn(mark) },
    { name: T.nav.reinforce, text: T.guide.reinforce },
  ]);
  // a left hand's fingers, pinky to index, in their colours, as the keyboard's map of the fingers draws them
  const FINGERS = ["lp", "lr", "lm", "li"];
  const TOPS = [10, 2, 0, 4];
  const color = (f: string) => app.layout?.fingers[f]?.color ?? "var(--ghost)";
  // the rail's first letters: two behind you, yours, the next, one ahead
  const RAIL = ["s", "a", "l", "d", "f"];
  const TEXT = "text-[15px] leading-[1.55] font-medium text-pretty text-sub";

  layer(Rank.stats, (e) => {
    if (e.key === "Escape") {
      e.preventDefault();
      app.guideOpen = false;
    }
  });
</script>

<section class="appear flex w-full max-w-[960px] flex-col gap-8 self-center" aria-label={T.guide.title}>
  <div class="flex flex-col gap-2">
    <h2 class="text-[28px] font-semibold tracking-[-0.01em] text-balance">{T.guide.title}</h2>
    <p class="text-[17px] font-medium text-balance text-sub">{T.guide.lead}</p>
  </div>

  <ol class="grid grid-cols-3 gap-8 max-md:grid-cols-1 max-md:gap-6">
    {#each stages as s, i (i)}
      <li class="flex flex-col gap-2">
        <span class="flex items-baseline gap-3">
          <span class="font-mono text-sm font-semibold text-accent-text">{i + 1}</span>
          <b class="text-xl font-semibold">{s.name}</b>
        </span>
        <p class={TEXT}>{s.text}</p>
      </li>
    {/each}
  </ol>

  <div class="flex flex-col gap-5">
    <h3 class="font-mono text-sm font-medium text-faint lowercase">{T.guide.screen}</h3>
    <ul class="grid grid-cols-3 gap-8 max-md:grid-cols-1 max-md:gap-6">
      <li class="flex flex-col gap-3">
        <!-- the rail: letters behind you in their fingers' colours, yours, the next ringed, the run part of the way to it -->
        <svg viewBox="0 0 132 40" class="h-12 w-[158px]" aria-hidden="true">
          {#each RAIL as ch, i (ch)}
            <text x={7 + i * 29.5} y="12" text-anchor="middle" class="ch" fill={i < 3 ? fingerColor(ch) : "var(--faint)"}>{ch}</text>
          {/each}
          <line x1="7" y1="29" x2="125" y2="29" stroke="var(--ghost)" stroke-width="2" stroke-linecap="round" />
          <line x1="7" y1="29" x2="80" y2="29" stroke="var(--rail-mark)" stroke-width="2" stroke-linecap="round" />
          <circle cx="7" cy="29" r="4.5" fill={fingerColor("s")} />
          <circle cx="36.5" cy="29" r="4.5" fill={fingerColor("a")} />
          <circle cx="66" cy="29" r="8" fill="var(--paper)" stroke="var(--rail-mark)" stroke-width="1" />
          <circle cx="66" cy="29" r="5.5" fill={fingerColor("l")} />
          <circle cx="95.5" cy="29" r="4" fill="var(--paper)" stroke="var(--rail-mark)" stroke-width="2" />
          <circle cx="125" cy="29" r="4" fill="var(--paper)" stroke="var(--ghost)" stroke-width="2" />
        </svg>
        <p class={TEXT}>{T.guide.rail}</p>
      </li>
      <li class="flex flex-col gap-3">
        <!-- a letter in work, as the rail draws it: its number over it, its ring under it, part filled -->
        <svg viewBox="0 0 40 40" class="h-12 w-12" aria-hidden="true">
          <text x="20" y="7" text-anchor="middle" class="pct">62%</text>
          <text x="20" y="20" text-anchor="middle" class="ch" fill="var(--ink)">s</text>
          <circle cx="20" cy="31" r="6.5" fill="none" stroke="var(--faint)" stroke-opacity="0.35" stroke-width="2.5" />
          <circle cx="20" cy="31" r="6.5" fill="none" stroke="var(--rail-mark)" stroke-width="2.5" pathLength="100" stroke-dasharray="62 100" transform="rotate(-90 20 31)" />
        </svg>
        <p class={TEXT}>{T.guide.ring(mark)}</p>
      </li>
      <li class="flex flex-col gap-3">
        <!-- a hand's fingers in their colours -->
        <svg viewBox="0 0 54 40" class="h-12 w-[65px]" aria-hidden="true">
          {#each FINGERS as f, i (f)}
            <rect x={i * 14} y={12 + (TOPS[i] ?? 0)} width="10" height={28 - (TOPS[i] ?? 0)} rx="5" fill={color(f)} />
          {/each}
        </svg>
        <p class={TEXT}>{T.guide.colors}</p>
      </li>
    </ul>
  </div>
</section>

<style>
  section {
    --rail-mark: var(--color-accent);
  }
  :global([data-theme="light"]) section {
    --rail-mark: var(--accent-edge);
  }
  .pct {
    font: 600 8px var(--font-mono);
    fill: var(--rail-mark);
  }
  .ch {
    font: 600 12px var(--font-mono);
  }
</style>
