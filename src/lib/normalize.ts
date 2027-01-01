/**
 * Text normalization and de-duplication keys.
 * Rules are documented in docs/DATA_MODEL.md §4.2 and §6.
 */

export function normalizeText(text: string): string {
  return text.normalize('NFC').trim().replace(/\s+/gu, ' ').toLowerCase();
}

export function normalizeReadings(readings: Record<string, string>): string {
  const pairs = Object.entries(readings)
    .map(([key, value]) => [key, normalizeText(value)] as const)
    .filter(([, value]) => value.length > 0)
    .sort(([a], [b]) => a.localeCompare(b));
  return JSON.stringify(pairs);
}

export interface EntryKeyInput {
  languageId: string;
  headword: string;
  readings: Record<string, string>;
  pos?: string;
  type?: string;
}

export function buildEntryKey(entry: EntryKeyInput): string {
  return [
    entry.languageId,
    normalizeText(entry.headword),
    normalizeReadings(entry.readings),
    entry.pos ?? '',
    entry.type ?? '',
  ].join('|');
}

export interface GrammarKeyInput {
  languageId: string;
  title: string;
  structure: string;
}

export function buildGrammarKey(grammar: GrammarKeyInput): string {
  return [grammar.languageId, normalizeText(grammar.title), normalizeText(grammar.structure)].join('|');
}
