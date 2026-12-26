<script lang="ts" module>
  export const NAME = "typetrain";
  // drawn for the name, in no font of the site; the baseline is at y = 0
  const WORD =
    "M10.6 -64.8H24.5V-50.3H37.3V-38.9H24.5V-19.9Q24.5 -11.4 33 -11.4H37.3V0H31.6C19.42 0 10.6 -8.82 10.6 -21V-38.9H0V-50.3H10.6ZM41.9 -50.3L57.2 -50.3L67.8 -14.5L81.3 -50.3L96.3 -50.3L69.42 21L54.42 21L61.77 1.5ZM103.9 21V-50.3H117.8V-47.95A28.5 26.55 0 1 1 117.8 -2.35V21ZM117.8 -25.15A14.6 14.35 0 1 0 147 -25.15A14.6 14.35 0 1 0 117.8 -25.15ZM221.36 -21A27.4 26.55 0 1 0 216.74 -9.92L204.65 -15.44A13.9 14.55 0 0 1 180.98 -21ZM181.41 -30.6A13.9 14.55 0 0 1 207.19 -30.6ZM237.7 -64.8H251.6V-50.3H264.4V-38.9H251.6V-19.9Q251.6 -11.4 260.1 -11.4H264.4V0H258.7C246.52 0 237.7 -8.82 237.7 -21V-38.9H227.1V-50.3H237.7ZM273 0V-50.3H286.9V-47.92A28.5 26.8 0 0 1 301.5 -51.7H307V-38.9H301.5A14.6 14 0 0 0 286.9 -24.9V0ZM329.62 1.5Q324.51 1.5 320.53 -0.45Q316.55 -2.39 314.27 -6Q312 -9.6 312 -14.59Q312 -18.84 314.12 -22.18Q316.25 -25.52 320.61 -27.69Q324.98 -29.86 331.71 -30.62Q338.45 -31.38 347.66 -30.49L347.85 -21.52Q342.13 -22.42 337.81 -22.36Q333.49 -22.3 330.6 -21.44Q327.71 -20.57 326.25 -19Q324.79 -17.43 324.79 -15.25Q324.79 -12.16 327.07 -10.5Q329.36 -8.85 333.26 -8.85Q336.64 -8.85 339.33 -10.06Q342.02 -11.27 343.61 -13.54Q345.19 -15.81 345.19 -19V-31.34Q345.19 -34.35 343.92 -36.61Q342.65 -38.87 340.01 -40.12Q337.37 -41.38 333.18 -41.38Q329.26 -41.38 325.41 -40.2Q321.56 -39.02 318.29 -36.61L314.6 -46.38Q319.42 -49.51 324.79 -50.91Q330.16 -52.3 335.23 -52.3Q342.3 -52.3 347.52 -50.06Q352.75 -47.83 355.62 -43.22Q358.5 -38.61 358.5 -31.51V0H346.34V-5.61Q343.86 -2.18 339.49 -0.34Q335.12 1.5 329.62 1.5ZM369.5 0V-50.3H383.4V0ZM369.5 -66.2H383.4V-56.6H369.5ZM394.8 0V-50.3H408.7V-47.92A28.5 26.8 0 0 1 451.8 -24.9V0H437.9V-24.9A14.6 14.6 0 0 0 408.7 -24.9V0Z";
</script>

<script lang="ts">
  // The logo: the sign of the browser's tab, a key with the first letter, and the name beside it.
  let { class: size, short = false }: {
    /** its height */
    class: string;
    /** the sign alone where the header has no room for the name */
    short?: boolean;
  } = $props();
</script>

<span class="flex items-center gap-2.5 {size}">
  <img src="{import.meta.env.BASE_URL}favicon.svg" alt="" class="h-full w-auto max-w-none flex-none" />
  <!-- lower than the middle, so that its letters, without the tails, stand in the middle of the sign -->
  <svg viewBox="0 -66.2 451.8 87.2" role="img" aria-label={NAME} class="h-full w-auto flex-none translate-y-[10%] {short ? 'slim:hidden' : ''}">
    <path d={WORD} class="fill-ink forced-colors:fill-[CanvasText]" />
  </svg>
</span>
