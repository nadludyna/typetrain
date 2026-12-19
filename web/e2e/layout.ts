// The layout check: run in the page (page.evaluate), it returns what looks
// broken on the screen as it is now, one line each; an empty list is a clean
// screen. Everything it needs is inside the function: it runs in the browser.

/** layoutProblems: text cut by its box, boxes sticking out of the window,
 * controls overlapping, text drawn over text, empty holes around the text, a
 * button's label off its centre, a caption on more than one line, and text in a
 * font other than the two of the theme, or a letter the theme's font cannot draw. */
export function layoutProblems(fonts: string[]): string[] {
  const out: string[] = [];
  const letters = new Map<string, Set<string>>(); // the letters each font is asked to draw
  // a weight each font is drawn in here: the browser has loaded that file, and may have loaded no other
  const weights = new Map<string, string>();
  // seen: not hidden by itself or by a see-through parent (a parent at opacity 0 hides its text too), nor meant
  // for a screen reader alone
  const clear = (el: Element) => {
    for (let at: Element | null = el; at; at = at.parentElement)
      if (Number(getComputedStyle(at).opacity) === 0) return false;
    return true;
  };
  const shown = (el: Element) => {
    const s = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    return (
      s.visibility !== "hidden" &&
      r.width > 0 &&
      r.height > 0 &&
      // a screen reader's own words (sr-only, also where a variant makes them so) stand in a 1 px box on purpose
      !el.closest("[aria-hidden='true'], [inert], .sr-only") &&
      s.clipPath !== "inset(50%)" &&
      clear(el)
    );
  };
  const name = (el: Element) => {
    const label = el.getAttribute("aria-label");
    return `${el.tagName.toLowerCase()}${label ? `[${label}]` : ""} "${(el.textContent ?? "").trim().slice(0, 30)}"`;
  };
  // under a modal dialog the page is inert (showModal): only the dialog counts
  const top = document.querySelector("dialog:modal") ?? document.body;
  const all = [...top.querySelectorAll("*")].filter(shown);
  for (const el of all) {
    const s = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    if (s.position !== "fixed" && (r.left < -0.5 || r.right > innerWidth + 0.5)) {
      out.push(`sticks out: ${name(el)} at ${Math.round(r.left)}..${Math.round(r.right)} of ${innerWidth}`);
    }
    // the text window shows its lines and hides the rest on purpose
    const textWindow = el.querySelector(":scope > [data-text]") !== null;
    const clips = /hidden|clip/.test(s.overflowX + s.overflowY);
    const over = el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1;
    if (clips && over && !textWindow && s.textOverflow !== "ellipsis" && (el.textContent ?? "").trim()) {
      out.push(`cut: ${name(el)}, ${el.scrollWidth}×${el.scrollHeight} in ${el.clientWidth}×${el.clientHeight}`);
    }
    const ownText = [...el.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && (n.textContent ?? "").trim());
    const font = s.fontFamily.split(",")[0]?.replaceAll('"', "").trim() ?? "";
    if (ownText && !fonts.includes(font)) out.push(`font ${font}: ${name(el)}`);
    if (ownText) {
      const set = letters.get(font) ?? new Set();
      for (const n of el.childNodes) if (n.nodeType === Node.TEXT_NODE) for (const c of n.textContent ?? "") set.add(c);
      letters.set(font, set);
      weights.set(font, s.fontWeight);
    }
  }
  // a caption is a label on one line: one that takes two pushes down what is under it, and only for some of the
  // values beside it, at some zooms
  for (const el of all.filter((e) => e.classList.contains("caption"))) {
    const range = document.createRange();
    range.selectNodeContents(el);
    const lines = new Set([...range.getClientRects()].filter((r) => r.width > 1).map((r) => Math.round(r.bottom)));
    if (lines.size > 1) out.push(`wraps: ${name(el)} takes ${lines.size} lines`);
  }
  const controls = all.filter((el) =>
    el.matches("button, a[href], input, select, textarea, [role=spinbutton], [role=radio], [role=tab]"),
  );
  // empty holes: the text window shows lines it has no words for, or the text stands away from its place
  const text = document.querySelector("[data-text]");
  const pane = text?.parentElement;
  if (text && pane && shown(pane)) {
    const letters = [...text.children].filter((el) => getComputedStyle(el).visibility !== "hidden");
    const last = Math.max(...letters.map((el) => el.getBoundingClientRect().bottom));
    const w = pane.getBoundingClientRect();
    const line = parseFloat(getComputedStyle(pane).lineHeight);
    const words = letters.length > 1; // a round still loading has no words yet
    if (words && w.bottom - Math.min(last, w.bottom) > line * 0.6)
      out.push(`hole: ${Math.round(w.bottom - last)} px of empty lines under the text`);
    const controls = document.querySelector("[data-mode-line]");
    if (controls && shown(controls)) {
      // the mode's rail and the text are one block: the rail stands 28 px over the round's count, which stands on the
      // text, at the page's scale
      const zoom = pane instanceof HTMLElement && pane.offsetHeight ? w.height / pane.offsetHeight : 1;
      const head = (pane.closest("section") ?? pane).getBoundingClientRect();
      const gap = head.top - controls.getBoundingClientRect().bottom;
      if (gap > 48 * zoom) out.push(`hole: ${Math.round(gap)} px between the mode's rail and the text`);
      // with the keyboard hidden (and a window wide enough to draw one) that block stands in the middle of its room:
      // the room over it and the room under it are the same
      const keyboard = [...document.querySelectorAll("[data-key]")].some(shown);
      const block = document.querySelector("[data-text-block]");
      // its room is the box it is laid out in: a wrapper with no box of its own (display: contents) is not it
      let holder = block?.parentElement;
      while (holder && holder.getBoundingClientRect().height === 0) holder = holder.parentElement;
      const room = holder?.getBoundingClientRect();
      if (block && room && !keyboard && innerWidth >= 768) {
        const b = block.getBoundingClientRect();
        const [over, under] = [b.top - room.top, room.bottom - b.bottom];
        if (Math.abs(over - under) > 48)
          out.push(
            `hole: ${Math.round(over)} px over the text's block and ${Math.round(under)} px under it, with no keyboard`,
          );
      }
    }
  }
  // a layer over the page (a dialog) stands over it on purpose
  const layer = (el: Element) => el.closest("dialog, [role=dialog]");
  for (const [i, a] of controls.entries()) {
    for (const b of controls.slice(i + 1)) {
      if (a.contains(b) || b.contains(a) || layer(a) !== layer(b)) continue;
      const x = a.getBoundingClientRect();
      const y = b.getBoundingClientRect();
      const w = Math.min(x.right, y.right) - Math.max(x.left, y.left);
      const h = Math.min(x.bottom, y.bottom) - Math.max(x.top, y.top);
      if (w > 1 && h > 1) out.push(`overlap: ${name(a)} and ${name(b)}`);
    }
  }
  // the page's parts keep to their places: no labelled section runs into the header or the footer
  for (const frame of document.querySelectorAll("body > * header, body > * footer")) {
    const f = frame.getBoundingClientRect();
    for (const part of all.filter((el) => el.matches("section[aria-label]") && !frame.contains(el))) {
      const r = part.getBoundingClientRect();
      const h = Math.min(r.bottom, f.bottom) - Math.max(r.top, f.top);
      const w = Math.min(r.right, f.right) - Math.max(r.left, f.left);
      if (h > 1 && w > 1)
        out.push(`runs into the ${frame.tagName.toLowerCase()} by ${Math.round(h)} px: ${name(part)}`);
    }
  }
  // text over text: the lines of two pieces of text drawn on each other
  const lines = all.flatMap((el) =>
    [...el.childNodes]
      .filter((n) => n.nodeType === Node.TEXT_NODE && (n.textContent ?? "").trim())
      .flatMap((n) => {
        const range = document.createRange();
        range.selectNodeContents(n);
        // what an ancestor that hides or scrolls its overflow cuts off is not drawn (the text window's lines past
        // the second, what a scrolled box holds below its fold)
        let box = new DOMRect(-1e6, -1e6, 2e6, 2e6);
        for (let at: Element | null = el; at; at = at.parentElement) {
          if (!/hidden|clip|auto|scroll/.test(getComputedStyle(at).overflowX + getComputedStyle(at).overflowY))
            continue;
          const c = at.getBoundingClientRect();
          const left = Math.max(box.left, c.left);
          const top = Math.max(box.top, c.top);
          box = new DOMRect(left, top, Math.min(box.right, c.right) - left, Math.min(box.bottom, c.bottom) - top);
        }
        return [...range.getClientRects()]
          .map((r) => {
            const left = Math.max(r.left, box.left);
            const top = Math.max(r.top, box.top);
            return new DOMRect(left, top, Math.min(r.right, box.right) - left, Math.min(r.bottom, box.bottom) - top);
          })
          .filter((r) => r.width > 1 && r.height > 1)
          .map((r) => ({ el, r }));
      }),
  );
  for (const [i, a] of lines.entries()) {
    for (const b of lines.slice(i + 1)) {
      if (a.el === b.el || a.el.contains(b.el) || b.el.contains(a.el)) continue;
      if (layer(a.el) !== layer(b.el)) continue;
      const w = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left);
      const h = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
      // lines set tight may touch by a few pixels of their leading: a third of a line is drawn over
      if (w > 2 && h > Math.min(a.r.height, b.r.height) / 3)
        out.push(`text over text: ${name(a.el)} and ${name(b.el)}`);
    }
  }
  for (const b of controls.filter((el) => el.tagName === "BUTTON")) {
    const parts = [...b.childNodes].filter((n) => n.nodeType !== Node.TEXT_NODE || (n.textContent ?? "").trim());
    const [only] = parts;
    if (parts.length !== 1 || only?.nodeType !== Node.TEXT_NODE) continue;
    const range = document.createRange();
    range.selectNodeContents(only);
    const t = range.getBoundingClientRect();
    const r = b.getBoundingClientRect();
    const dx = (t.left + t.right - r.left - r.right) / 2;
    const dy = (t.top + t.bottom - r.top - r.bottom) / 2;
    if (Math.abs(dx) > 1.5 || Math.abs(dy) > 1.5)
      out.push(`off centre by ${dx.toFixed(1)}, ${dy.toFixed(1)}: ${name(b)}`);
  }
  // a letter the font has not is drawn by whatever font the system has instead: a word in two fonts, and
  // sizes that differ from one machine to the next. Such a letter is as wide as each fallback it is given.
  const ctx = document.createElement("canvas").getContext("2d");
  for (const font of fonts) {
    const set = letters.get(font);
    if (!ctx || !set) continue;
    const width = (c: string, fallback: string) => {
      ctx.font = `${weights.get(font) ?? 400} 20px "${font}", ${fallback}`;
      return ctx.measureText(c).width;
    };
    const missing = [...set].filter((c) => c.trim() && width(c, "monospace") !== width(c, "serif"));
    if (missing.length) out.push(`font ${font} has no ${missing.join(" ")}`);
  }
  return [...new Set(out)];
}
