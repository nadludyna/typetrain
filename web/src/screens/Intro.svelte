<script lang="ts">
  // What comes now, before a stage of the path begins: three pictures that come one after another and play in turn, each
  // with its name and a few words. Before Basics they are the whole path. Enter starts at any moment.
  import { onMount, untrack } from "svelte";
  import { VIEW_MS } from "../core/calm.svelte";
  import { reduced } from "../core/motion";
  import { keys } from "../core/route.svelte";
  import { app, type Stage } from "../core/state.svelte";
  import { T } from "../core/texts";
  import { board, Layer } from "../typing/boardState.svelte";
  import { once } from "../ui/once";
  import Picture, { type Scene } from "./intro/Picture.svelte";

  let { stage }: { stage: Stage } = $props();

  interface Part {
    scene: Scene;
    name: string;
    what: string;
  }
  const PARTS: Record<Stage, () => Part[]> = {
    basics: () => [
      { scene: "fingers", name: T.nav.basics, what: T.intro.basics.basics },
      { scene: "letters", name: T.nav.learn, what: T.intro.basics.learn },
      { scene: "words", name: T.nav.practice, what: T.intro.basics.practice },
    ],
    learn: () => [
      { scene: "label", ...T.intro.learn.label },
      { scene: "memory", ...T.intro.learn.memory },
      { scene: "check", ...T.intro.learn.check(app.learn?.need ?? 0, app.learn?.words ?? 0) },
    ],
    practice: () => {
      const words = app.practice?.wordLevels ?? [];
      return [
        { scene: "levels", ...T.intro.practice.levels(words.length, words[0] ?? 0, words.at(-1) ?? 0) },
        { scene: "mistake", ...T.intro.practice.mistake },
        { scene: "picked", ...T.intro.practice.picked },
      ];
    },
  };
  const parts = $derived(PARTS[stage]());

  // the pictures play in turn, twice over, and then rest
  const TURN_MS = 2500;
  const TURNS = 6;
  let turn = $state(reduced() ? TURNS : 0);
  onMount(() => {
    const timer = setInterval(() => (turn < TURNS ? turn++ : clearInterval(timer)), TURN_MS);
    return () => clearInterval(timer);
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
  <ol class="parts tray">
    {#each parts as { scene, name, what }, i (scene)}
      <li class={{ ahead: turn < i }}>
        <div class="picture"><Picture of={scene} run={turn < TURNS && turn % parts.length === i} /></div>
        <div class="said">
          <h3>{name}</h3>
          <p>{what}</p>
        </div>
      </li>
    {/each}
  </ol>
  <button type="button" aria-keyshortcuts="Enter" onclick={once(start)}>{T.intro.go}<kbd class="go-key">enter</kbd></button>
</section>

<style>
  .parts {
    display: grid;
    width: 100%;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 32px;
    margin-top: 12px;
    padding: 28px 32px 30px;
  }
  li {
    min-width: 0;
    transition:
      opacity 320ms var(--ease),
      translate 320ms var(--ease);
  }
  .ahead {
    opacity: 0;
    translate: 0 10px;
  }
  .picture {
    aspect-ratio: 220 / 92;
    margin-bottom: 18px;
  }
  h3 {
    color: var(--ink);
    font-size: 20px;
    font-weight: 600;
    line-height: 28px;
    text-wrap: balance;
  }
  p {
    color: var(--sub);
    font-size: 16px;
    font-weight: 500;
    line-height: 22px;
    text-wrap: balance;
  }
  button {
    display: flex;
    align-items: center;
    align-self: flex-end;
    gap: 14px;
    margin-top: 22px;
    border-radius: 8px;
    color: var(--ink);
    font-size: 20px;
    font-weight: 600;
    line-height: 32px;
  }
  button:hover kbd {
    translate: 0 -2px;
  }
  @media (max-width: 64em) {
    .parts {
      gap: 20px;
      padding: 20px;
    }
  }
  /* a low window: smaller pictures */
  @media (max-height: 30em) {
    .parts {
      gap: 20px;
      margin-top: 4px;
      padding: 12px 20px 14px;
    }
    .picture {
      height: 64px;
      aspect-ratio: auto;
      margin-bottom: 8px;
    }
    h3 {
      font-size: 17px;
      line-height: 22px;
    }
    p {
      font-size: 14px;
      line-height: 18px;
    }
    button {
      margin-top: 10px;
      font-size: 17px;
    }
  }
  /* a narrow one: under each other, the picture beside its words */
  @media (max-width: 47.94em) and (orientation: portrait) {
    .parts {
      grid-template-columns: minmax(0, 1fr);
      gap: 14px;
      padding: 16px;
    }
    li {
      display: grid;
      grid-template-columns: minmax(0, 2fr) minmax(0, 3fr);
      align-items: center;
      gap: 16px;
    }
    .picture {
      height: auto;
      aspect-ratio: 220 / 92;
      margin: 0;
    }
  }
  /* the narrowest: more of it for the words */
  @media (max-width: 26em) and (orientation: portrait) {
    .parts {
      gap: 10px;
      margin-top: 6px;
      padding: 12px;
    }
    li {
      grid-template-columns: minmax(0, 1fr) minmax(0, 2fr);
      gap: 12px;
    }
    h3 {
      font-size: 17px;
      line-height: 22px;
    }
    p {
      font-size: 14px;
      line-height: 18px;
    }
    button {
      margin-top: 12px;
    }
  }
</style>
