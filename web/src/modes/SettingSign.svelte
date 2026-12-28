<script lang="ts">
  // The picture of a setting, which shows its value too: a pile of books that grows, a speedometer, and lines of text or a
  // clock that runs as long as the round.
  import { roundLength } from "./practice";
  import type { Setting } from "./roundSettings";

  let { setting }: { setting: Setting } = $props();

  const share = $derived(setting.choices.length > 1 ? setting.at / (setting.choices.length - 1) : 0);
  const books = $derived(2 + Math.round(share * 3));
  const { kind, n } = $derived(roundLength());
  const LOOSE = [0, 2.5, -1.5, 2, -1]; // the books do not lie even

  /** slice is the part of a clock's face that is gone after some seconds. */
  function slice(s: number) {
    const turn = (Math.min(s, 59.9) / 60) * 2 * Math.PI;
    return `M20 21 V10 A11 11 0 ${s > 30 ? 1 : 0} 1 ${20 + 11 * Math.sin(turn)} ${21 - 11 * Math.cos(turn)} Z`;
  }
</script>

<svg class="sign" viewBox="0 0 40 40" aria-hidden="true">
  {#if setting.id === "words"}
    {#each { length: books } as _, i (i)}<rect x={8 + (LOOSE[i] ?? 0)} y={14.6 + 2.9 * books - i * 5.8} width="24" height="4.8" rx="1.5" opacity={i % 2 ? 0.62 : 1} />{/each}
  {:else if setting.id === "goal"}
    <path class="line" d="M8.5 28 A13 13 0 1 1 31.5 28" />
    <path class="line needle" d="M20 22 V13.5" style:rotate="{(share - 0.5) * 230}deg" />
    <circle cx="20" cy="22" r="2.6" />
  {:else if kind === "words"}
    {#each { length: n > 30 ? 4 : n > 15 ? 3 : 2 } as _, i (i)}<rect x="8" y={11 + i * 5.6} width={i % 2 ? 17 : 24} height="3" rx="1.5" />{/each}
  {:else}
    <circle class="line" cx="20" cy="21" r="13" />
    <path class="line" d="M17 4.5 h6" />
    <path d={slice(n)} opacity="0.75" />
  {/if}
</svg>

<style>
  .sign {
    width: var(--sign, 42px);
    height: var(--sign, 42px);
    border-radius: 11px;
    background: color-mix(in srgb, var(--c) 18%, transparent);
    color: var(--say);
    fill: currentColor;
  }
  .line {
    fill: none;
    stroke: currentColor;
    stroke-width: 2.6;
    stroke-linecap: round;
  }
  .needle {
    transform-origin: 20px 22px;
    transition: rotate 260ms var(--ease);
  }
</style>
