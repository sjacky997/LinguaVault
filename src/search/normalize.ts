/**
 * Search normalization.
 *
 * Exact mode: NFC + lowercase + compact (whitespace/punctuation removed).
 * Fold mode: additionally removes combining marks attached to Latin, Greek,
 * Cyrillic, Arabic and Hebrew base letters. Marks used by kana, Indic scripts
 * and Thai are preserved because they distinguish words (for example が/か).
 */

const MARK_RE = /^\p{M}$/u;

const FOLD_BASE_RANGES: ReadonlyArray<readonly [number, number]> = [
  [0x0000, 0x024f], // Latin
  [0x0370, 0x03ff], // Greek
  [0x0400, 0x052f], // Cyrillic
  [0x0590, 0x05ff], // Hebrew
  [0x0600, 0x06ff], // Arabic
  [0x0750, 0x077f], // Arabic Supplement
  [0x08a0, 0x08ff], // Arabic Extended-A
  [0xfb1d, 0xfb4f], // Hebrew presentation forms
  [0xfb50, 0xfdff], // Arabic presentation forms A
  [0xfe70, 0xfeff], // Arabic presentation forms B
];

function shouldFoldMarks(baseCodePoint: number): boolean {
  return FOLD_BASE_RANGES.some(
    ([start, end]) => baseCodePoint >= start && baseCodePoint <= end,
  );
}

export function foldDiscretionaryMarks(value: string): string {
  const decomposed = value.normalize('NFD');
  let result = '';
  let lastBase: number | null = null;

  for (const char of decomposed) {
    if (MARK_RE.test(char)) {
      if (lastBase === null || !shouldFoldMarks(lastBase)) result += char;
    } else {
      result += char;
      lastBase = char.codePointAt(0) ?? null;
    }
  }

  return result.normalize('NFC');
}

export function normalizeSearchText(value: string, foldDiacritics: boolean): string {
  const prepared = foldDiacritics ? foldDiscretionaryMarks(value) : value.normalize('NFC');
  return prepared
    .toLowerCase()
    .replace(/\u0640/g, '') // Arabic tatweel (kashida)
    .replace(/[^\p{L}\p{N}\p{M}]+/gu, '');
}
