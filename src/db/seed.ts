import type { IDBPDatabase } from 'idb';
import { ETYMOLOGY_FIELD, TAGS_FIELD } from '../data/entryFields';
import { LANGUAGE_PARTICLE_POS } from '../data/posOptions';
import type { Concept, FieldTemplate, Language } from '../models/types';
import { buildEntryKey } from '../lib/normalize';
import { buildEntryRecord } from './records';
import { createDefaultSettings, type LinguaVaultDB } from './schema';
import type { NewEntryInput } from './records';

export type BuiltinEntrySeed = Omit<NewEntryInput, 'id'> & { id: string };

export interface SeedData {
  languages: Language[];
  fieldTemplates: FieldTemplate[];
  entries: BuiltinEntrySeed[];
  concepts: Concept[];
}

export type SeedLoader = () => Promise<SeedData>;

export const TIGER_CRAB_ENTRY_ID = 'builtin-tiger-crab-yue';
export const TIGER_CRAB_MIGRATION_KEY = 'migration:builtin-tiger-crab-yue';
export const TIGER_CRAB_TAGS_MIGRATION_KEY = 'migration:builtin-tiger-crab-tags';
export const PUK_GAAI_ENTRY_ID = 'builtin-puk-gaai-yue';
export const PUK_GAAI_MIGRATION_KEY = 'migration:builtin-puk-gaai-yue';
export const MANDARIN_LANGUAGE_ID = 'cmn';
export const MANDARIN_MIGRATION_KEY = 'migration:builtin-mandarin-cmn';

/** Fixed timestamp keeps built-in data deterministic across installs and exports. */
export const BUILTIN_TIMESTAMP = '2027-01-01T00:00:00.000Z';

/** Timestamp used by M2–M6 installs; migrated to BUILTIN_TIMESTAMP on startup. */
export const LEGACY_BUILTIN_TIMESTAMP = '2027-01-02T00:00:00.000Z';

function documentBase(): string {
  if (typeof document === 'undefined') return 'http://localhost/';
  try {
    const url = new URL(document.baseURI);
    url.hash = '';
    url.search = '';
    return url.href;
  } catch {
    return 'http://localhost/';
  }
}

async function fetchSeedFile<T>(file: string): Promise<T> {
  const url = new URL(`data/${file}`, documentBase());
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(
      `[LinguaVault] 無法載入內建資料 data/${file}（HTTP ${response.status}）。`,
    );
  }
  return (await response.json()) as T;
}

export async function loadSeedDataFromPublic(): Promise<SeedData> {
  const [languages, fieldTemplates, entries, concepts] = await Promise.all([
    fetchSeedFile<Language[]>('languages.json'),
    fetchSeedFile<FieldTemplate[]>('field-templates.json'),
    fetchSeedFile<BuiltinEntrySeed[]>('builtin-entries.json'),
    fetchSeedFile<Concept[]>('builtin-concepts.json'),
  ]);
  return { languages, fieldTemplates, entries, concepts };
}

export function validateSeedData(data: SeedData): void {
  const languageIds = new Set<string>();
  for (const language of data.languages) {
    if (!language.id) throw new Error('[LinguaVault] 內建語言缺少 id。');
    if (languageIds.has(language.id)) {
      throw new Error(`[LinguaVault] 內建語言 id 重複：${language.id}。`);
    }
    languageIds.add(language.id);
  }

  const templateIds = new Set<string>();
  for (const template of data.fieldTemplates) {
    if (templateIds.has(template.id)) {
      throw new Error(`[LinguaVault] 欄位模板 id 重複：${template.id}。`);
    }
    templateIds.add(template.id);
    if (!languageIds.has(template.languageId)) {
      throw new Error(`[LinguaVault] 欄位模板 ${template.id} 指向不存在的語言 ${template.languageId}。`);
    }
  }

  for (const language of data.languages) {
    if (!templateIds.has(language.fieldTemplateId)) {
      throw new Error(
        `[LinguaVault] 語言 ${language.id} 的欄位模板 ${language.fieldTemplateId} 不存在。`,
      );
    }
  }

  const entryIds = new Set<string>();
  const entryKeys = new Set<string>();
  for (const entry of data.entries) {
    if (!entry.id) throw new Error('[LinguaVault] 內建詞條缺少 id。');
    if (entryIds.has(entry.id)) {
      throw new Error(`[LinguaVault] 內建詞條 id 重複：${entry.id}。`);
    }
    if (!languageIds.has(entry.languageId)) {
      throw new Error(`[LinguaVault] 詞條 ${entry.id} 指向不存在的語言 ${entry.languageId}。`);
    }
    if (!entry.headword?.trim()) {
      throw new Error(`[LinguaVault] 詞條 ${entry.id} 缺少 headword。`);
    }
    const key = buildEntryKey({
      languageId: entry.languageId,
      headword: entry.headword,
      readings: entry.readings ?? {},
      pos: entry.pos,
      type: entry.type,
    });
    if (entryKeys.has(key)) {
      throw new Error(`[LinguaVault] 內建詞條唯一鍵重複：${entry.headword}（${entry.languageId}）。`);
    }
    entryKeys.add(key);
    entryIds.add(entry.id);
  }

  const entriesById = new Map(data.entries.map((entry) => [entry.id, entry]));
  const conceptIds = new Set<string>();
  for (const concept of data.concepts) {
    if (conceptIds.has(concept.id)) {
      throw new Error(`[LinguaVault] 概念 id 重複：${concept.id}。`);
    }
    conceptIds.add(concept.id);

    for (const entryId of concept.entryIds) {
      if (!entryIds.has(entryId)) {
        throw new Error(`[LinguaVault] 概念 ${concept.id} 指向不存在的詞條 ${entryId}。`);
      }
    }
    for (const [languageId, entryId] of Object.entries(concept.languageMap)) {
      if (!languageIds.has(languageId)) {
        throw new Error(`[LinguaVault] 概念 ${concept.id} 的 languageMap 指向不存在的語言 ${languageId}。`);
      }
      const entry = entriesById.get(entryId);
      if (!entry) {
        throw new Error(`[LinguaVault] 概念 ${concept.id} 的 languageMap 指向不存在的詞條 ${entryId}。`);
      }
      if (entry.languageId !== languageId) {
        throw new Error(
          `[LinguaVault] 概念 ${concept.id} 的 languageMap 語言不符：${languageId} → ${entryId}。`,
        );
      }
    }
  }
}

export async function writeBuiltinData(
  db: IDBPDatabase<LinguaVaultDB>,
  data: SeedData,
): Promise<void> {
  const transaction = db.transaction(
    ['languages', 'fieldTemplates', 'entries', 'concepts'],
    'readwrite',
  );
  const operations: Promise<unknown>[] = [];

  for (const language of data.languages) {
    operations.push(transaction.objectStore('languages').put(language));
  }
  for (const template of data.fieldTemplates) {
    operations.push(transaction.objectStore('fieldTemplates').put(template));
  }
  for (const seed of data.entries) {
    const record = buildEntryRecord(seed, {
      id: seed.id,
      source: 'builtin',
      createdAt: BUILTIN_TIMESTAMP,
      updatedAt: BUILTIN_TIMESTAMP,
    });
    operations.push(transaction.objectStore('entries').put(record));
  }
  for (const concept of data.concepts) {
    operations.push(transaction.objectStore('concepts').put(concept));
  }

  await Promise.all(operations);
  await transaction.done;
}

/**
 * Loads and writes the built-in data only when the database has no languages.
 * Reopening an existing database therefore never overwrites user edits.
 */
export async function ensureBuiltinData(
  db: IDBPDatabase<LinguaVaultDB>,
  loader: SeedLoader = loadSeedDataFromPublic,
): Promise<boolean> {
  const languageCount = await db.count('languages');
  if (languageCount > 0) return false;

  const data = await loader();
  validateSeedData(data);
  await writeBuiltinData(db, data);
  return true;
}

/**
 * Explicitly re-writes built-in languages, field templates, words and concepts.
 * Used by the future "restore built-in data" action; it does not delete user data.
 */
/**
 * Adds the new built-in tiger-crab example to existing installs exactly once.
 */
export async function migrateTigerCrabEntry(
  db: IDBPDatabase<LinguaVaultDB>,
  loader: SeedLoader = loadSeedDataFromPublic,
): Promise<boolean> {
  const marker = await db.get('settings', TIGER_CRAB_MIGRATION_KEY);
  if (marker) return false;

  const existing = await db.get('entries', TIGER_CRAB_ENTRY_ID);
  if (!existing) {
    const data = await loader();
    validateSeedData(data);
    const seed = data.entries.find((entry) => entry.id === TIGER_CRAB_ENTRY_ID);
    if (seed) {
      const entries = await db.getAll('entries');
      const key = buildEntryKey({
        languageId: seed.languageId,
        headword: seed.headword,
        readings: seed.readings ?? {},
        pos: seed.pos,
        type: seed.type,
      });
      const conflict = entries.find((entry) => entry.entryKey === key);
      if (!conflict) {
        await db.put(
          'entries',
          buildEntryRecord(seed, {
            id: seed.id,
            source: 'builtin',
            createdAt: BUILTIN_TIMESTAMP,
            updatedAt: BUILTIN_TIMESTAMP,
          }),
        );
      }
    }
  }

  await db.put('settings', createDefaultSettings(), TIGER_CRAB_MIGRATION_KEY);
  return true;
}

/**
 * Adds the built-in 仆街 example to existing installs exactly once.
 */
export async function migratePukGaaiEntry(
  db: IDBPDatabase<LinguaVaultDB>,
  loader: SeedLoader = loadSeedDataFromPublic,
): Promise<boolean> {
  const marker = await db.get('settings', PUK_GAAI_MIGRATION_KEY);
  if (marker) return false;

  const existing = await db.get('entries', PUK_GAAI_ENTRY_ID);
  if (!existing) {
    const data = await loader();
    validateSeedData(data);
    const seed = data.entries.find((entry) => entry.id === PUK_GAAI_ENTRY_ID);
    if (seed) {
      const entries = await db.getAll('entries');
      const key = buildEntryKey({
        languageId: seed.languageId,
        headword: seed.headword,
        readings: seed.readings ?? {},
        pos: seed.pos,
        type: seed.type,
      });
      const conflict = entries.find((entry) => entry.entryKey === key);
      if (!conflict) {
        await db.put(
          'entries',
          buildEntryRecord(seed, {
            id: seed.id,
            source: 'builtin',
            createdAt: BUILTIN_TIMESTAMP,
            updatedAt: BUILTIN_TIMESTAMP,
          }),
        );
      }
    }
  }

  await db.put('settings', createDefaultSettings(), PUK_GAAI_MIGRATION_KEY);
  return true;
}

/**
 * Adds the built-in tiger-crab tags to existing installs without overwriting
 * the entry fields the user may have edited.
 */
export async function migrateTigerCrabTags(
  db: IDBPDatabase<LinguaVaultDB>,
  loader: SeedLoader = loadSeedDataFromPublic,
): Promise<boolean> {
  const marker = await db.get('settings', TIGER_CRAB_TAGS_MIGRATION_KEY);
  if (marker) return false;

  const existing = await db.get('entries', TIGER_CRAB_ENTRY_ID);
  if (existing && existing.tags.length === 0) {
    const data = await loader();
    validateSeedData(data);
    const seed = data.entries.find((entry) => entry.id === TIGER_CRAB_ENTRY_ID);
    if (seed?.tags?.length) {
      await db.put('entries', { ...existing, tags: [...seed.tags] });
    }
  }

  await db.put('settings', createDefaultSettings(), TIGER_CRAB_TAGS_MIGRATION_KEY);
  return true;
}

function migrateMeaningCodes(meanings: Record<string, string[]>): {
  meanings: Record<string, string[]>;
  changed: boolean;
} {
  if (!('zh' in meanings)) return { meanings, changed: false };
  const next: Record<string, string[]> = {};
  for (const [code, values] of Object.entries(meanings)) {
    const target = code === 'zh' ? 'cmn' : code;
    next[target] = [...(next[target] ?? []), ...values];
  }
  return { meanings: next, changed: true };
}

/**
 * Adds the Mandarin language with the correct cmn code, its template and
 * greeting to older installs, and migrates legacy zh meaning keys.
 */
export async function migrateMandarinLanguage(
  db: IDBPDatabase<LinguaVaultDB>,
  loader: SeedLoader = loadSeedDataFromPublic,
): Promise<boolean> {
  const marker = await db.get('settings', MANDARIN_MIGRATION_KEY);
  if (marker) return false;

  const [language, template, entry, concept, legacyLanguage, legacyTemplate, entries] =
    await Promise.all([
      db.get('languages', MANDARIN_LANGUAGE_ID),
      db.get('fieldTemplates', MANDARIN_LANGUAGE_ID),
      db.get('entries', 'builtin-greeting-zh'),
      db.get('concepts', 'builtin-concept-greeting'),
      db.get('languages', 'zh'),
      db.get('fieldTemplates', 'zh'),
      db.getAll('entries'),
    ]);
  const conceptHasMandarin =
    concept?.entryIds.includes('builtin-greeting-zh') === true &&
    concept.languageMap[MANDARIN_LANGUAGE_ID] === 'builtin-greeting-zh';
  const needsEntryMigration = entries.some(
    (item) => item.languageId === 'zh' || 'zh' in item.meanings,
  );

  if (
    !language ||
    !template ||
    !entry ||
    !conceptHasMandarin ||
    legacyLanguage ||
    legacyTemplate ||
    needsEntryMigration
  ) {
    const data = await loader();
    validateSeedData(data);

    const seedLanguage = data.languages.find((item) => item.id === MANDARIN_LANGUAGE_ID);
    if (seedLanguage) await db.put('languages', seedLanguage);

    const seedTemplate = data.fieldTemplates.find(
      (item) => item.id === seedLanguage?.fieldTemplateId,
    );
    if (seedTemplate) await db.put('fieldTemplates', seedTemplate);

    for (const item of entries) {
      const nextLanguageId =
        item.languageId === 'zh' ? MANDARIN_LANGUAGE_ID : item.languageId;
      const { meanings, changed: meaningsChanged } = migrateMeaningCodes(item.meanings);
      if (nextLanguageId === item.languageId && !meaningsChanged) continue;
      await db.put(
        'entries',
        buildEntryRecord(
          {
            id: item.id,
            languageId: nextLanguageId,
            headword: item.headword,
            readings: item.readings,
            meanings,
            pos: item.pos,
            type: item.type,
            tone: item.tone,
            examples: item.examples,
            synonyms: item.synonyms,
            antonyms: item.antonyms,
            usage: item.usage,
            etymology: item.etymology,
            extended: item.extended,
            tags: item.tags,
          },
          {
            id: item.id,
            source: item.source,
            createdAt: item.createdAt,
            updatedAt: item.updatedAt,
          },
        ),
      );
    }

    if (!entry) {
      const seedEntry = data.entries.find((item) => item.id === 'builtin-greeting-zh');
      if (seedEntry) {
        const allEntries = await db.getAll('entries');
        const key = buildEntryKey({
          languageId: seedEntry.languageId,
          headword: seedEntry.headword,
          readings: seedEntry.readings ?? {},
          pos: seedEntry.pos,
          type: seedEntry.type,
        });
        const conflict = allEntries.find((item) => item.entryKey === key);
        if (!conflict) {
          await db.put(
            'entries',
            buildEntryRecord(seedEntry, {
              id: seedEntry.id,
              source: 'builtin',
              createdAt: BUILTIN_TIMESTAMP,
              updatedAt: BUILTIN_TIMESTAMP,
            }),
          );
        }
      }
    }

    if (concept) {
      const entryIds = [...concept.entryIds];
      if (!entryIds.includes('builtin-greeting-zh')) {
        const hakIndex = entryIds.indexOf('builtin-greeting-hak');
        if (hakIndex >= 0) entryIds.splice(hakIndex + 1, 0, 'builtin-greeting-zh');
        else entryIds.push('builtin-greeting-zh');
      }
      const languageMap = { ...concept.languageMap };
      delete languageMap.zh;
      languageMap[MANDARIN_LANGUAGE_ID] = 'builtin-greeting-zh';
      await db.put('concepts', { ...concept, entryIds, languageMap });
    }
  }

  await db.delete('languages', 'zh');
  await db.delete('fieldTemplates', 'zh');
  await db.put('settings', createDefaultSettings(), MANDARIN_MIGRATION_KEY);
  return true;
}

/**
 * Adds the shared etymology field to templates from older installs.
 * Field templates are built-in reference data and are not user editable.
 */
export async function migrateEntryEtymologyField(
  db: IDBPDatabase<LinguaVaultDB>,
): Promise<number> {
  const transaction = db.transaction('fieldTemplates', 'readwrite');
  const templates = await transaction.store.getAll();
  let updated = 0;
  for (const template of templates) {
    if (template.fields.some((field) => field.key === ETYMOLOGY_FIELD.key)) continue;
    const fields = [...template.fields];
    const tagsIndex = fields.findIndex((field) => field.key === 'tags');
    if (tagsIndex >= 0) fields.splice(tagsIndex, 0, { ...ETYMOLOGY_FIELD });
    else fields.push({ ...ETYMOLOGY_FIELD });
    await transaction.store.put({ ...template, fields });
    updated += 1;
  }
  await transaction.done;
  return updated;
}

/**
 * Adds the shared tags field to templates from installs that predate it.
 */
export async function migrateTagsField(
  db: IDBPDatabase<LinguaVaultDB>,
): Promise<number> {
  const transaction = db.transaction('fieldTemplates', 'readwrite');
  const templates = await transaction.store.getAll();
  let updated = 0;
  for (const template of templates) {
    if (template.fields.some((field) => field.key === TAGS_FIELD.key)) continue;
    await transaction.store.put({
      ...template,
      fields: [...template.fields, { ...TAGS_FIELD }],
    });
    updated += 1;
  }
  await transaction.done;
  return updated;
}

/**
 * Adds newer built-in POS options to templates from older installs.
 */
export async function migratePosOptions(
  db: IDBPDatabase<LinguaVaultDB>,
): Promise<number> {
  const transaction = db.transaction('fieldTemplates', 'readwrite');
  const templates = await transaction.store.getAll();
  let updated = 0;
  for (const template of templates) {
    const posIndex = template.fields.findIndex((field) => field.key === 'pos');
    if (posIndex < 0) continue;
    const pos = template.fields[posIndex];
    if (!pos) continue;
    const options = [...(pos.options ?? [])];
    if (options.includes(LANGUAGE_PARTICLE_POS)) continue;
    const particleIndex = options.indexOf('助詞');
    if (particleIndex >= 0) {
      options.splice(particleIndex + 1, 0, LANGUAGE_PARTICLE_POS);
    } else {
      const otherIndex = options.indexOf('其他');
      if (otherIndex >= 0) options.splice(otherIndex, 0, LANGUAGE_PARTICLE_POS);
      else options.push(LANGUAGE_PARTICLE_POS);
    }
    const fields = template.fields.map((field, index) =>
      index === posIndex ? { ...field, options } : field,
    );
    await transaction.store.put({ ...template, fields });
    updated += 1;
  }
  await transaction.done;
  return updated;
}

/**
 * Existing installs seeded built-in entries with a timestamp that can appear newer
 * than user-created entries. Refresh untouched built-in timestamps in place.
 */
export async function migrateLegacyBuiltinTimestamps(
  db: IDBPDatabase<LinguaVaultDB>,
): Promise<number> {
  const transaction = db.transaction('entries', 'readwrite');
  const builtins = await transaction.store.index('by-source').getAll('builtin');
  let migrated = 0;
  for (const entry of builtins) {
    if (
      entry.createdAt === LEGACY_BUILTIN_TIMESTAMP &&
      entry.updatedAt === LEGACY_BUILTIN_TIMESTAMP
    ) {
      await transaction.store.put({
        ...entry,
        createdAt: BUILTIN_TIMESTAMP,
        updatedAt: BUILTIN_TIMESTAMP,
      });
      migrated += 1;
    }
  }
  await transaction.done;
  return migrated;
}

export interface RestoreBuiltinResult {
  restoredEntries: number;
  skippedEntries: number;
}

export async function restoreBuiltinData(
  db: IDBPDatabase<LinguaVaultDB>,
  loader: SeedLoader = loadSeedDataFromPublic,
): Promise<RestoreBuiltinResult> {
  const data = await loader();
  validateSeedData(data);

  const existingEntries = await db.getAll('entries');
  const existingByKey = new Map(existingEntries.map((entry) => [entry.entryKey, entry]));
  const seedIdMap = new Map<string, string>();
  const finalLanguageById = new Map<string, string>();
  const entriesToWrite: BuiltinEntrySeed[] = [];
  let skippedEntries = 0;

  for (const seed of data.entries) {
    const key = buildEntryKey({
      languageId: seed.languageId,
      headword: seed.headword,
      readings: seed.readings ?? {},
      pos: seed.pos,
      type: seed.type,
    });
    const conflict = existingByKey.get(key);
    if (conflict && conflict.id !== seed.id) {
      seedIdMap.set(seed.id, conflict.id);
      finalLanguageById.set(conflict.id, conflict.languageId);
      skippedEntries += 1;
      continue;
    }
    seedIdMap.set(seed.id, seed.id);
    finalLanguageById.set(seed.id, seed.languageId);
    entriesToWrite.push(seed);
  }

  const concepts = data.concepts.map((concept) => {
    const entryIds = [
      ...new Set(
        concept.entryIds
          .map((id) => seedIdMap.get(id))
          .filter((id): id is string => Boolean(id)),
      ),
    ];
    const languageMap: Record<string, string> = {};
    for (const entryId of entryIds) {
      const languageId = finalLanguageById.get(entryId);
      if (languageId) languageMap[languageId] = entryId;
    }
    return { ...concept, entryIds, languageMap };
  });

  await writeBuiltinData(db, { ...data, entries: entriesToWrite, concepts });
  return { restoredEntries: entriesToWrite.length, skippedEntries };
}
