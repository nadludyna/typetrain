<script lang="ts">
  // What comes now, before a stage of the path begins: three pictures that play in turn, once, each with its name. Before
  // Basics they are the whole path. Enter starts at any moment.
  import { untrack } from "svelte";
  import { VIEW_MS } from "../core/calm.svelte";
  import { keys } from "../core/route.svelte";
  import { app, type Stage } from "../core/state.svelte";
  import { T } from "../core/texts";
  import { board, Layer } from "../typing/boardState.svelte";
  import Go from "../ui/Go.svelte";
  import { once } from "../ui/once";
  import Picture, { BEGINS, type Scene } from "./intro/Picture.svelte";

  let { stage }: { stage: Stage } = $props();

  const parts = $derived<Record<Stage, [Scene, string][]>>({
    basics: [
      ["fingers", T.nav.basics],
      ["letters", T.nav.learn],
      ["words", T.nav.practice],
    ],
    learn: [
      ["label", T.intro.learn.label],
      ["memory", T.intro.learn.memory],
      ["check", T.intro.learn.check],
    ],
    practice: [
      ["levels", T.intro.practice.levels(app.practice?.wordLevels.length ?? 0)],
      ["mistake", T.intro.practice.mistake],
      ["picked", T.intro.practice.picked],
    ],
  });

  const start = () => app.start();
  // the last round may still be typed on: Enter means something here only after a moment
  const from = untrack(() => performance.now()) + VIEW_MS;
  keys((e) => {
    if (e.key !== "Enter" || e.altKey || e.ctrlKey || e.metaKey || e.repeat) return;
    e.preventDefault();
    if (e.timeStamp >= from) start();
  });

  board(Layer.screen, () => ({ shown: false }));
</script>

<section class="intro flex min-h-full flex-col justify-center">
  <h2 class="headline">{T.intro[stage].title}</h2>
  <div class="tray">
    <ol class="parts">
      {#each parts[stage] as [scene, name], i (scene)}
        <li style:--turn="{BEGINS[scene] - 400}ms">
          {#if i}<i class={["between", { arrow: stage !== "practice" }]}></i>{/if}
          <h3>{name}</h3>
          <div class="picture"><Picture of={scene} /></div>
        </li>
      {/each}
    </ol>
    <div class="on"><Go go={once(start)} /></div>
  </div>
</section>

<style>
  .tray {
    margin-top: 12px;
    padding: 26px 20px 20px;
  }
  .parts {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
  /* a name and its picture. The pictures stand level, also where a name takes two lines */
  li {
    position: relative;
    display: flex;
    min-width: 0;
    flex-direction: column;
    justify-content: flex-end;
    gap: 16px;
    padding: 6px 4.5% 4px;
    container-type: inline-size;
  }
  /* a light runs down the line between two of them as the turn goes to the next one, and lights up the arrow */
  .between {
    left: -1px;
  }
  .between::before {
    background:
      linear-gradient(transparent, var(--ink), transparent) 0 200% / 100% 50% no-repeat,
      color-mix(in srgb, var(--ink) 30%, transparent);
    animation: pass 650ms ease-in-out var(--turn);
  }
  .between::after {
    animation: light 300ms var(--ease) calc(var(--turn) + 250ms) backwards;
  }
  @keyframes pass {
    from {
      background-position:
        0 -100%,
        0 0;
    }
  }
  @keyframes light {
    from {
      opacity: 0.4;
    }
  }
  h3 {
    color: var(--ink);
    font-size: clamp(var(--note), 8.6cqi, var(--say));
    font-weight: 500;
    line-height: 1.24;
    text-align: center;
    text-wrap: balance;
  }
  .picture {
    aspect-ratio: 230 / 136;
  }
  .on {
    display: grid;
    margin-top: 22px;
    place-items: center;
  }
  /* a window too small for the page (public/theme.js) */
  @media (max-height: 40.99em) and (orientation: landscape) {
    .tray {
      margin-top: 4px;
      padding: 18px 14px 12px;
    }
    li {
      gap: 10px;
      padding-block: 2px;
    }
    .on {
      margin-top: 14px;
    }
  }
  /* a narrow one: under each other, the picture beside its name */
  @media (max-width: 47.94em) and (orientation: portrait) {
    .tray {
      padding: 6px 16px 12px;
    }
    .parts {
      grid-template-columns: minmax(0, 1fr);
    }
    li {
      display: grid;
      grid-template-columns: minmax(0, 1fr) min(230px, 45%);
      align-items: center;
      gap: min(28px, 5%);
      padding: 12px 0;
    }
    .between {
      inset: 0 0 auto;
      width: auto;
      height: 1px;
    }
    .between::before {
      background: color-mix(in srgb, var(--ink) 30%, transparent);
      mask: linear-gradient(to right, transparent, #000 12%, #000 88%, transparent);
      animation: none;
    }
    .between::after {
      display: none;
    }
    h3 {
      font-size: clamp(var(--note), 5cqi, var(--say));
      text-align: start;
    }
    .on {
      margin-top: 4px;
    }
  }
  /* a low one too: smaller pictures */
  @media (max-height: 34em) and (max-width: 47.94em) and (orientation: portrait) {
    .tray {
      margin-top: 4px;
      padding-block: 4px 6px;
    }
    li {
      grid-template-columns: minmax(0, 1fr) min(90px, 40%);
      padding-block: 7px;
    }
    .on {
      margin-top: 2px;
    }
  }
</style>
