// The line breaks of the text to type. The page decides them itself, once, instead of leaving them to the browser: a
// line on the screen then never re-flows as words are added, and a letter's line and column follow from its index, so
// a key press reads no layout.

/** columns is how many characters of the width `cell` fit a width. */
export const columns = (width: number, cell: number) => Math.max(1, Math.floor(width / cell + 0.01));

/**
 * breakLines returns the index each line of text begins at, from the line that begins at `from` on; earlier lines are
 * left out. Words are set apart by one space, which stays at the end of its line.
 *
 * It picks the breaks with the least squared slack, so the lines look even. The last line may be of any length, as more
 * words may follow; `end` says that none will, and then it has at least two words. The words before `kept` are on the
 * screen already and stay on the first line.
 */
export function breakLines(
  text: string,
  cols: number,
  opt: { from?: number; kept?: number; end?: boolean; balance?: boolean } = {},
) {
  const { from = 0, kept = 0, end = false } = opt;
  const words: number[] = [];
  for (let i = from; i < text.length; i++) if (i === from || text[i - 1] === " ") words.push(i);
  // best[k] is the cheapest way to set the words from k on: its cost, and the word its second line begins with
  const best: { cost: number; next: number }[] = [];
  best[words.length] = { cost: 0, next: words.length };
  for (let k = words.length - 1; k >= 0; k--) {
    const start = words[k] ?? 0;
    let found = { cost: Number.POSITIVE_INFINITY, next: k + 1 };
    for (let next = k + 1; next <= words.length; next++) {
      const stop = words[next] ?? text.length;
      const slack = cols - text.slice(start, stop).trimEnd().length;
      if (slack < 0 && next > k + 1) break; // a word wider than a line stands on a line of its own
      if (k === 0 && stop < kept) continue;
      const last = next === words.length;
      const lonely = last && end && next === k + 1 && k > 0;
      // A complete short exercise can balance its last line too. Streamed
      // text still leaves the last line flexible for incoming words.
      const cost = last
        ? opt.balance
          ? slack * slack
          : lonely
            ? cols * cols
            : 0
        : slack * slack + (best[next]?.cost ?? 0);
      if (cost <= found.cost) found = { cost, next };
    }
    best[k] = found;
  }
  const starts: number[] = [];
  for (let k = 0; k < words.length; k = best[k]?.next ?? words.length) starts.push(words[k] ?? 0);
  return starts;
}

/** fillLines returns the index each line begins at when the words stand one after another, and a new line begins only where
 * the next word has no room: for the words that come back at the end of a text, after the line that begins at `from`. */
export function fillLines(text: string, cols: number, from: number) {
  const starts = [from];
  for (let word = from; word < text.length; ) {
    const space = text.indexOf(" ", word);
    const end = space < 0 ? text.length : space;
    const line = starts.at(-1) ?? from;
    if (end - line > cols && word > line) starts.push(word);
    word = end + 1;
  }
  return starts;
}
