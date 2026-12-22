// The choices kept in the browser, under "tt.": storage may be blocked (a
// private window) or full, and then a value is held for the visit only. A choice
// may have been kept by an older page, with a value this one no longer has,
// so a choice from a fixed set is read only as one of the set.

const held = new Map<string, string>(); // what the browser refused to keep, newer than what it has

/** kept reads a choice kept in the browser, else def. */
export function kept<T>(key: string, def: T): T {
  try {
    const v = held.get(key) ?? localStorage.getItem(`tt.${key}`);
    return v === null ? def : (JSON.parse(v) as T);
  } catch {
    return def;
  }
}

/** keptOneOf reads a choice kept in the browser that must be one of options, else def. */
export function keptOneOf<T>(key: string, options: readonly T[], def: T): T {
  const v = kept<unknown>(key, def);
  return options.find((o) => o === v) ?? def;
}

export function keep(key: string, value: unknown) {
  const v = JSON.stringify(value);
  try {
    localStorage.setItem(`tt.${key}`, v);
    held.delete(key);
  } catch {
    held.set(key, v);
  }
}
