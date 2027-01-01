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
    padding: 20px 20px 18px;
  }
  /* the gap and the room in a card are shares of the width: what flies from one picture to the next (intro/Picture.svelte)
     has the same way at every size */
  .parts {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    column-gap: 4%;
  }
  /* a name and its picture on a card. The pictures stand level, also where a name takes two lines */
  li {
    display: flex;
    min-width: 0;
    flex-direction: column;
    justify-content: flex-end;
    gap: 16px;
    padding: 18px 4.8% 14px;
    border-radius: 14px;
    background: color-mix(in srgb, var(--ink) 2.5%, transparent);
    box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--groove) 80%, transparent);
    container-type: inline-size;
  }
  h3 {
    color: var(--ink);
    font-size: clamp(14px, 9.1cqi, 21px);
    font-weight: 500;
    line-height: 1.24;
    text-align: center;
    text-wrap: balance;
  }
  .picture {
    position: relative;
    aspect-ratio: 230 / 136;
  }
  /* one comes after the other: an arrow in the middle of the gap */
  .steps li:not(:first-child) .picture::before {
    content: "";
    position: absolute;
    top: 50%;
    left: -12.5%;
    width: 10px;
    height: 10px;
    border: solid var(--faint);
    border-width: 2px 2px 0 0;
    transform: translate(-65%, -50%) rotate(45deg);
  }
  .on {
    display: grid;
    margin-top: 18px;
    place-items: center;
  }
  /* a window too small for the page (public/theme.js) */
  @media (max-height: 40.99em) and (orientation: landscape) {
    .tray {
      margin-top: 4px;
      padding: 14px 14px 10px;
    }
    li {
      gap: 10px;
      padding-block: 12px 10px;
    }
    .on {
      margin-top: 10px;
    }
  }
  /* a narrow one: under each other, the picture beside its name */
  @media (max-width: 47.94em) and (orientation: portrait) {
    .tray {
      padding: 10px;
    }
    .parts {
      grid-template-columns: minmax(0, 1fr);
      row-gap: 8px;
    }
    li {
      display: grid;
      grid-template-columns: minmax(0, 1fr) min(230px, 43%);
      align-items: center;
      gap: min(28px, 5%);
      padding-block: 8px;
    }
    .steps li .picture::before {
      display: none;
    }
    h3 {
      font-size: clamp(15px, 5cqi, 21px);
      text-align: start;
    }
    .on {
      margin-top: 10px;
    }
  }
  /* a low one too: smaller pictures */
  @media (max-height: 34em) and (max-width: 47.94em) and (orientation: portrait) {
    .tray {
      margin-top: 4px;
      padding: 8px 8px 6px;
    }
    .parts {
      row-gap: 6px;
    }
    li {
      grid-template-columns: minmax(0, 1fr) min(86px, 40%);
      padding-block: 5px;
    }
    .on {
      margin-top: 6px;
    }
  }
</style>
