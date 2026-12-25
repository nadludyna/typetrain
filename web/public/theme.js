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

// The font size chosen in the browser: the page is drawn that much bigger (app.css, --font-scale). Its sizes are in
// pixels, so without this they would stay small while the lengths of the media queries, in em, grew.
{
  const root = document.documentElement;
  root.style.fontSize = "medium";
  root.style.setProperty("--font-scale", String(Number.parseFloat(getComputedStyle(root).fontSize) / 16 || 1));
  root.style.fontSize = "";
}
