import { describe, expect, it } from 'vitest';
import entriesJson from '../public/data/builtin-entries.json';
import { buildEntryRecord, type NewEntryInput } from '../src/db/records';
import { BUILTIN_TIMESTAMP, type BuiltinEntrySeed } from '../src/db/seed';
import { normalizeSearchText } from '../src/search/normalize';
import { SearchIndex } from '../src/search/searchIndex';
import type { Entry } from '../src/models/types';

const seeds = entriesJson as unknown as BuiltinEntrySeed[];
const builtinEntries: Entry[] = seeds.map((seed) =>
  buildEntryRecord(seed, {
    id: seed.id,
    source: 'builtin',
    createdAt: BUILTIN_TIMESTAMP,
    updatedAt: BUILTIN_TIMESTAMP,
  }),
);

function makeEntry(input: NewEntryInput): Entry {
  return buildEntryRecord(input, {
    id: input.id ?? 'generated',
    source: 'manual',
    createdAt: '2027-01-02T00:00:00.000Z',
    updatedAt: '2027-01-02T00:00:00.000Z',
  });
}

describe('search normalization', () => {
  it('normalizes case, whitespace and punctuation', () => {
    expect(normalizeSearchText('  Hello, World!  ', false)).toBe('helloworld');
  });

  it('folds Latin diacritics only when asked', () => {
    expect(normalizeSearchText('Café', false)).toBe('café');
    expect(normalizeSearchText('Café', true)).toBe('cafe');
  });

  it('folds Arabic harakat but preserves kana marks', () => {
    expect(normalizeSearchText('مَرْحَبًا', false)).not.toBe('مرحبا');
    expect(normalizeSearchText('مَرْحَبًا', true)).toBe('مرحبا');
    expect(normalizeSearchText('がっこう', true)).toBe('がっこう');
    expect(normalizeSearchText('かっこう', true)).toBe('かっこう');
  });

  it('preserves Indic vowel marks', () => {
    expect(normalizeSearchText('नमस्ते', true)).toBe('नमस्ते');
  });
});

describe('SearchIndex with built-in entries', () => {
  const index = new SearchIndex(builtinEntries);

  it('finds Japanese, Cantonese and Arabic entries', () => {
    expect(index.search('こんにちは')[0]?.id).toBe('builtin-greeting-ja');
    expect(index.search('nei5 hou2')[0]?.id).toBe('builtin-greeting-yue');
    expect(index.search('مرحبا')[0]?.id).toBe('builtin-greeting-ar');
  });

  it('supports reading substrings and reports matched fields', () => {
    const results = index.search('nei5');
    expect(results[0]?.id).toBe('builtin-greeting-yue');
    expect(results[0]?.matchedFields).toContain('readings');
  });

  it('searches across language meanings', () => {
    const results = index.search('hello');
    expect(results.length).toBeGreaterThan(1);
    expect(results.some((result) => result.id === 'builtin-greeting-en')).toBe(true);
    expect(results.some((result) => result.id === 'builtin-greeting-ar')).toBe(true);
  });

  it('filters by entry language', () => {
    const results = index.search('hello', { languageId: 'en' });
    expect(results.length).toBeGreaterThan(0);
    expect(results.every((result) => result.languageId === 'en')).toBe(true);
  });

  it('returns nothing for an empty or unknown query', () => {
    expect(index.search('')).toEqual([]);
    expect(index.search('   ')).toEqual([]);
    expect(index.search('no-such-term')).toEqual([]);
  });
});

describe('SearchIndex substring and diacritic behavior', () => {
  it('matches substrings of long words and CJK text', () => {
    const index = new SearchIndex([
      makeEntry({
        id: 'ja-arigatou',
        languageId: 'ja',
        headword: 'ありがとう',
        readings: { kana: 'ありがとう' },
        meanings: { cmn: ['謝謝'] },
      }),
      makeEntry({
        id: 'en-wonderful',
        languageId: 'en',
        headword: 'wonderful',
        readings: {},
        meanings: { cmn: ['美妙'] },
      }),
    ]);

    expect(index.search('ありが')).toHaveLength(1);
    expect(index.search('がと')).toHaveLength(1);
    expect(index.search('nder')).toHaveLength(1);
    expect(index.search('と')).toHaveLength(1);
  });

  it('matches examples, tags and synonyms', () => {
    const index = new SearchIndex([
      makeEntry({
        id: 'field-entry',
        languageId: 'en',
        headword: 'alpha',
        readings: {},
        meanings: { cmn: ['甲'] },
        examples: [{ text: 'This is an example sentence.' }],
        tags: ['tag-one'],
        synonyms: ['synonym-one'],
        usage: 'used in tests',
        etymology: 'from old french',
      }),
    ]);

    expect(index.search('example sentence')).toHaveLength(1);
    expect(index.search('tagone')).toHaveLength(1);
    expect(index.search('synonymone')).toHaveLength(1);
    expect(index.search('used in tests')).toHaveLength(1);
    expect(index.search('old french')[0]?.matchedFields).toContain('etymology');
  });

  it('folds diacritics only when the option is enabled', () => {
    const index = new SearchIndex([
      makeEntry({
        id: 'es-cafe',
        languageId: 'es',
        headword: 'café',
        readings: {},
        meanings: { cmn: ['咖啡'] },
      }),
    ]);

    expect(index.search('cafe', { foldDiacritics: false })).toEqual([]);
    expect(index.search('cafe', { foldDiacritics: true })).toHaveLength(1);
    expect(index.search('café', { foldDiacritics: false })).toHaveLength(1);
  });

  it('keeps kana voiced marks distinct when folding is enabled', () => {
    const index = new SearchIndex([
      makeEntry({
        id: 'ja-ga',
        languageId: 'ja',
        headword: 'がっこう',
        readings: { kana: 'がっこう' },
        meanings: { cmn: ['學校'] },
      }),
      makeEntry({
        id: 'ja-ka',
        languageId: 'ja',
        headword: 'かっこう',
        readings: { kana: 'かっこう' },
        meanings: { cmn: ['格好'] },
      }),
    ]);

    expect(index.search('がっこう', { foldDiacritics: true }).map((result) => result.id)).toEqual([
      'ja-ga',
    ]);
    expect(index.search('かっこう', { foldDiacritics: true }).map((result) => result.id)).toEqual([
      'ja-ka',
    ]);
  });

  it('folds Arabic harakat when enabled', () => {
    const index = new SearchIndex([
      makeEntry({
        id: 'ar-vocalized',
        languageId: 'ar',
        headword: 'مَرْحَبًا',
        readings: {},
        meanings: { cmn: ['你好'] },
      }),
    ]);

    expect(index.search('مرحبا', { foldDiacritics: false })).toEqual([]);
    expect(index.search('مرحبا', { foldDiacritics: true })).toHaveLength(1);
  });
});

describe('SearchIndex performance', () => {
  it('answers a query over 1,000 entries within 200ms', () => {
    const manyEntries: Entry[] = Array.from({ length: 1000 }, (_, index) =>
      makeEntry({
        id: `entry-${index}`,
        languageId: index % 2 === 0 ? 'en' : 'ja',
        headword: `word${String(index).padStart(4, '0')}`,
        readings: {},
        meanings: { cmn: [`意義 ${index}`] },
        tags: index % 10 === 0 ? ['batch'] : [],
      }),
    );
    const index = new SearchIndex(manyEntries);

    const started = performance.now();
    const results = index.search('word0999');
    const elapsed = performance.now() - started;

    expect(results[0]?.id).toBe('entry-999');
    expect(elapsed).toBeLessThan(200);
  });
});
