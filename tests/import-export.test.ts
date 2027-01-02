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
  createTag,
  deleteDatabase,
  deleteEntry,
  getConceptsForEntry,
  getDatabase,
  getEntry,
  getSettings,
  initializeDatabase,
  listConcepts,
  listEntries,
  putConcept,
  updateEntry,
  updateSettings,
  type BuiltinEntrySeed,
  type SeedData,
} from '../src/db';
import {
  applyImportBundle,
  buildExportBundle,
  buildLanguageEntriesExport,
  buildLanguageGrammarExport,
  clearAllData,
  clearUserData,
  exportDataBundle,
  getImportPreview,
  ImportValidationError,
  languageEntriesFileName,
  languageGrammarFileName,
  scopeEntriesImport,
  parseImportBundle,
  restoreBuiltinDictionary,
} from '../src/importExport';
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

describe('export', () => {
  it('exports the complete bundle and updates lastExportAt', async () => {
    await init();
    const entry = await createEntry({
      languageId: 'en',
      headword: 'export-test',
      readings: {},
      meanings: { cmn: ['匯出測試'] },
      etymology: '源自測試',
      tags: ['學習'],
    });
    await addFavorite(entry.id);
    await createGrammar({
      languageId: 'ja',
      title: 'ている形',
      structure: 'V + ている',
      explanation: '表示動作正在進行。',
    });
    await createTag({ name: '學習', color: '#ffffff', scope: 'entry' });

    const bundle = await exportDataBundle();

    expect(bundle.schemaVersion).toBe('1.0');
    expect(bundle.appVersion.length).toBeGreaterThan(0);
    expect(bundle.languages).toHaveLength(20);
    expect(bundle.fieldTemplates).toHaveLength(20);
    expect(bundle.entries).toHaveLength(23);
    expect(bundle.entries.find((item) => item.id === entry.id)?.etymology).toBe('源自測試');
    expect(bundle.grammars).toHaveLength(1);
    expect(bundle.favorites).toHaveLength(1);
    expect(bundle.concepts).toHaveLength(1);
    expect(bundle.tags).toHaveLength(1);
    expect(bundle.settings.lastExportAt).toBe(bundle.exportedAt);
    expect((await getSettings()).lastExportAt).toBe(bundle.exportedAt);
  });

  it('builds a bundle without changing the persisted export time', async () => {
    await init();
    const bundle = await buildExportBundle();
    expect(bundle.schemaVersion).toBe('1.0');
    expect((await getSettings()).lastExportAt).toBeNull();
  });
});

describe('import', () => {
  it('round-trips an exported bundle and skips duplicates on re-import', async () => {
    await init();
    const entry = await createEntry({
      languageId: 'en',
      headword: 'roundtrip',
      readings: {},
      meanings: { cmn: ['往返回歸'] },
      etymology: '往返語源',
    });
    await addFavorite(entry.id);
    await createGrammar({
      languageId: 'ja',
      title: 'ている形',
      structure: 'V + ている',
      explanation: '表示動作正在進行。',
    });
    await createTag({ name: '往返', color: '#ffffff', scope: 'entry' });

    const bundle = await exportDataBundle();
    await deleteDatabase();

    const preview = await getImportPreview(bundle, 'skip');
    expect(preview.entries.add).toBe(bundle.entries.length);
    expect(preview.grammars.add).toBe(bundle.grammars.length);
    expect(preview.favorites.add).toBe(bundle.favorites.length);
    expect(preview.tags.add).toBe(bundle.tags.length);

    const result = await applyImportBundle(bundle, 'skip');
    expect(result.settings).toBeDefined();

    const db = await getDatabase();
    expect(await db.count('entries')).toBe(bundle.entries.length);
    expect(await db.count('grammars')).toBe(bundle.grammars.length);
    expect(await db.count('favorites')).toBe(bundle.favorites.length);
    expect(await db.count('concepts')).toBe(bundle.concepts.length);
    expect(await db.count('tags')).toBe(bundle.tags.length);
    expect(await db.count('languages')).toBe(20);
    expect(await db.count('fieldTemplates')).toBe(20);
    expect((await getEntry(entry.id))?.etymology).toBe('往返語源');

    const second = await applyImportBundle(bundle, 'skip');
    expect(second.counts.entries.add).toBe(0);
    expect(second.counts.entries.skip).toBe(bundle.entries.length);
    expect(second.counts.grammars.add).toBe(0);
    expect(second.counts.grammars.skip).toBe(bundle.grammars.length);
    expect(await db.count('entries')).toBe(bundle.entries.length);
  });

  it('skips duplicates in skip mode and overwrites them in overwrite mode', async () => {
    await init();
    const entry = await createEntry({
      languageId: 'en',
      headword: 'override-test',
      readings: {},
      meanings: { cmn: ['原始意思'] },
      etymology: '原始語源',
    });
    const bundle = await exportDataBundle();
    await updateEntry(entry.id, { meanings: { cmn: ['本地修改'] }, etymology: '本地語源' });

    const skipped = await applyImportBundle(bundle, 'skip');
    expect(skipped.counts.entries.skip).toBe(bundle.entries.length);
    expect((await getEntry(entry.id))?.meanings.cmn).toEqual(['本地修改']);
    expect((await getEntry(entry.id))?.etymology).toBe('本地語源');

    const overwritten = await applyImportBundle(bundle, 'overwrite');
    expect(overwritten.counts.entries.overwrite).toBe(bundle.entries.length);
    expect((await getEntry(entry.id))?.meanings.cmn).toEqual(['原始意思']);
    expect((await getEntry(entry.id))?.etymology).toBe('原始語源');
  });

  it('keeps settings unchanged in add-only mode', async () => {
    await init();
    const bundle = await exportDataBundle();
    await updateSettings({ pageSize: 99 });

    const result = await applyImportBundle(bundle, 'add-only');
    expect(result.counts.settings).toBe('keep');
    expect(result.settings).toBeUndefined();
    expect((await getSettings()).pageSize).toBe(99);
  });

  it('maps legacy zh codes to cmn when importing an older bundle', async () => {
    await init();
    const bundle = await buildExportBundle();
    const legacy = JSON.parse(JSON.stringify(bundle)) as typeof bundle;
    for (const language of legacy.languages) {
      if (language.id === 'cmn') {
        language.id = 'zh';
        language.fieldTemplateId = 'zh';
      }
    }
    for (const template of legacy.fieldTemplates) {
      if (template.id === 'cmn') {
        template.id = 'zh';
        template.languageId = 'zh';
      }
    }
    for (const entry of legacy.entries) {
      if (entry.languageId === 'cmn') entry.languageId = 'zh';
      if (entry.meanings.cmn) {
        entry.meanings.zh = entry.meanings.cmn;
        delete entry.meanings.cmn;
      }
    }
    for (const grammar of legacy.grammars) {
      if (grammar.languageId === 'cmn') grammar.languageId = 'zh';
    }
    for (const favorite of legacy.favorites) {
      if (favorite.languageId === 'cmn') favorite.languageId = 'zh';
    }
    for (const concept of legacy.concepts) {
      if (concept.languageMap.cmn) {
        concept.languageMap.zh = concept.languageMap.cmn;
        delete concept.languageMap.cmn;
      }
    }

    const parsed = parseImportBundle(JSON.stringify(legacy));
    expect(parsed.languages.some((language) => language.id === 'cmn')).toBe(true);
    expect(parsed.languages.some((language) => language.id === 'zh')).toBe(false);
    const greeting = parsed.entries.find((entry) => entry.id === 'builtin-greeting-zh');
    expect(greeting?.languageId).toBe('cmn');
    expect(greeting?.meanings.cmn).toHaveLength(1);
    expect(greeting?.meanings.zh).toBeUndefined();
    expect(parsed.concepts[0]?.languageMap.cmn).toBe('builtin-greeting-zh');
  });

  it('validates JSON and schema versions', async () => {
    await init();
    const bundle = await buildExportBundle();
    const parsed = parseImportBundle(JSON.stringify(bundle));
    expect(parsed.schemaVersion).toBe('1.0');
    expect(parsed.entries).toHaveLength(bundle.entries.length);

    expect(() => parseImportBundle('{')).toThrow(ImportValidationError);
    expect(() =>
      parseImportBundle(JSON.stringify({ ...bundle, schemaVersion: '9.9' })),
    ).toThrow(ImportValidationError);
  });
});

describe('per-language export', () => {
  it('exports the selected language entries as an importable bundle', async () => {
    await init();
    const bundle = await buildLanguageEntriesExport('yue');

    expect(bundle.languages.map((language) => language.id)).toEqual(['yue']);
    expect(bundle.fieldTemplates.map((template) => template.id)).toEqual(['yue']);
    expect(bundle.entries.length).toBeGreaterThanOrEqual(3);
    expect(bundle.entries.every((entry) => entry.languageId === 'yue')).toBe(true);
    expect(bundle.grammars).toEqual([]);
    expect(bundle.favorites).toEqual([]);
    expect(bundle.entries.find((entry) => entry.id === 'builtin-tiger-crab-yue')?.tags).toEqual([
      '俗語',
      '口語',
      '語氣',
    ]);
    expect(() => parseImportBundle(JSON.stringify(bundle))).not.toThrow();
  });

  it('exports grammar for one language or all languages', async () => {
    await init();
    await createGrammar({
      languageId: 'yue',
      title: '都…啦',
      structure: 'V + 都 + V + 啦',
      explanation: '表示某種情況照樣發生。',
    });
    await createGrammar({
      languageId: 'ja',
      title: 'ている形',
      structure: 'V + ている',
      explanation: '表示動作正在進行。',
    });

    const yueBundle = await buildLanguageGrammarExport('yue');
    expect(yueBundle.languages.map((language) => language.id)).toEqual(['yue']);
    expect(yueBundle.fieldTemplates.map((template) => template.id)).toEqual(['yue']);
    expect(yueBundle.grammars).toHaveLength(1);
    expect(yueBundle.grammars[0]?.languageId).toBe('yue');
    expect(yueBundle.entries).toEqual([]);
    expect(() => parseImportBundle(JSON.stringify(yueBundle))).not.toThrow();

    const allBundle = await buildLanguageGrammarExport(null);
    expect(allBundle.grammars).toHaveLength(2);
    expect(allBundle.languages.map((language) => language.id)).toEqual(['ja', 'yue']);
    expect(allBundle.fieldTemplates.map((template) => template.id)).toEqual(['ja', 'yue']);
  });

  it('scopes an entries import to the selected language and current settings', async () => {
    await init();
    const bundle = await buildExportBundle();
    const settings = await getSettings();
    const scoped = scopeEntriesImport(bundle, 'yue', settings);

    expect(scoped.languages.map((language) => language.id)).toEqual(['yue']);
    expect(scoped.fieldTemplates.map((template) => template.id)).toEqual(['yue']);
    expect(scoped.entries.every((entry) => entry.languageId === 'yue')).toBe(true);
    expect(scoped.grammars).toEqual([]);
    expect(scoped.favorites).toEqual([]);
    expect(scoped.concepts).toEqual([]);
    expect(scoped.tags).toEqual([]);
    expect(scoped.settings).toBe(settings);
    expect(() => scopeEntriesImport(bundle, 'xx', settings)).toThrow();
  });

  it('builds per-language export filenames', () => {
    expect(languageEntriesFileName('yue', new Date(2027, 0, 2))).toBe(
      'linguavault-yue-entries-2027-01-02.json',
    );
    expect(languageGrammarFileName('yue', new Date(2027, 0, 2))).toBe(
      'linguavault-yue-grammar-2027-01-02.json',
    );
    expect(languageGrammarFileName(null, new Date(2027, 0, 2))).toBe(
      'linguavault-all-grammar-2027-01-02.json',
    );
  });
});

describe('clear and restore', () => {
  it('clears only user data and keeps built-in entries and concepts', async () => {
    await init();
    const entry = await createEntry({
      languageId: 'en',
      headword: 'user-entry',
      readings: {},
      meanings: { cmn: ['使用者詞條'] },
    });
    await addFavorite(entry.id);
    await createGrammar({
      languageId: 'ja',
      title: 'ている形',
      structure: 'V + ている',
      explanation: '表示動作正在進行。',
    });
    await putConcept({
      id: 'user-concept',
      label: '使用者概念',
      entryIds: [entry.id],
      languageMap: { en: entry.id },
    });
    await createTag({ name: '使用者標籤', color: '#ffffff', scope: 'entry' });
    await updateSettings({ lastExportAt: '2027-01-02T00:00:00.000Z' });

    const result = await clearUserData();
    expect(result.entries).toBe(1);
    expect(result.grammars).toBe(1);
    expect(result.favorites).toBe(1);
    expect(result.concepts).toBe(1);
    expect(result.tags).toBe(1);

    expect(await getEntry(entry.id)).toBeUndefined();
    expect(await getEntry('builtin-greeting-yue')).toBeDefined();
    expect(await listEntries()).toHaveLength(22);
    const concepts = await listConcepts();
    expect(concepts).toHaveLength(1);
    expect(concepts[0]?.id).toBe('builtin-concept-greeting');
    const db = await getDatabase();
    expect(await db.count('grammars')).toBe(0);
    expect(await db.count('favorites')).toBe(0);
    expect(await db.count('tags')).toBe(0);
    expect((await getSettings()).lastExportAt).toBeNull();
  });

  it('clears all records but keeps languages and templates, then restores built-ins', async () => {
    await init();
    const result = await clearAllData();
    expect(result.entries).toBe(22);
    expect(result.concepts).toBe(1);

    const db = await getDatabase();
    expect(await db.count('entries')).toBe(0);
    expect(await db.count('grammars')).toBe(0);
    expect(await db.count('favorites')).toBe(0);
    expect(await db.count('concepts')).toBe(0);
    expect(await db.count('tags')).toBe(0);
    expect(await db.count('languages')).toBe(20);
    expect(await db.count('fieldTemplates')).toBe(20);

    const restored = await restoreBuiltinDictionary(seedLoader);
    expect(restored.restoredEntries).toBe(22);
    expect(await db.count('entries')).toBe(22);
    expect(await db.count('concepts')).toBe(1);
  });

  it('keeps a conflicting user entry when restoring the built-in dictionary', async () => {
    await init();
    await deleteEntry('builtin-greeting-yue');

    const userEntry = await createEntry({
      languageId: 'yue',
      headword: '你好',
      readings: { yueping: 'nei5 hou2' },
      meanings: { cmn: ['你好（見面問候語）'], en: ['hello', 'hi'] },
      pos: '感嘆詞',
      type: '短語',
      tone: '5-2',
    });

    const restored = await restoreBuiltinDictionary(seedLoader);
    expect(restored.skippedEntries).toBe(1);
    expect(restored.restoredEntries).toBe(21);
    expect(await getEntry('builtin-greeting-yue')).toBeUndefined();
    expect((await getEntry(userEntry.id))?.headword).toBe('你好');
    expect(await listEntries()).toHaveLength(22);

    const concepts = await getConceptsForEntry(userEntry.id);
    expect(concepts.map((concept) => concept.id)).toContain('builtin-concept-greeting');
    const greeting = concepts.find((concept) => concept.id === 'builtin-concept-greeting');
    expect(greeting?.languageMap.yue).toBe(userEntry.id);
  });
});
