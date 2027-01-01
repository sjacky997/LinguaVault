import { getDatabase } from '../db/connection';
import {
  restoreBuiltinData,
  type RestoreBuiltinResult,
  type SeedLoader,
} from '../db/seed';
import { createDefaultSettings, SETTINGS_KEY } from '../db/schema';
import type { Concept } from '../models/types';

export interface ClearDataResult {
  entries: number;
  grammars: number;
  favorites: number;
  concepts: number;
  tags: number;
}

function isBuiltinConcept(concept: Concept): boolean {
  return concept.id.startsWith('builtin-');
}

export async function clearUserData(): Promise<ClearDataResult> {
  const db = await getDatabase();
  const transaction = db.transaction(
    ['entries', 'grammars', 'favorites', 'concepts', 'tags', 'settings'],
    'readwrite',
  );
  const [entries, concepts, grammarCount, favoriteCount, tagCount, storedSettings] =
    await Promise.all([
      transaction.objectStore('entries').getAll(),
      transaction.objectStore('concepts').getAll(),
      transaction.objectStore('grammars').count(),
      transaction.objectStore('favorites').count(),
      transaction.objectStore('tags').count(),
      transaction.objectStore('settings').get(SETTINGS_KEY),
    ]);

  const userEntries = entries.filter((entry) => entry.source !== 'builtin');
  const userConcepts = concepts.filter((concept) => !isBuiltinConcept(concept));

  await Promise.all([
    ...userEntries.map((entry) => transaction.objectStore('entries').delete(entry.id)),
    ...userConcepts.map((concept) => transaction.objectStore('concepts').delete(concept.id)),
    transaction.objectStore('grammars').clear(),
    transaction.objectStore('favorites').clear(),
    transaction.objectStore('tags').clear(),
  ]);

  const settings = storedSettings ?? createDefaultSettings();
  await transaction
    .objectStore('settings')
    .put({ ...settings, lastExportAt: null }, SETTINGS_KEY);
  await transaction.done;

  return {
    entries: userEntries.length,
    grammars: grammarCount,
    favorites: favoriteCount,
    concepts: userConcepts.length,
    tags: tagCount,
  };
}

export async function clearAllData(): Promise<ClearDataResult> {
  const db = await getDatabase();
  const transaction = db.transaction(
    ['entries', 'grammars', 'favorites', 'concepts', 'tags', 'settings'],
    'readwrite',
  );
  const [entryCount, grammarCount, favoriteCount, conceptCount, tagCount, storedSettings] =
    await Promise.all([
      transaction.objectStore('entries').count(),
      transaction.objectStore('grammars').count(),
      transaction.objectStore('favorites').count(),
      transaction.objectStore('concepts').count(),
      transaction.objectStore('tags').count(),
      transaction.objectStore('settings').get(SETTINGS_KEY),
    ]);

  await Promise.all([
    transaction.objectStore('entries').clear(),
    transaction.objectStore('grammars').clear(),
    transaction.objectStore('favorites').clear(),
    transaction.objectStore('concepts').clear(),
    transaction.objectStore('tags').clear(),
  ]);

  const settings = storedSettings ?? createDefaultSettings();
  await transaction
    .objectStore('settings')
    .put({ ...settings, lastExportAt: null }, SETTINGS_KEY);
  await transaction.done;

  return {
    entries: entryCount,
    grammars: grammarCount,
    favorites: favoriteCount,
    concepts: conceptCount,
    tags: tagCount,
  };
}

export async function restoreBuiltinDictionary(
  loader?: SeedLoader,
): Promise<RestoreBuiltinResult> {
  const db = await getDatabase();
  return restoreBuiltinData(db, loader);
}
