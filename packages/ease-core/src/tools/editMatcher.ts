export interface EditMatchResult {
  applied: boolean;
  mode: 'exact' | 'fuzzy' | 'none';
  content?: string;
  error?: { message: string; nearby: string };
}

/** Exact → fuzzy-whitespace → descriptive-error replacement. Pure. */
export function applyReplacement(
  original: string,
  search: string,
  replace: string,
  contextRadius = 200
): EditMatchResult {
  const first = original.indexOf(search);
  if (first >= 0 && original.indexOf(search, first + 1) < 0) {
    return { applied: true, mode: 'exact', content: original.slice(0, first) + replace + original.slice(first + search.length) };
  }
  if (first >= 0) {
    return {
      applied: false, mode: 'none',
      error: { message: 'search block occurs more than once; include surrounding context to disambiguate', nearby: sliceNear(original, first, contextRadius) }
    };
  }
  const fuzzyResult = fuzzyWhitespaceMatch(original, search);
  if (fuzzyResult !== null) {
    return { applied: true, mode: 'fuzzy', content: original.slice(0, fuzzyResult.start) + replace + original.slice(fuzzyResult.end) };
  }
  return {
    applied: false, mode: 'none',
    error: { message: 'search block not found in file', nearby: sliceNear(original, 0, contextRadius) }
  };
}

function sliceNear(text: string, idx: number, radius: number): string {
  return text.slice(Math.max(0, idx - radius), Math.min(text.length, idx + radius));
}

/**
 * Finds where `needle` occurs in `hay` modulo whitespace runs.
 * Returns { start, end } raw indices or null. Pure.
 */
export function fuzzyWhitespaceMatch(hay: string, needle: string): { start: number; end: number } | null {
  const normNeedle = needle.replace(/\s+/g, ' ').trim();
  if (!normNeedle) return null;

  // Build a compressed (char, rawIndex) representation of hay.
  const compressed: Array<{ ch: string; raw: number }> = [];
  let prevWasSpace = false;
  for (let i = 0; i < hay.length; i++) {
    const ch = hay[i]!;
    if (/\s/.test(ch)) {
      if (!prevWasSpace) { compressed.push({ ch: ' ', raw: i }); prevWasSpace = true; }
    } else {
      compressed.push({ ch, raw: i });
      prevWasSpace = false;
    }
  }

  // Strip leading/trailing spaces from compressed for search purposes.
  const compStr = compressed.map((c) => c.ch).join('');
  const needleTrimmed = normNeedle;
  let rel = compStr.indexOf(needleTrimmed);
  if (rel < 0) return null;

  const startEntry = compressed[rel];
  const endEntry = compressed[rel + needleTrimmed.length - 1];
  if (!startEntry || !endEntry) return null;

  const startRaw = startEntry.raw;
  // Find the raw end: advance past the last matched character (and any trailing whitespace it represents).
  let endRaw = endEntry.raw + 1;
  // If the last matched compressed char was a synthetic space, it represents one or more raw whitespace
  // chars — advance endRaw to cover them all so the slice removes the full matched region.
  if (endEntry.ch === ' ') {
    while (endRaw < hay.length && /\s/.test(hay[endRaw]!)) endRaw += 1;
  }
  return { start: startRaw, end: endRaw };
}

/** Legacy alias kept for existing callers. */
export function fuzzyWhitespaceIndex(hay: string, needle: string): number {
  const result = fuzzyWhitespaceMatch(hay, needle);
  return result ? result.start : -1;
}
