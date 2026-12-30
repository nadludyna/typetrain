<script lang="ts">
  // A small crisp vector picture for each mini-game card, the way on to Learn, and each step of how to play a game.
  // Generous viewBox padding keeps every stroke and bottom row completely unclipped at all scales.
  import type { Game } from "../../core/games";
  import { app } from "../../core/state.svelte";

  type Picture = Game | "learn" | `${Game}${0 | 1 | 2}`;

  let { picture }: { picture: Picture } = $props();

  const color = (finger: string) => app.layout?.fingers[finger]?.color;
  const ROW5 = [7, 29, 51, 73, 95];
  const ROW4 = [0, 1, 2, 3];
</script>

<svg viewBox="0 0 132 48" fill="none" aria-hidden="true">
  {#if picture === "echo"}
    <path d="M26 24h7M58 24h7M90 24h7" class="line" />
    <path d="M30.5 21.5l2.8 2.5-2.8 2.5M62.5 21.5l2.8 2.5-2.8 2.5M94.5 21.5l2.8 2.5-2.8 2.5" class="arrow" />
    <rect class="hue lit" style:--c={color("lp")} x="3" y="14" width="20" height="20" rx="5.5" />
    <text x="13" y="28" text-anchor="middle" class="num">1</text>
    <rect class="hue lit" style:--c={color("lm")} x="35" y="14" width="20" height="20" rx="5.5" />
    <text x="45" y="28" text-anchor="middle" class="num">2</text>
    <rect class="hue lit" style:--c={color("ri")} x="67" y="14" width="20" height="20" rx="5.5" />
    <text x="77" y="28" text-anchor="middle" class="num">3</text>
    <rect x="99.75" y="14.75" width="18.5" height="18.5" rx="5" class="dashed" />
    <text x="109" y="28" text-anchor="middle" class="q">?</text>
  {:else if picture === "rain"}
    <line class="hue trail" style:--c={color("lp")} x1="15" y1="3" x2="15" y2="11" />
    <line class="hue trail" style:--c={color("li")} x1="59" y1="2" x2="59" y2="6.5" />
    <line class="hue trail" style:--c={color("rm")} x1="81" y1="3" x2="81" y2="15" />
    <rect class="hue lit" style:--c={color("lp")} x="7" y="12" width="16" height="15" rx="4.5" />
    <rect class="hue lit" style:--c={color("li")} x="51" y="6.5" width="16" height="15" rx="4.5" />
    <rect class="hue lit" style:--c={color("rm")} x="73" y="16" width="16" height="15" rx="4.5" />
    {#each ROW5 as x (x)}
      <rect class="muted" {x} y="36" width="16" height="9" rx="3" />
    {/each}
  {:else if picture === "blind"}
    {#each ROW4 as i (i)}
      <rect class="muted" x={4 + i * 21} y="6" width="17" height="16" rx="4.5" />
    {/each}
    {#each ROW4 as i (i)}
      {#if i === 1}
        <rect class="hue lit" style:--c={color("lr")} x={9 + i * 21} y="26" width="17" height="16" rx="4.5" />
        <text x={17.5 + i * 21} y="38.2" text-anchor="middle" class="num">?</text>
      {:else}
        <rect class="muted" x={9 + i * 21} y="26" width="17" height="16" rx="4.5" />
      {/if}
    {/each}
    <g transform="translate(97 13)" class="eye">
      <path d="M12.5 5.2C16.2 5.2 19.3 7.4 21 11c-.8 1.7-2 3.1-3.5 4.1" />
      <path d="M8.8 5.7C5.9 6.5 3.6 8.4 2 11c1.7 3.6 5.1 5.8 9.5 5.8 1.2 0 2.4-.2 3.4-.5" />
      <path d="M9.7 9.7a2.5 2.5 0 0 0 3.6 3.6" />
      <line x1="3" y1="3" x2="20" y2="20" />
    </g>
  {:else if picture === "learn"}
    {#each ["A", "S", "D"] as ch, i (ch)}
      <rect class="learn-fill" x={4 + i * 27} y="13" width="22" height="22" rx="6" />
      <text x={15 + i * 27} y="28.3" text-anchor="middle" class="learn-ch">{ch}</text>
    {/each}
    <rect x="85.75" y="13.75" width="20.5" height="20.5" rx="5.5" class="learn-box" />
    <path d="M96 20v8M92 24h8" class="learn-plus" />
  {:else if picture === "echo0"}
    <rect x="4.75" y="14.75" width="18.5" height="18.5" rx="5" class="empty" />
    <rect class="hue lit" style:--c={color("lm")} x="30" y="14" width="20" height="20" rx="5.5" />
    <rect x="56.75" y="14.75" width="18.5" height="18.5" rx="5" class="empty" />
    <rect x="82.75" y="14.75" width="18.5" height="18.5" rx="5" class="empty" />
  {:else if picture === "echo1"}
    <rect class="hue lit" style:--c={color("lp")} x="4" y="14" width="20" height="20" rx="5.5" />
    <text x="14" y="28" text-anchor="middle" class="num">1</text>
    <rect class="hue lit" style:--c={color("lm")} x="30" y="14" width="20" height="20" rx="5.5" />
    <text x="40" y="28" text-anchor="middle" class="num">2</text>
    <rect x="56.75" y="14.75" width="18.5" height="18.5" rx="5" class="dashed" />
    <text x="66" y="28" text-anchor="middle" class="q">?</text>
  {:else if picture === "echo2"}
    {#each ["lp", "lm", "ri", "lr"] as f, i (i)}
      <rect class="hue lit" style:--c={color(f)} x={4 + i * 24} y="14" width="20" height="20" rx="5.5" />
    {/each}
    <rect x="100.75" y="14.75" width="18.5" height="18.5" rx="5" class="solid-box" />
    <path d="M110 20.5v7M106.5 24h7" class="plus" />
  {:else if picture === "rain0"}
    <line class="hue trail" style:--c={color("li")} x1="59" y1="2" x2="59" y2="9" />
    <rect class="hue lit" style:--c={color("li")} x="51" y="10" width="16" height="16" rx="4.5" />
    <path d="M59 29v5m-3-2.5 3 3 3-3" class="arrow" />
    {#each ROW5 as x (x)}
      <rect class="muted" {x} y="37" width="16" height="9" rx="3" />
    {/each}
  {:else if picture === "rain1"}
    <rect class="hue lit" style:--c={color("li")} x="51" y="10" width="16" height="16" rx="4.5" opacity="0.9" />
    {#each ROW5 as x, i (x)}
      {#if i === 2}
        <rect class="hue lit" style:--c={color("li")} {x} y="34" width="16" height="12" rx="3.5" />
      {:else}
        <rect class="muted" {x} y="36" width="16" height="10" rx="3" />
      {/if}
    {/each}
  {:else if picture === "rain2"}
    <line class="hue trail" style:--c={color("lp")} x1="15" y1="4" x2="15" y2="14" />
    <line class="hue trail" style:--c={color("li")} x1="59" y1="8" x2="59" y2="18" />
    <rect class="hue lit" style:--c={color("lp")} x="7" y="14" width="16" height="15" rx="4.5" />
    <rect class="hue lit" style:--c={color("li")} x="51" y="18" width="16" height="15" rx="4.5" />
    {#each ROW5 as x, i (x)}
      {#if i === 4}
        <rect class="bad" {x} y="35" width="16" height="11" rx="3.5" />
      {:else}
        <rect class="muted" {x} y="36" width="16" height="10" rx="3" />
      {/if}
    {/each}
  {:else if picture === "blind0"}
    {#each ROW4 as i (i)}
      <rect class={i % 2 === 0 ? "muted" : "empty"} x={4 + i * 22} y="6" width="18" height="16" rx="4.5" />
    {/each}
    {#each ROW4 as i (i)}
      <rect class={i === 2 ? "muted" : "empty"} x={10 + i * 22} y="26" width="18" height="16" rx="4.5" />
    {/each}
  {:else if picture === "blind1"}
    {#each ROW4 as i (i)}
      <rect class="muted" x={4 + i * 22} y="6" width="18" height="16" rx="4.5" />
    {/each}
    {#each ROW4 as i (i)}
      {#if i === 1}
        <rect class="hue lit" style:--c={color("lr")} x={10 + i * 22} y="26" width="18" height="16" rx="4.5" />
        <text x={19 + i * 22} y="38" text-anchor="middle" class="num">?</text>
      {:else}
        <rect class="muted" x={10 + i * 22} y="26" width="18" height="16" rx="4.5" />
      {/if}
    {/each}
  {:else}
    {#each ROW4 as i (i)}
      {#if i === 2}
        <rect class="hue lit" style:--c={color("rm")} x={4 + i * 22} y="6" width="18" height="16" rx="4.5" />
        <text x={13 + i * 22} y="18" text-anchor="middle" class="num">E</text>
      {:else}
        <rect class="muted" x={4 + i * 22} y="6" width="18" height="16" rx="4.5" />
      {/if}
    {/each}
    {#each ROW4 as i (i)}
      <rect class="muted" x={10 + i * 22} y="26" width="18" height="16" rx="4.5" />
    {/each}
  {/if}
</svg>

<style>
  svg {
    --line: var(--sketch, var(--faint));
    display: block;
    width: 120px;
    max-width: 100%;
    height: 44px;
    overflow: visible;
  }
  .muted {
    fill: color-mix(in srgb, var(--line) 36%, transparent);
  }
  .lit {
    fill: var(--lit-face);
  }
  .bad {
    fill: var(--bad);
  }
  .trail {
    stroke: var(--lit-face);
    stroke-width: 2;
    stroke-linecap: round;
    opacity: 0.48;
  }
  .line,
  .arrow {
    stroke: color-mix(in srgb, var(--line) 50%, transparent);
    stroke-width: 1.7;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .empty,
  .dashed,
  .solid-box {
    fill: none;
    stroke: color-mix(in srgb, var(--line) 66%, transparent);
    stroke-width: 1.6;
  }
  .empty {
    opacity: 0.52;
  }
  .dashed {
    stroke-dasharray: 3.2 2.4;
  }
  .plus,
  .eye {
    stroke: color-mix(in srgb, var(--line) 72%, transparent);
    stroke-width: 1.8;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .num {
    fill: var(--on-key);
    font: 700 10.5px/1 var(--font-mono);
  }
  .q {
    fill: color-mix(in srgb, var(--line) 78%, transparent);
    font: 700 11px/1 var(--font-mono);
  }
  .learn-fill {
    fill: color-mix(in srgb, var(--line) 28%, transparent);
  }
  .learn-ch {
    fill: var(--sub);
    font: 700 11.5px/1 var(--font-mono);
  }
  .learn-box,
  .learn-plus {
    stroke: var(--accent-line);
    stroke-width: 1.75;
    stroke-linecap: round;
  }
  @media (forced-colors: active) {
    .muted,
    .learn-fill {
      fill: GrayText;
    }
    .lit {
      fill: Highlight;
    }
    .num {
      fill: HighlightText;
    }
    .empty,
    .dashed,
    .solid-box,
    .learn-box,
    .learn-plus,
    .plus,
    .eye,
    .line,
    .arrow {
      stroke: CanvasText;
    }
    .q,
    .learn-ch {
      fill: CanvasText;
    }
  }
</style>
