// The theme and language kept in the browser, and its font size, set before the first paint so a light page never
// flashes dark. Not a module: it runs before the page's own.
try {
  if (JSON.parse(localStorage.getItem("tt.theme")) === "light") document.documentElement.dataset.theme = "light";
  const lang = JSON.parse(localStorage.getItem("tt.lang"));
  if (lang) document.documentElement.lang = lang;
  // the letters that the page's own font has not, as early as the font itself (index.html)
  const font = { ru: "Manrope-cyrillic", pl: "SpaceGrotesk-latin-ext" }[lang ?? navigator.language?.slice(0, 2)];
  if (font) {
    const link = { rel: "preload", as: "font", type: "font/woff2", crossOrigin: "", href: `fonts/${font}.woff2` };
    document.head.append(Object.assign(document.createElement("link"), link));
  }
} catch {}

// How big the page is drawn (app.css, --zoom). One rule for every window and every zoom of the browser: the page is one
// picture that keeps its proportions.
// - A window with more room than the page needs draws it bigger, more slowly than the window grows: so a wide screen has no
//   small island in the middle, and the browser's zoom still makes everything bigger at each step.
// - A window too small for it draws it smaller, whole: nothing in it is left out, moved or cut off. What is there to read
//   gets bigger inside it (--ask), so that zooming in still gives larger letters.
// - In between, and in a narrow upright window, which has a layout of its own, it has its own size.
// The font size chosen in the browser counts as a zoom.
{
  const root = document.documentElement;
  root.style.fontSize = "medium";
  const font = Number.parseFloat(getComputedStyle(root).fontSize) / 16 || 1;
  root.style.fontSize = "";
  const ROOM = [1366, 760]; // from here it grows
  const LEAST = [922, 656]; // what the page needs, as in app.css: the board with 32px beside it, the sizes under 43.74em
  const KEY = 70; // from a key of the board to the next one, a whole number of the screen's pixels
  const small = matchMedia("(orientation: landscape) and (max-height: 40.99em)"); // `whole` in app.css
  const draw = () => {
    const fills = ([w, h]) => Math.min(innerWidth / font / w, innerHeight / font / h);
    const size = font * (small.matches ? Math.min(1, fills(LEAST)) : Math.max(1, fills(ROOM) ** 0.6));
    const step = KEY * devicePixelRatio;
    const zoom = Math.max(1, Math.floor(size * step + 0.02)) / step;
    const pixels = zoom * devicePixelRatio; // of the screen in one of the page
    root.style.setProperty("--zoom", String(zoom));
    // how much bigger the letters should be to have the size the browser asks for
    const ask = small.matches ? Math.max(1, font / zoom) : 1;
    root.style.setProperty("--ask", String(ask));
    // and how much of that the round can have as a whole, where the keyboard leaves it the window (app.css, low)
    root.style.setProperty("--grow", String(Math.max(1, Math.min(ask, 1.6, (innerWidth / zoom - 64) / 858))));
    root.style.setProperty("--pixel", `${Math.max(1, Math.floor(pixels + 0.02)) / pixels}px`);
    root.style.setProperty("--font-scale", String(font));
  };
  draw();
  addEventListener("resize", draw);
}
