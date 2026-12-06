<script lang="ts">
  // A steam engine whose cab is the logo's key: the train on the stats' path.
  let { class: size }: { class: string } = $props();
</script>

<svg aria-hidden="true" viewBox="0 0 62 52" class="flex-none overflow-visible {size}">
  <g fill="var(--color-sub)"><circle cx="46" cy="-2" r="4" opacity=".7" /><circle cx="38.5" cy="-3.5" r="2.5" opacity=".4" /></g>
  <g fill="var(--accent-edge)">
    <rect x="44" y="6" width="9" height="11" rx="2.5" /><rect x="42" y="4" width="13" height="4" rx="2" />
    <rect x="30" y="16" width="28" height="24" rx="7" /><path d="M56 34h4l2 7h-6z" />
    <circle cx="11" cy="44" r="6.5" /><circle cx="30" cy="44" r="6.5" /><circle cx="49" cy="44" r="6.5" />
  </g>
  <g fill="var(--color-paper)"><circle cx="11" cy="44" r="2.4" /><circle cx="30" cy="44" r="2.4" /><circle cx="49" cy="44" r="2.4" /></g>
  <g fill="var(--color-accent)">
    <circle cx="58" cy="24" r="2.6" /><rect x="9" y="42.75" width="42" height="2.5" rx="1.25" /><rect y="1" width="40" height="39" rx="11" />
  </g>
  <rect x="9" y="25" width="22" height="4.5" rx="2.25" fill="var(--color-on-accent)" />
</svg>
