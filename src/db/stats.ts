import { getDatabase } from './connection';

export interface DataStats {
  languageCount: number;
  enabledLanguageCount: number;
  entryCount: number;
  grammarCount: number;
  favoriteCount: number;
  conceptCount: number;
  tagCount: number;
}

export async function getDataStats(): Promise<DataStats> {
  const db = await getDatabase();
  const transaction = db.transaction(
    ['languages', 'entries', 'grammars', 'favorites', 'concepts', 'tags'],
    'readonly',
  );

  const [languages, entryCount, grammarCount, favoriteCount, conceptCount, tagCount] =
    await Promise.all([
      transaction.objectStore('languages').getAll(),
      transaction.objectStore('entries').count(),
      transaction.objectStore('grammars').count(),
      transaction.objectStore('favorites').count(),
      transaction.objectStore('concepts').count(),
      transaction.objectStore('tags').count(),
    ]);
  await transaction.done;

  return {
    languageCount: languages.length,
    enabledLanguageCount: languages.filter((language) => language.enabled).length,
    entryCount,
    grammarCount,
    favoriteCount,
    conceptCount,
    tagCount,
  };
}

export interface StorageUsage {
  usage: number;
  quota: number;
}

export async function getStorageUsage(): Promise<StorageUsage | null> {
  if (typeof navigator === 'undefined' || !navigator.storage?.estimate) return null;
  try {
    const estimate = await navigator.storage.estimate();
    return {
      usage: estimate.usage ?? 0,
      quota: estimate.quota ?? 0,
    };
  } catch {
    return null;
  }
}
