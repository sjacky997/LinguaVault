import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import conceptsJson from '../public/data/builtin-concepts.json';
import entriesJson from '../public/data/builtin-entries.json';
import fieldTemplatesJson from '../public/data/field-templates.json';
import languagesJson from '../public/data/languages.json';
import {
  addFavorite,
  closeDatabase,
  createEntry,
  createGrammar,
  deleteDatabase,
  getDashboardData,
  initializeDatabase,
  updateFavorite,
  type BuiltinEntrySeed,
  type SeedData,
} from '../src/db';
import type { Concept, FieldTemplate, Language } from '../src/models/types';

const seedData: SeedData = {
  languages: languagesJson as unknown as Language[],
  fieldTemplates: fieldTemplatesJson as unknown as FieldTemplate[],
  entries: entriesJson as unknown as BuiltinEntrySeed[],
  concepts: conceptsJson as unknown as Concept[],
};

const seedLoader = async () => seedData;

async function init() {
  return initializeDatabase({ seedLoader });
}

beforeEach(async () => {
  await deleteDatabase();
});

afterEach(async () => {
  await closeDatabase();
});

describe('getDashboardData', () => {
  it('aggregates the seeded built-in data', async () => {
    await init();
    const data = await getDashboardData();

    expect(data.stats).toEqual({
      languageCount: 20,
      enabledLanguageCount: 20,
      entryCount: 22,
      grammarCount: 0,
      favoriteCount: 0,
    });
    expect(data.languageStats).toHaveLength(20);
    expect(data.languageStats[0]?.language.id).toBe('yue');
    expect(data.languageStats[0]?.entryCount).toBe(3);
    expect(data.languageStats[0]?.grammarCount).toBe(0);
    expect(data.posByLanguage.all).toEqual([
      { pos: '感嘆詞', count: 21 },
      { pos: '名詞', count: 2 },
      { pos: '動詞', count: 1 },
      { pos: '形容詞', count: 1 },
      { pos: '語氣助詞', count: 1 },
    ]);
    expect(data.posByLanguage.yue).toEqual([
      { pos: '名詞', count: 2 },
      { pos: '感嘆詞', count: 2 },
      { pos: '動詞', count: 1 },
      { pos: '形容詞', count: 1 },
      { pos: '語氣助詞', count: 1 },
    ]);
    expect(data.recentEntries).toHaveLength(5);
    expect(data.tagCounts).toEqual([
      { tag: '口語', count: 2 },
      { tag: '語氣', count: 2 },
      { tag: '俗語', count: 1 },
      { tag: '粗口', count: 1 },
      { tag: '罵人', count: 1 },
    ]);
  });

  it('counts each part of speech on entries with multiple positions', async () => {
    await init();
    await createEntry({
      languageId: 'en',
      headword: 'run',
      readings: {},
      meanings: { cmn: ['跑'] },
      pos: '名詞、動詞',
    });

    const data = await getDashboardData();
    const all = new Map((data.posByLanguage.all ?? []).map((item) => [item.pos, item.count]));
    const english = new Map(
      (data.posByLanguage.en ?? []).map((item) => [item.pos, item.count]),
    );
    expect(all.get('名詞')).toBe(3);
    expect(all.get('語氣助詞')).toBe(1);
    expect(all.get('動詞')).toBe(2);
    expect(all.get('感嘆詞')).toBe(21);
    expect(english.get('名詞')).toBe(1);
    expect(english.get('動詞')).toBe(1);
  });

  it('counts grammars, favorites, positions, recent entries and tags', async () => {
    await init();

    const entry = await createEntry({
      languageId: 'en',
      headword: 'tagged',
      readings: {},
      meanings: { cmn: ['有標籤的詞'] },
      pos: '名詞',
      tags: ['學習', '日常'],
    });
    await addFavorite(entry.id);
    await updateFavorite(entry.id, { tags: ['複習', '學習'] });
    await createGrammar({
      languageId: 'ja',
      title: 'ている形',
      structure: 'V + ている',
      explanation: '表示動作正在進行。',
      tags: ['N5', '學習'],
    });

    const data = await getDashboardData();
    expect(data.stats.entryCount).toBe(23);
    expect(data.stats.grammarCount).toBe(1);
    expect(data.stats.favoriteCount).toBe(1);

    const english = data.languageStats.find((item) => item.language.id === 'en');
    const japanese = data.languageStats.find((item) => item.language.id === 'ja');
    expect(english?.entryCount).toBe(2);
    expect(japanese?.grammarCount).toBe(1);

    expect(data.posByLanguage.all).toEqual([
      { pos: '感嘆詞', count: 21 },
      { pos: '名詞', count: 3 },
      { pos: '動詞', count: 1 },
      { pos: '形容詞', count: 1 },
      { pos: '語氣助詞', count: 1 },
    ]);
    expect(data.posByLanguage.en).toEqual([
      { pos: '名詞', count: 1 },
      { pos: '感嘆詞', count: 1 },
    ]);

    expect(data.recentEntries[0]?.id).toBe(entry.id);
    expect(data.recentEntries[0]?.headword).toBe('tagged');

    const tagCounts = new Map(data.tagCounts.map((item) => [item.tag, item.count]));
    expect(tagCounts.get('學習')).toBe(3);
    expect(tagCounts.get('日常')).toBe(1);
    expect(tagCounts.get('複習')).toBe(1);
    expect(tagCounts.get('N5')).toBe(1);
  });
});
