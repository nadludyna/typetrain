<script lang="ts">
  // The logo's mark: one key, seen from above as the keyboard's keys are (the top, and its sides as a band,
  // widest at the front), with the bump that F and J have. Yellow in both themes, so it is one sign everywhere.
  let { class: size }: { class: string } = $props();
</script>

<svg aria-hidden="true" viewBox="0 0 44 44" class="flex-none {size}">
  <rect width="44" height="44" rx="9.5" class="fill-[color-mix(in_srgb,var(--color-accent)_72%,#000)]" />
  <rect x="3" y="2" width="38" height="35" rx="7.5" fill="var(--color-accent)" />
  <rect x="13" y="25.5" width="18" height="4" rx="2" fill="var(--color-on-accent)" />
</svg>
