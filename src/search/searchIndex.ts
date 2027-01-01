import type { Entry } from '../models/types';
import { normalizeSearchText } from './normalize';
import type { SearchField, SearchOptions, SearchResultItem } from './types';

interface FieldConfig {
  key: SearchField;
  weight: number;
  getValues: (entry: Entry) => string[];
}

const FIELD_CONFIGS: FieldConfig[] = [
  { key: 'headword', weight: 10, getValues: (entry) => [entry.headword] },
  { key: 'readings', weight: 8, getValues: (entry) => Object.values(entry.readings) },
  { key: 'synonyms', weight: 6, getValues: (entry) => entry.synonyms },
  { key: 'antonyms', weight: 6, getValues: (entry) => entry.antonyms },
  {
    key: 'meanings',
    weight: 5,
    getValues: (entry) => Object.values(entry.meanings).flat(),
  },
  { key: 'tags', weight: 4, getValues: (entry) => entry.tags },
  {
    key: 'examples',
    weight: 2,
    getValues: (entry) =>
      entry.examples.flatMap((example) =>
        example.translation ? [example.text, example.translation] : [example.text],
      ),
  },
  { key: 'usage', weight: 2, getValues: (entry) => [entry.usage ?? ''] },
  { key: 'etymology', weight: 2, getValues: (entry) => [entry.etymology ?? ''] },
];

interface IndexedField {
  exact: string[];
  folded: string[];
}

type IndexedFields = Record<SearchField, IndexedField>;

interface IndexedDocument {
  id: string;
  languageId: string;
  sortKey: string;
  fields: IndexedFields;
}

interface ScoredResult extends SearchResultItem {
  sortKey: string;
}

function normalizedValues(values: string[], foldDiacritics: boolean): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const value of values) {
    const normalized = normalizeSearchText(value, foldDiacritics);
    if (normalized && !seen.has(normalized)) {
      seen.add(normalized);
      result.push(normalized);
    }
  }
  return result;
}

function collectNgrams(text: string): Set<string> {
  const chars = Array.from(text);
  const grams = new Set<string>();
  for (let size = 1; size <= 3; size += 1) {
    for (let start = 0; start + size <= chars.length; start += 1) {
      grams.add(chars.slice(start, start + size).join(''));
    }
  }
  return grams;
}

function queryNgrams(query: string): string[] {
  const chars = Array.from(query);
  if (chars.length <= 3) return [query];
  const grams = new Set<string>();
  for (let start = 0; start + 3 <= chars.length; start += 1) {
    grams.add(chars.slice(start, start + 3).join(''));
  }
  return [...grams];
}

/**
 * In-memory inverted index with character n-grams (1–3) for substring search.
 * Each field is indexed in an exact form and a diacritic-folded form; queries
 * choose one form and verify candidates against that form.
 */
export class SearchIndex {
  private readonly documents: IndexedDocument[] = [];
  private readonly postings = new Map<string, Set<number>>();

  constructor(entries: Entry[]) {
    for (const entry of entries) {
      const fields = {} as IndexedFields;
      const grams = new Set<string>();

      for (const config of FIELD_CONFIGS) {
        const rawValues = config.getValues(entry);
        const exact = normalizedValues(rawValues, false);
        const folded = normalizedValues(rawValues, true);
        fields[config.key] = { exact, folded };
        for (const text of [...exact, ...folded]) {
          for (const gram of collectNgrams(text)) grams.add(gram);
        }
      }

      const documentIndex = this.documents.length;
      this.documents.push({
        id: entry.id,
        languageId: entry.languageId,
        sortKey: entry.headwordNormalized,
        fields,
      });

      for (const gram of grams) {
        let posting = this.postings.get(gram);
        if (!posting) {
          posting = new Set<number>();
          this.postings.set(gram, posting);
        }
        posting.add(documentIndex);
      }
    }
  }

  get documentCount(): number {
    return this.documents.length;
  }

  search(query: string, options: SearchOptions = {}): SearchResultItem[] {
    const foldDiacritics = options.foldDiacritics ?? false;
    const normalizedQuery = normalizeSearchText(query, foldDiacritics);
    if (!normalizedQuery) return [];

    const gramSets: Set<number>[] = [];
    for (const gram of queryNgrams(normalizedQuery)) {
      const posting = this.postings.get(gram);
      if (!posting) return [];
      gramSets.push(posting);
    }
    if (gramSets.length === 0) return [];

    gramSets.sort((a, b) => a.size - b.size);
    let candidates = new Set<number>(gramSets[0]!);
    for (let index = 1; index < gramSets.length; index += 1) {
      const posting = gramSets[index]!;
      const next = new Set<number>();
      for (const candidate of candidates) {
        if (posting.has(candidate)) next.add(candidate);
      }
      candidates = next;
      if (candidates.size === 0) return [];
    }

    const results: ScoredResult[] = [];
    for (const candidate of candidates) {
      const document = this.documents[candidate];
      if (!document) continue;
      if (options.languageId && document.languageId !== options.languageId) continue;

      let score = 0;
      const matchedFields: SearchField[] = [];
      for (const config of FIELD_CONFIGS) {
        const field = document.fields[config.key];
        const texts = foldDiacritics ? field.folded : field.exact;
        if (!texts.some((text) => text.includes(normalizedQuery))) continue;

        matchedFields.push(config.key);
        score += config.weight;
        if (texts.some((text) => text.startsWith(normalizedQuery))) {
          score += config.weight * 0.25;
        }
      }

      if (matchedFields.length === 0) continue;
      results.push({
        id: document.id,
        languageId: document.languageId,
        score,
        matchedFields,
        sortKey: document.sortKey,
      });
    }

    results.sort(
      (a, b) =>
        b.score - a.score ||
        a.sortKey.localeCompare(b.sortKey) ||
        a.id.localeCompare(b.id),
    );

    return results.map((result) => ({
      id: result.id,
      languageId: result.languageId,
      score: result.score,
      matchedFields: result.matchedFields,
    }));
  }
}
