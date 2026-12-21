<script lang="ts">
  // How the site teaches, in the screen's place as the stats stand: the three stages in their order, a sentence or two
  // each; then what the board's keys mean, each beside the keys themselves. Esc
  // goes back to where you were.
  import { fingerColor, fingerName } from "../core/keys";
  import { layer, Rank } from "../core/route.svelte";
  import { app } from "../core/state.svelte";
  import { T } from "../core/texts.svelte";
  import Cap, { type CapState } from "../ui/Cap.svelte";

  const mark = $derived(app.learn?.mastery ?? 95);
  const stages = $derived([
    { name: T.nav.welcome, text: T.guide.basics },
    { name: T.nav.learn, text: T.guide.learn(mark) },
    { name: T.nav.reinforce, text: T.guide.reinforce },
  ]);
  const keyOf = (ch: string) => app.layout?.rows.flat().find((k) => k.char === ch);
  const color = (ch: string) => app.layout?.fingers[keyOf(ch)?.finger ?? ""]?.color;
  const TEXT = "text-[15px] leading-[1.55] font-medium text-pretty text-sub";

  layer(Rank.stats, (e) => {
    if (e.key === "Escape") {
      e.preventDefault();
      app.guideOpen = false;
    }
  });
</script>

<!-- a key as the board draws it -->
{#snippet cap(ch: string, state?: CapState)}<span class="h-[70px] w-[76px] flex-none"><Cap label={ch} {state} color={color(ch)} /></span>{/snippet}

<section class="appear flex w-full max-w-[894px] flex-col gap-8 self-center" aria-label={T.guide.title}>
  <div class="flex flex-col gap-2">
    <h2 class="text-[44px] leading-[1.05] font-semibold tracking-[-0.02em] text-balance short:text-[34px] max-md:text-[30px]">{T.guide.title}</h2>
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
    <h3 class="text-xl font-semibold">{T.guide.screen}</h3>
    <ul class="grid grid-cols-3 gap-8 max-md:grid-cols-1 max-md:gap-6">
      <li class="flex flex-col gap-4">
        <span class="flex gap-2" aria-hidden="true">{@render cap("d", { fill: 1 })}{@render cap("f", { fill: 0.6 })}{@render cap("g")}</span>
        <p class={TEXT}>{T.guide.rail}</p>
      </li>
      <li class="flex flex-col gap-4">
        <span class="flex gap-3" aria-hidden="true">{@render cap("j", { fill: 0.76, num: "89%", show: true, work: true })}{@render cap("k", { fill: 0, ahead: true })}</span>
        <p class={TEXT}>{T.guide.ring(mark)}</p>
      </li>
      <li class="flex flex-col gap-4">
        <span class="flex h-[70px] gap-2" aria-hidden="true"
          >{#each "asdf" as ch (ch)}{@const f = keyOf(ch)?.finger ?? ""}<span class="flex w-[60px] flex-col gap-1.5"
              ><span class="h-[50px]"><Cap label={ch} state={{ fill: 1 }} color={color(ch)} /></span><span
                class="finger-text text-center text-[13px] leading-none font-semibold whitespace-nowrap"
                style:--finger={fingerColor(ch)}>{fingerName(f)}</span
              ></span
            >{/each}</span
        >
        <p class={TEXT}>{T.guide.colors}</p>
      </li>
    </ul>
  </div>
</section>
