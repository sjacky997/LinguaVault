import type { IDBPTransaction } from 'idb';
import { getDatabase } from '../db/connection';
import { buildEntryRecord, buildGrammarRecord, buildTagRecord } from '../db/records';
import {
  createDefaultSettings,
  SETTINGS_KEY,
  type LinguaVaultDB,
} from '../db/schema';
import type {
  Concept,
  Entry,
  ExportBundle,
  Favorite,
  FieldTemplate,
  Grammar,
  Language,
  Settings,
  Tag,
} from '../models/types';

export type ImportMode = 'skip' | 'overwrite' | 'add-only';

export const IMPORT_MODES: {
  value: ImportMode;
  label: string;
  description: string;
}[] = [
  {
    value: 'skip',
    label: '跳過重複（預設）',
    description:
      '詞條與語法點遇到重複唯一鍵時保留本機資料；缺少的資料會補上，設定與語言模板會從備份還原。',
  },
  {
    value: 'overwrite',
    label: '覆蓋重複',
    description:
      '詞條與語法點遇到重複唯一鍵時以備份資料取代；會保留本機 id 與建立時間，並還原設定。',
  },
  {
    value: 'add-only',
    label: '僅新增不覆蓋',
    description:
      '只加入本機沒有的資料；不更新既有的語言、模板、設定或其他記錄。',
  },
];

export interface ActionCounts {
  add: number;
  skip: number;
  overwrite: number;
}

export interface UpsertCounts {
  add: number;
  update: number;
  skip: number;
}

export interface ImportCounts {
  entries: ActionCounts;
  grammars: ActionCounts;
  favorites: ActionCounts;
  concepts: ActionCounts;
  tags: ActionCounts;
  languages: UpsertCounts;
  fieldTemplates: UpsertCounts;
  settings: 'restore' | 'keep';
}

export interface ImportResult {
  counts: ImportCounts;
  settings?: Settings;
}

interface ImportContext {
  languages: Language[];
  fieldTemplates: FieldTemplate[];
  entries: Entry[];
  grammars: Grammar[];
  favorites: Favorite[];
  concepts: Concept[];
  tags: Tag[];
  settings: Settings;
}

interface ImportPlan {
  counts: ImportCounts;
  languages: Language[];
  fieldTemplates: FieldTemplate[];
  entries: Entry[];
  grammars: Grammar[];
  favorites: Favorite[];
  concepts: Concept[];
  tags: Tag[];
  settings?: Settings;
}

type ImportTransaction<Mode extends 'readonly' | 'readwrite'> = IDBPTransaction<
  LinguaVaultDB,
  ImportStore[],
  Mode
>;

const ALL_STORES = [
  'languages',
  'fieldTemplates',
  'entries',
  'grammars',
  'favorites',
  'concepts',
  'tags',
  'settings',
] as const;

type ImportStore = (typeof ALL_STORES)[number];

function emptyActionCounts(): ActionCounts {
  return { add: 0, skip: 0, overwrite: 0 };
}

function emptyUpsertCounts(): UpsertCounts {
  return { add: 0, update: 0, skip: 0 };
}

function rebuildEntry(imported: Entry, id: string, createdAt: string, updatedAt: string): Entry {
  return buildEntryRecord(
    {
      languageId: imported.languageId,
      headword: imported.headword,
      readings: imported.readings,
      meanings: imported.meanings,
      pos: imported.pos,
      type: imported.type,
      tone: imported.tone,
      examples: imported.examples,
      synonyms: imported.synonyms,
      antonyms: imported.antonyms,
      usage: imported.usage,
      etymology: imported.etymology,
      extended: imported.extended,
      tags: imported.tags,
    },
    { id, source: imported.source, createdAt, updatedAt },
  );
}

function rebuildGrammar(
  imported: Grammar,
  id: string,
  createdAt: string,
  updatedAt: string,
): Grammar {
  return buildGrammarRecord(
    {
      languageId: imported.languageId,
      title: imported.title,
      structure: imported.structure,
      explanation: imported.explanation,
      examples: imported.examples,
      tags: imported.tags,
    },
    { id, createdAt, updatedAt },
  );
}

async function readImportContext<Mode extends 'readonly' | 'readwrite'>(
  transaction: ImportTransaction<Mode>,
): Promise<ImportContext> {
  const [languages, fieldTemplates, entries, grammars, favorites, concepts, tags, storedSettings] =
    await Promise.all([
      transaction.objectStore('languages').getAll(),
      transaction.objectStore('fieldTemplates').getAll(),
      transaction.objectStore('entries').getAll(),
      transaction.objectStore('grammars').getAll(),
      transaction.objectStore('favorites').getAll(),
      transaction.objectStore('concepts').getAll(),
      transaction.objectStore('tags').getAll(),
      transaction.objectStore('settings').get(SETTINGS_KEY),
    ]);
  return {
    languages,
    fieldTemplates,
    entries,
    grammars,
    favorites,
    concepts,
    tags,
    settings: storedSettings ?? createDefaultSettings(),
  };
}

function prepareImport(
  bundle: ExportBundle,
  mode: ImportMode,
  context: ImportContext,
): ImportPlan {
  const counts: ImportCounts = {
    entries: emptyActionCounts(),
    grammars: emptyActionCounts(),
    favorites: emptyActionCounts(),
    concepts: emptyActionCounts(),
    tags: emptyActionCounts(),
    languages: emptyUpsertCounts(),
    fieldTemplates: emptyUpsertCounts(),
    settings: mode === 'add-only' ? 'keep' : 'restore',
  };

  const languages = bundle.languages;
  const fieldTemplates = bundle.fieldTemplates;

  // Languages and field templates.
  const existingLanguageIds = new Set(context.languages.map((language) => language.id));
  const languagesToPut: Language[] = [];
  for (const language of languages) {
    if (existingLanguageIds.has(language.id)) {
      if (mode === 'add-only') {
        counts.languages.skip += 1;
      } else {
        languagesToPut.push(language);
        counts.languages.update += 1;
      }
    } else {
      languagesToPut.push(language);
      counts.languages.add += 1;
    }
  }

  const existingTemplateIds = new Set(context.fieldTemplates.map((template) => template.id));
  const templatesToPut: FieldTemplate[] = [];
  for (const template of fieldTemplates) {
    if (existingTemplateIds.has(template.id)) {
      if (mode === 'add-only') {
        counts.fieldTemplates.skip += 1;
      } else {
        templatesToPut.push(template);
        counts.fieldTemplates.update += 1;
      }
    } else {
      templatesToPut.push(template);
      counts.fieldTemplates.add += 1;
    }
  }

  // Entries.
  const entryById = new Map(context.entries.map((entry) => [entry.id, entry]));
  const entryByKeyId = new Map(context.entries.map((entry) => [entry.entryKey, entry.id]));
  const entryIdMap = new Map<string, string>();
  const processedEntryKeys = new Map<string, string>();
  const entriesToPut: Entry[] = [];

  for (const imported of bundle.entries) {
    const key = imported.entryKey;
    const processedTarget = processedEntryKeys.get(key);
    if (processedTarget) {
      entryIdMap.set(imported.id, processedTarget);
      counts.entries.skip += 1;
      continue;
    }

    const keyTargetId = entryByKeyId.get(key);
    const idTarget = entryById.get(imported.id);

    if (keyTargetId) {
      const target = entryById.get(keyTargetId);
      if (target && mode === 'overwrite') {
        const finalEntry = rebuildEntry(
          imported,
          target.id,
          target.createdAt,
          imported.updatedAt,
        );
        entriesToPut.push(finalEntry);
        entryById.set(finalEntry.id, finalEntry);
        counts.entries.overwrite += 1;
        entryIdMap.set(imported.id, finalEntry.id);
        processedEntryKeys.set(key, finalEntry.id);
      } else {
        entryIdMap.set(imported.id, keyTargetId);
        counts.entries.skip += 1;
        processedEntryKeys.set(key, keyTargetId);
      }
      continue;
    }

    if (idTarget) {
      if (mode === 'overwrite') {
        const finalEntry = rebuildEntry(
          imported,
          idTarget.id,
          idTarget.createdAt,
          imported.updatedAt,
        );
        entriesToPut.push(finalEntry);
        entryById.set(finalEntry.id, finalEntry);
        if (idTarget.entryKey !== finalEntry.entryKey) {
          entryByKeyId.delete(idTarget.entryKey);
          entryByKeyId.set(finalEntry.entryKey, finalEntry.id);
        }
        counts.entries.overwrite += 1;
        entryIdMap.set(imported.id, finalEntry.id);
        processedEntryKeys.set(key, finalEntry.id);
      } else {
        entryIdMap.set(imported.id, imported.id);
        counts.entries.skip += 1;
        processedEntryKeys.set(key, imported.id);
      }
      continue;
    }

    entriesToPut.push(imported);
    entryById.set(imported.id, imported);
    entryByKeyId.set(key, imported.id);
    counts.entries.add += 1;
    entryIdMap.set(imported.id, imported.id);
    processedEntryKeys.set(key, imported.id);
  }

  // Grammars.
  const grammarById = new Map(context.grammars.map((grammar) => [grammar.id, grammar]));
  const grammarByKeyId = new Map(
    context.grammars.map((grammar) => [grammar.grammarKey, grammar.id]),
  );
  const processedGrammarKeys = new Map<string, string>();
  const grammarsToPut: Grammar[] = [];

  for (const imported of bundle.grammars) {
    const key = imported.grammarKey;
    const processedTarget = processedGrammarKeys.get(key);
    if (processedTarget) {
      counts.grammars.skip += 1;
      continue;
    }

    const keyTargetId = grammarByKeyId.get(key);
    const idTarget = grammarById.get(imported.id);

    if (keyTargetId) {
      const target = grammarById.get(keyTargetId);
      if (target && mode === 'overwrite') {
        const finalGrammar = rebuildGrammar(
          imported,
          target.id,
          target.createdAt,
          imported.updatedAt,
        );
        grammarsToPut.push(finalGrammar);
        grammarById.set(finalGrammar.id, finalGrammar);
        counts.grammars.overwrite += 1;
        processedGrammarKeys.set(key, finalGrammar.id);
      } else {
        counts.grammars.skip += 1;
        processedGrammarKeys.set(key, keyTargetId);
      }
      continue;
    }

    if (idTarget) {
      if (mode === 'overwrite') {
        const finalGrammar = rebuildGrammar(
          imported,
          idTarget.id,
          idTarget.createdAt,
          imported.updatedAt,
        );
        grammarsToPut.push(finalGrammar);
        grammarById.set(finalGrammar.id, finalGrammar);
        if (idTarget.grammarKey !== finalGrammar.grammarKey) {
          grammarByKeyId.delete(idTarget.grammarKey);
          grammarByKeyId.set(finalGrammar.grammarKey, finalGrammar.id);
        }
        counts.grammars.overwrite += 1;
        processedGrammarKeys.set(key, finalGrammar.id);
      } else {
        counts.grammars.skip += 1;
        processedGrammarKeys.set(key, imported.id);
      }
      continue;
    }

    grammarsToPut.push(imported);
    grammarById.set(imported.id, imported);
    grammarByKeyId.set(key, imported.id);
    counts.grammars.add += 1;
    processedGrammarKeys.set(key, imported.id);
  }

  // Favorites.
  const favoritesByEntryId = new Map(
    context.favorites.map((favorite) => [favorite.entryId, favorite]),
  );
  const processedFavoriteTargets = new Set<string>();
  const favoritesToPut: Favorite[] = [];

  for (const imported of bundle.favorites) {
    const mappedEntryId =
      entryIdMap.get(imported.entryId) ??
      (entryById.has(imported.entryId) ? imported.entryId : undefined);
    if (!mappedEntryId) {
      counts.favorites.skip += 1;
      continue;
    }
    const targetEntry = entryById.get(mappedEntryId);
    if (!targetEntry) {
      counts.favorites.skip += 1;
      continue;
    }
    if (processedFavoriteTargets.has(mappedEntryId)) {
      counts.favorites.skip += 1;
      continue;
    }
    processedFavoriteTargets.add(mappedEntryId);

    const existing = favoritesByEntryId.get(mappedEntryId);
    if (existing) {
      if (mode === 'overwrite') {
        const finalFavorite: Favorite = {
          ...imported,
          entryId: mappedEntryId,
          languageId: targetEntry.languageId,
        };
        favoritesToPut.push(finalFavorite);
        favoritesByEntryId.set(mappedEntryId, finalFavorite);
        counts.favorites.overwrite += 1;
      } else {
        counts.favorites.skip += 1;
      }
    } else {
      const finalFavorite: Favorite = {
        ...imported,
        entryId: mappedEntryId,
        languageId: targetEntry.languageId,
      };
      favoritesToPut.push(finalFavorite);
      favoritesByEntryId.set(mappedEntryId, finalFavorite);
      counts.favorites.add += 1;
    }
  }

  // Concepts.
  const conceptsById = new Map(context.concepts.map((concept) => [concept.id, concept]));
  const conceptsToPut: Concept[] = [];

  for (const imported of bundle.concepts) {
    const mappedEntryIds: string[] = [];
    const seenIds = new Set<string>();
    for (const entryId of imported.entryIds) {
      const mappedId =
        entryIdMap.get(entryId) ?? (entryById.has(entryId) ? entryId : undefined);
      if (!mappedId || seenIds.has(mappedId) || !entryById.has(mappedId)) continue;
      seenIds.add(mappedId);
      mappedEntryIds.push(mappedId);
    }
    if (mappedEntryIds.length === 0) {
      counts.concepts.skip += 1;
      continue;
    }
    const languageMap: Record<string, string> = {};
    for (const entryId of mappedEntryIds) {
      const entry = entryById.get(entryId);
      if (entry) languageMap[entry.languageId] = entry.id;
    }
    const finalConcept: Concept = {
      ...imported,
      entryIds: mappedEntryIds,
      languageMap,
    };
    const existing = conceptsById.get(imported.id);
    if (existing) {
      if (mode === 'overwrite') {
        conceptsToPut.push(finalConcept);
        conceptsById.set(finalConcept.id, finalConcept);
        counts.concepts.overwrite += 1;
      } else {
        counts.concepts.skip += 1;
      }
    } else {
      conceptsToPut.push(finalConcept);
      conceptsById.set(finalConcept.id, finalConcept);
      counts.concepts.add += 1;
    }
  }

  // Tags.
  const tagsById = new Map(context.tags.map((tag) => [tag.id, tag]));
  const tagsByName = new Map(context.tags.map((tag) => [tag.nameNormalized, tag]));
  const tagsToPut: Tag[] = [];

  for (const imported of bundle.tags) {
    const byId = tagsById.get(imported.id);
    const byName = tagsByName.get(imported.nameNormalized);
    const existing = byId ?? byName;
    if (existing) {
      if (mode !== 'overwrite') {
        counts.tags.skip += 1;
        continue;
      }
      if (byId && byName && byName.id !== byId.id) {
        counts.tags.skip += 1;
        continue;
      }
      const finalTag = buildTagRecord(
        { name: imported.name, color: imported.color, scope: imported.scope },
        existing.id,
      );
      if (existing.nameNormalized !== finalTag.nameNormalized) {
        tagsByName.delete(existing.nameNormalized);
      }
      tagsToPut.push(finalTag);
      tagsById.set(finalTag.id, finalTag);
      tagsByName.set(finalTag.nameNormalized, finalTag);
      counts.tags.overwrite += 1;
    } else {
      tagsToPut.push(imported);
      tagsById.set(imported.id, imported);
      tagsByName.set(imported.nameNormalized, imported);
      counts.tags.add += 1;
    }
  }

  return {
    counts,
    languages: languagesToPut,
    fieldTemplates: templatesToPut,
    entries: entriesToPut,
    grammars: grammarsToPut,
    favorites: favoritesToPut,
    concepts: conceptsToPut,
    tags: tagsToPut,
    settings: counts.settings === 'restore' ? bundle.settings : undefined,
  };
}

export async function getImportPreview(
  bundle: ExportBundle,
  mode: ImportMode,
): Promise<ImportCounts> {
  const db = await getDatabase();
  const transaction = db.transaction(ALL_STORES, 'readonly');
  const context = await readImportContext(transaction);
  await transaction.done;
  return prepareImport(bundle, mode, context).counts;
}

export async function applyImportBundle(
  bundle: ExportBundle,
  mode: ImportMode,
): Promise<ImportResult> {
  const db = await getDatabase();
  const transaction = db.transaction(ALL_STORES, 'readwrite');
  const context = await readImportContext(transaction);
  const plan = prepareImport(bundle, mode, context);

  const operations: Promise<unknown>[] = [];
  for (const language of plan.languages) {
    operations.push(transaction.objectStore('languages').put(language));
  }
  for (const template of plan.fieldTemplates) {
    operations.push(transaction.objectStore('fieldTemplates').put(template));
  }
  for (const entry of plan.entries) {
    operations.push(transaction.objectStore('entries').put(entry));
  }
  for (const grammar of plan.grammars) {
    operations.push(transaction.objectStore('grammars').put(grammar));
  }
  for (const favorite of plan.favorites) {
    operations.push(transaction.objectStore('favorites').put(favorite));
  }
  for (const concept of plan.concepts) {
    operations.push(transaction.objectStore('concepts').put(concept));
  }
  for (const tag of plan.tags) {
    operations.push(transaction.objectStore('tags').put(tag));
  }
  if (plan.settings) {
    operations.push(transaction.objectStore('settings').put(plan.settings, SETTINGS_KEY));
  }

  await Promise.all(operations);
  await transaction.done;
  return { counts: plan.counts, settings: plan.settings };
}
