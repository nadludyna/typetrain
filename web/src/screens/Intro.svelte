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
  import Picture, { type Scene } from "./intro/Picture.svelte";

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
    <ol class={["parts", { steps: stage !== "practice" }]}>
      {#each parts[stage] as [scene, name] (scene)}
        <li>
          <div class="picture"><Picture of={scene} /></div>
          <h3>{name}</h3>
        </li>
      {/each}
    </ol>
    <div class="on"><Go go={once(start)} /></div>
  </div>
</section>

<style>
  .tray {
    --pad: 36px;
    margin-top: 12px;
    padding-inline: var(--pad);
  }
  /* the gap is a share of the width: what flies from one picture to the next (intro/Picture.svelte) has the same way at every size */
  .parts {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    column-gap: 6.1%;
    padding-block: 37px 22px;
  }
  li {
    position: relative;
    min-width: 0;
    container-type: inline-size;
  }
  /* one comes after the other: an arrow in the middle of the gap, level with the middle of the pictures */
  .steps li:not(:first-child)::before {
    content: "";
    position: absolute;
    top: 29.6cqi;
    left: -10.4cqi;
    width: 11px;
    height: 11px;
    border: solid var(--faint);
    border-width: 2px 2px 0 0;
    transform: translate(-65%, -50%) rotate(45deg);
  }
  .picture {
    aspect-ratio: 230 / 136;
    margin-bottom: 23px;
  }
  h3 {
    color: var(--ink);
    font-size: clamp(14px, 9.1cqw, 21px);
    font-weight: 500;
    line-height: 1.24;
    text-align: center;
    text-wrap: balance;
  }
  .on {
    display: grid;
    height: 68px;
    place-items: center;
    border-top: 1px solid color-mix(in srgb, var(--groove) 65%, transparent);
  }
  @media (max-width: 64em) {
    .tray {
      --pad: 20px;
    }
  }
  /* a window too small for the page (public/theme.js) */
  @media (max-height: 40.99em) and (orientation: landscape) {
    .tray {
      margin-top: 4px;
    }
    .parts {
      padding-block: 22px 20px;
    }
    .picture {
      margin-bottom: 12px;
    }
    .on {
      height: 59px;
    }
  }
  /* a narrow one: under each other, the picture beside its name */
  @media (max-width: 47.94em) and (orientation: portrait) {
    .tray {
      --pad: 16px;
    }
    .parts {
      grid-template-columns: minmax(0, 1fr);
      padding-block: 16px;
      row-gap: 16px;
    }
    li {
      display: grid;
      grid-template-columns: min(230px, 45%) minmax(0, 1fr);
      align-items: center;
      column-gap: min(28px, 5%);
    }
    .steps li::before {
      display: none;
    }
    .picture {
      margin: 0;
    }
    h3 {
      font-size: clamp(15px, 5cqi, 21px);
      text-align: start;
    }
    .on {
      height: 52px;
    }
  }
  /* a low one too: smaller pictures */
  @media (max-height: 34em) and (max-width: 47.94em) and (orientation: portrait) {
    .tray {
      margin-top: 4px;
    }
    .parts {
      padding-block: 10px;
      row-gap: 8px;
    }
    li {
      grid-template-columns: min(92px, 40%) minmax(0, 1fr);
    }
    .on {
      height: 38px;
    }
  }
</style>
