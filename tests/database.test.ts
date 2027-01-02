import 'fake-indexeddb/auto';
import { afterAll, afterEach, beforeEach, describe, expect, it } from 'vitest';
import languagesJson from '../public/data/languages.json';
import fieldTemplatesJson from '../public/data/field-templates.json';
import entriesJson from '../public/data/builtin-entries.json';
import conceptsJson from '../public/data/builtin-concepts.json';
import type { Concept, FieldTemplate, Language } from '../src/models/types';
import {
  addFavorite,
  closeDatabase,
  countEntries,
  countGrammars,
  createEntry,
  createGrammar,
  createTag,
  deleteDatabase,
  deleteEntry,
  deleteGrammar,
  DuplicateRecordError,
  getConceptsForEntry,
  getDatabase,
  getEntry,
  getFavorite,
  getSettings,
  initializeDatabase,
  BUILTIN_TIMESTAMP,
  LEGACY_BUILTIN_TIMESTAMP,
  migrateLegacyBuiltinTimestamps,
  TIGER_CRAB_ENTRY_ID,
  TIGER_CRAB_MIGRATION_KEY,
  TIGER_CRAB_TAGS_MIGRATION_KEY,
  PUK_GAAI_ENTRY_ID,
  PUK_GAAI_MIGRATION_KEY,
  MANDARIN_MIGRATION_KEY,
  listConcepts,
  listEntriesByLanguage,
  listFavorites,
  listFieldTemplates,
  listLanguages,
  listTags,
  removeFavorite,
  updateEntry,
  updateFavorite,
  updateGrammar,
  updateSettings,
  updateTag,
  getDataStats,
  type BuiltinEntrySeed,
  type SeedData,
} from '../src/db';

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

afterAll(async () => {
  await closeDatabase();
});

describe('database schema and seeding', () => {
  it('creates all stores and loads built-in data', async () => {
    await init();
    const db = await getDatabase();
    expect([...db.objectStoreNames].sort()).toEqual(
      [
        'concepts',
        'entries',
        'favorites',
        'fieldTemplates',
        'grammars',
        'languages',
        'settings',
        'tags',
      ].sort(),
    );

    expect(await db.count('languages')).toBe(20);
    expect(await db.count('fieldTemplates')).toBe(20);
    expect(await db.count('entries')).toBe(22);
    expect(await db.count('concepts')).toBe(1);
    expect(await db.count('grammars')).toBe(0);
    expect(await db.count('favorites')).toBe(0);

    const languages = await listLanguages();
    expect(languages[0]?.id).toBe('yue');
    expect(languages[19]?.id).toBe('la');
    expect(await listFieldTemplates()).toHaveLength(20);

    const settings = await getSettings();
    expect(settings.schemaVersion).toBe('1.0');
    expect(settings.theme).toBe('system');
    expect(settings.lastExportAt).toBeNull();

    const stats = await getDataStats();
    expect(stats.languageCount).toBe(20);
    expect(stats.enabledLanguageCount).toBe(20);
    expect(stats.entryCount).toBe(22);
    expect(stats.conceptCount).toBe(1);
  });

  it('does not seed or overwrite user edits on later opens', async () => {
    let loaderCalls = 0;
    const countingLoader = async () => {
      loaderCalls += 1;
      return seedData;
    };

    await initializeDatabase({ seedLoader: countingLoader });
    await createEntry({
      languageId: 'en',
      headword: 'persisted',
      readings: {},
      meanings: { cmn: ['持久'] },
    });
    expect(await countEntries()).toBe(23);
    expect(loaderCalls).toBe(1);

    await closeDatabase();
    await initializeDatabase({ seedLoader: countingLoader });

    expect(loaderCalls).toBe(1);
    expect(await countEntries()).toBe(23);
    expect(await listEntriesByLanguage('en')).toEqual(
      expect.arrayContaining([expect.objectContaining({ headword: 'persisted' })]),
    );
  });

  it('adds the tiger-crab entry to older installs once', async () => {
    await init();
    const db = await getDatabase();
    await db.delete('entries', TIGER_CRAB_ENTRY_ID);
    await db.delete('settings', TIGER_CRAB_MIGRATION_KEY);
    await closeDatabase();
    await initializeDatabase({ seedLoader });

    expect(await getEntry(TIGER_CRAB_ENTRY_ID)).toBeDefined();
  });

  it('does not re-add a deleted tiger-crab entry after migration', async () => {
    await init();
    const db = await getDatabase();
    await db.delete('entries', TIGER_CRAB_ENTRY_ID);
    await closeDatabase();
    await initializeDatabase({ seedLoader });

    expect(await getEntry(TIGER_CRAB_ENTRY_ID)).toBeUndefined();
  });

  it('adds the Mandarin language and greeting to older installs', async () => {
    await init();
    const db = await getDatabase();
    await db.delete('languages', 'cmn');
    await db.delete('fieldTemplates', 'cmn');
    await db.delete('entries', 'builtin-greeting-zh');
    await db.delete('settings', MANDARIN_MIGRATION_KEY);
    const concept = await db.get('concepts', 'builtin-concept-greeting');
    if (concept) {
      const languageMap = { ...concept.languageMap };
      delete languageMap.cmn;
      await db.put('concepts', {
        ...concept,
        entryIds: concept.entryIds.filter((id) => id !== 'builtin-greeting-zh'),
        languageMap,
      });
    }
    await closeDatabase();
    const reopened = await initializeDatabase({ seedLoader });

    expect(await reopened.count('languages')).toBe(20);
    expect(await getEntry('builtin-greeting-zh')).toBeDefined();
    const restoredConcept = await reopened.get('concepts', 'builtin-concept-greeting');
    expect(restoredConcept?.entryIds).toContain('builtin-greeting-zh');
    expect(restoredConcept?.languageMap.cmn).toBe('builtin-greeting-zh');
  });

  it('migrates legacy zh Mandarin codes to cmn', async () => {
    await init();
    const db = await getDatabase();
    const language = await db.get('languages', 'cmn');
    const template = await db.get('fieldTemplates', 'cmn');
    const greeting = await db.get('entries', 'builtin-greeting-zh');
    if (!language || !template || !greeting) return;

    await db.delete('languages', 'cmn');
    await db.delete('fieldTemplates', 'cmn');
    await db.put('languages', { ...language, id: 'zh', fieldTemplateId: 'zh' });
    await db.put('fieldTemplates', { ...template, id: 'zh', languageId: 'zh' });
    await db.put('entries', {
      ...greeting,
      languageId: 'zh',
      meanings: { zh: greeting.meanings.cmn ?? [] },
    });
    const concept = await db.get('concepts', 'builtin-concept-greeting');
    if (concept) {
      const languageMap = { ...concept.languageMap };
      delete languageMap.cmn;
      languageMap.zh = 'builtin-greeting-zh';
      await db.put('concepts', { ...concept, languageMap });
    }
    await db.delete('settings', MANDARIN_MIGRATION_KEY);
    await closeDatabase();
    const reopened = await initializeDatabase({ seedLoader });

    expect(await reopened.get('languages', 'cmn')).toBeDefined();
    expect(await reopened.get('languages', 'zh')).toBeUndefined();
    expect(await reopened.get('fieldTemplates', 'cmn')).toBeDefined();
    const migratedGreeting = await getEntry('builtin-greeting-zh');
    expect(migratedGreeting?.languageId).toBe('cmn');
    expect(migratedGreeting?.meanings.cmn).toHaveLength(1);
    expect(migratedGreeting?.meanings.zh).toBeUndefined();
    const restoredConcept = await reopened.get('concepts', 'builtin-concept-greeting');
    expect(restoredConcept?.languageMap.cmn).toBe('builtin-greeting-zh');
    expect(restoredConcept?.languageMap.zh).toBeUndefined();
  });

  it('adds the 仆街 entry to older installs once', async () => {
    await init();
    const db = await getDatabase();
    await db.delete('entries', PUK_GAAI_ENTRY_ID);
    await db.delete('settings', PUK_GAAI_MIGRATION_KEY);
    await closeDatabase();
    await initializeDatabase({ seedLoader });

    expect(await getEntry(PUK_GAAI_ENTRY_ID)).toBeDefined();
  });

  it('adds tags to an existing tiger-crab entry without overwriting user edits', async () => {
    await init();
    const db = await getDatabase();
    const tiger = await db.get('entries', TIGER_CRAB_ENTRY_ID);
    expect(tiger).toBeDefined();
    if (!tiger) return;

    await db.put('entries', { ...tiger, tags: [], etymology: '使用者修改的語源' });
    await db.delete('settings', TIGER_CRAB_TAGS_MIGRATION_KEY);
    await closeDatabase();
    await initializeDatabase({ seedLoader });

    const migrated = await getEntry(TIGER_CRAB_ENTRY_ID);
    expect(migrated?.tags).toEqual(['俗語', '口語', '語氣']);
    expect(migrated?.etymology).toBe('使用者修改的語源');
  });

  it('migrates legacy built-in timestamps without touching edited built-ins', async () => {
    await init();
    const db = await getDatabase();

    const yue = await db.get('entries', 'builtin-greeting-yue');
    expect(yue).toBeDefined();
    if (!yue) return;
    await db.put('entries', {
      ...yue,
      createdAt: LEGACY_BUILTIN_TIMESTAMP,
      updatedAt: LEGACY_BUILTIN_TIMESTAMP,
    });

    const edited = await db.get('entries', 'builtin-greeting-en');
    expect(edited).toBeDefined();
    if (edited) {
      await db.put('entries', {
        ...edited,
        createdAt: LEGACY_BUILTIN_TIMESTAMP,
        updatedAt: '2027-01-02T01:00:00.000Z',
      });
    }

    expect(await migrateLegacyBuiltinTimestamps(db)).toBe(1);
    expect((await db.get('entries', 'builtin-greeting-yue'))?.createdAt).toBe(BUILTIN_TIMESTAMP);
    expect((await db.get('entries', 'builtin-greeting-yue'))?.updatedAt).toBe(BUILTIN_TIMESTAMP);
    expect((await db.get('entries', 'builtin-greeting-en'))?.createdAt).toBe(LEGACY_BUILTIN_TIMESTAMP);
  });

  it('adds the etymology field to templates from older installs', async () => {
    await init();
    const db = await getDatabase();
    const yueTemplate = await db.get('fieldTemplates', 'yue');
    expect(yueTemplate).toBeDefined();
    if (!yueTemplate) return;

    await db.put('fieldTemplates', {
      ...yueTemplate,
      fields: yueTemplate.fields.filter((field) => field.key !== 'etymology'),
    });
    await closeDatabase();
    await initializeDatabase({ seedLoader });

    const migrated = (await listFieldTemplates()).find((template) => template.id === 'yue');
    expect(migrated?.fields.some((field) => field.key === 'etymology')).toBe(true);
    const fields = migrated?.fields ?? [];
    expect(fields.findIndex((field) => field.key === 'etymology')).toBeLessThan(
      fields.findIndex((field) => field.key === 'tags'),
    );
  });

  it('adds the tags field to templates from older installs', async () => {
    await init();
    const db = await getDatabase();
    const yueTemplate = await db.get('fieldTemplates', 'yue');
    expect(yueTemplate).toBeDefined();
    if (!yueTemplate) return;

    await db.put('fieldTemplates', {
      ...yueTemplate,
      fields: yueTemplate.fields.filter((field) => field.key !== 'tags'),
    });
    await closeDatabase();
    await initializeDatabase({ seedLoader });

    const migrated = (await listFieldTemplates()).find((template) => template.id === 'yue');
    expect(migrated?.fields.some((field) => field.key === 'tags')).toBe(true);
    const fields = migrated?.fields ?? [];
    expect(fields.findIndex((field) => field.key === 'etymology')).toBeLessThan(
      fields.findIndex((field) => field.key === 'tags'),
    );
  });

  it('adds the 語氣助詞 option to templates from older installs', async () => {
    await init();
    const db = await getDatabase();
    const yueTemplate = await db.get('fieldTemplates', 'yue');
    expect(yueTemplate).toBeDefined();
    if (!yueTemplate) return;

    await db.put('fieldTemplates', {
      ...yueTemplate,
      fields: yueTemplate.fields.map((field) =>
        field.key === 'pos'
          ? { ...field, options: (field.options ?? []).filter((option) => option !== '語氣助詞') }
          : field,
      ),
    });
    await closeDatabase();
    await initializeDatabase({ seedLoader });

    const migrated = (await listFieldTemplates()).find((template) => template.id === 'yue');
    const pos = migrated?.fields.find((field) => field.key === 'pos');
    expect(pos?.options).toContain('語氣助詞');
    expect(pos?.options?.indexOf('語氣助詞')).toBe((pos?.options?.indexOf('助詞') ?? -1) + 1);
  });

  it('shares one initialization promise for concurrent callers', async () => {
    let loaderCalls = 0;
    const countingLoader = async () => {
      loaderCalls += 1;
      await Promise.resolve();
      return seedData;
    };

    await Promise.all([
      initializeDatabase({ seedLoader: countingLoader }),
      initializeDatabase({ seedLoader: countingLoader }),
    ]);
    expect(loaderCalls).toBe(1);
  });
});

describe('entries', () => {
  it('derives normalized fields and supports create, update and delete', async () => {
    await init();

    const created = await createEntry({
      languageId: 'en',
      headword: '  Test   Word ',
      readings: {},
      meanings: { cmn: ['測試'] },
    });

    expect(created.headwordNormalized).toBe('test word');
    expect(created.entryKey).toBe('en|test word|[]||');
    expect(created.source).toBe('manual');
    expect(created.id).toBeTruthy();

    const updated = await updateEntry(created.id, { headword: 'Test Word 2', usage: '用法' });
    expect(updated.headwordNormalized).toBe('test word 2');
    expect(updated.entryKey).toBe('en|test word 2|[]||');
    expect(updated.usage).toBe('用法');
    expect(updated.createdAt).toBe(created.createdAt);

    expect((await getEntry(created.id))?.headword).toBe('Test Word 2');
    expect(await listEntriesByLanguage('en')).toEqual(
      expect.arrayContaining([expect.objectContaining({ id: created.id })]),
    );

    expect(await deleteEntry(created.id)).toBe(true);
    expect(await getEntry(created.id)).toBeUndefined();
    expect(await deleteEntry(created.id)).toBe(false);
  });

  it('rejects duplicate entries through the unique key index', async () => {
    await init();

    await expect(
      createEntry({
        languageId: 'en',
        headword: 'HELLO',
        readings: { ipa: 'həˈloʊ' },
        meanings: { cmn: ['重複'] },
        pos: '感嘆詞',
        type: '詞',
      }),
    ).rejects.toBeInstanceOf(DuplicateRecordError);
  });

  it('removes favorites and concept references when an entry is deleted', async () => {
    await init();

    const entry = (await listEntriesByLanguage('en')).find(
      (item) => item.id === 'builtin-greeting-en',
    );
    expect(entry).toBeDefined();
    if (!entry) return;

    await addFavorite(entry.id);
    expect(await getFavorite(entry.id)).toBeDefined();

    const before = (await listConcepts()).find((concept) => concept.id === 'builtin-concept-greeting');
    expect(before?.entryIds).toContain(entry.id);

    await deleteEntry(entry.id);

    expect(await getFavorite(entry.id)).toBeUndefined();
    const after = (await listConcepts()).find((concept) => concept.id === 'builtin-concept-greeting');
    expect(after?.entryIds).not.toContain(entry.id);
    expect(after?.languageMap.en).toBeUndefined();
  });
});

describe('grammars', () => {
  it('derives the grammar key and rejects duplicates', async () => {
    await init();

    const grammar = await createGrammar({
      languageId: 'ja',
      title: 'ている形',
      structure: 'V + ている',
      explanation: '表示動作正在進行。',
    });
    expect(grammar.grammarKey).toBe('ja|ている形|v + ている');
    expect(grammar.title).toBe('ている形');

    await expect(
      createGrammar({
        languageId: 'ja',
        title: 'ている形',
        structure: 'V + ている',
        explanation: '重複',
      }),
    ).rejects.toBeInstanceOf(DuplicateRecordError);

    const updated = await updateGrammar(grammar.id, { explanation: '更新後的解釋。' });
    expect(updated.explanation).toBe('更新後的解釋。');
    expect(updated.grammarKey).toBe(grammar.grammarKey);
    expect(await countGrammars()).toBe(1);

    expect(await deleteGrammar(grammar.id)).toBe(true);
    expect(await deleteGrammar(grammar.id)).toBe(false);
  });
});

describe('favorites, tags and settings', () => {
  it('adds, updates, lists and removes favorites', async () => {
    await init();
    const entries = await listEntriesByLanguage('yue');
    const entry = entries[0];
    expect(entry).toBeDefined();
    if (!entry) return;

    const favorite = await addFavorite(entry.id);
    expect(favorite.languageId).toBe('yue');
    expect(await addFavorite(entry.id)).toEqual(favorite);
    expect(await listFavorites()).toHaveLength(1);

    const updated = await updateFavorite(entry.id, { note: '常用', tags: ['問候'] });
    expect(updated.note).toBe('常用');
    expect(updated.tags).toEqual(['問候']);
    expect(await removeFavorite(entry.id)).toBe(true);
    expect(await removeFavorite(entry.id)).toBe(false);
    expect(await getFavorite(entry.id)).toBeUndefined();
  });

  it('enforces unique normalized tag names', async () => {
    await init();

    const tag = await createTag({ name: ' 問候 ', color: '#ffffff', scope: 'entry' });
    expect(tag.nameNormalized).toBe('問候');

    await expect(
      createTag({ name: '問候', color: '#000000', scope: 'grammar' }),
    ).rejects.toBeInstanceOf(DuplicateRecordError);

    const renamed = await updateTag(tag.id, { name: '招呼' });
    expect(renamed.nameNormalized).toBe('招呼');
    expect(await listTags()).toHaveLength(1);
  });

  it('persists settings updates', async () => {
    await init();
    const timestamp = '2027-01-02T03:00:00.000Z';
    const updated = await updateSettings({ pageSize: 50, lastExportAt: timestamp });
    expect(updated.pageSize).toBe(50);
    expect(updated.lastExportAt).toBe(timestamp);

    const stored = await getSettings();
    expect(stored.pageSize).toBe(50);
    expect(stored.schemaVersion).toBe('1.0');
  });

  it('finds concepts that reference an entry', async () => {
    await init();
    const concepts = await getConceptsForEntry('builtin-greeting-yue');
    expect(concepts.map((concept) => concept.label)).toContain('問候');
  });
});
