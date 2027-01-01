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
    <ol class={["parts", { steps: stage !== "practice" }]}>
      {#each parts[stage] as [scene, name] (scene)}
        <li style:--turn="{BEGINS[scene] - 400}ms">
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
  /* between two of them a thin line that fades at its ends. A light runs down it as the turn goes to the next one */
  li + li::before {
    --line: color-mix(in srgb, var(--ink) 20%, transparent);
    content: "";
    position: absolute;
    inset: 0 auto 0 -1px;
    width: 2px;
    background:
      linear-gradient(transparent, var(--ink), transparent) 0 200% / 100% 50% no-repeat,
      var(--line);
    mask: linear-gradient(transparent, #000 25%, #000 75%, transparent);
    animation: pass 650ms ease-in-out var(--turn);
  }
  /* where one comes after the other an arrow stands in the line, and lights up with it */
  .steps li + li::before {
    mask: linear-gradient(transparent, #000 25%, #000 38%, transparent 42%, transparent 58%, #000 62%, #000 75%, transparent);
  }
  .steps li + li::after {
    content: "";
    position: absolute;
    top: 50%;
    left: 0;
    width: 10px;
    height: 10px;
    border: solid var(--sub);
    border-width: 2px 2px 0 0;
    transform: translate(-65%, -50%) rotate(45deg);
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
    font-size: clamp(14px, 8.6cqi, 21px);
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
    li + li::before {
      inset: 0 0 auto;
      width: auto;
      height: 1px;
      background: var(--line);
      mask: linear-gradient(to right, transparent, #000 12%, #000 88%, transparent);
      animation: none;
    }
    .steps li + li::after {
      display: none;
    }
    h3 {
      font-size: clamp(15px, 5cqi, 21px);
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
