import type { Favorite } from '../models/types';
import { getDatabase } from './connection';
import { RecordNotFoundError } from './errors';

export async function getFavorite(entryId: string): Promise<Favorite | undefined> {
  const db = await getDatabase();
  return db.get('favorites', entryId);
}

export async function listFavorites(): Promise<Favorite[]> {
  const db = await getDatabase();
  const favorites = await db.getAll('favorites');
  return favorites.sort((a, b) => b.addedAt.localeCompare(a.addedAt));
}

export async function listFavoritesByLanguage(languageId: string): Promise<Favorite[]> {
  const db = await getDatabase();
  const favorites = await db.getAllFromIndex('favorites', 'by-language', languageId);
  return favorites.sort((a, b) => b.addedAt.localeCompare(a.addedAt));
}

export async function addFavorite(entryId: string): Promise<Favorite> {
  const db = await getDatabase();
  const existing = await db.get('favorites', entryId);
  if (existing) return existing;

  const entry = await db.get('entries', entryId);
  if (!entry) {
    throw new RecordNotFoundError('entry', `找不到要收藏的詞條 ${entryId}。`);
  }

  const favorite: Favorite = {
    entryId,
    languageId: entry.languageId,
    addedAt: new Date().toISOString(),
    note: '',
    tags: [],
  };
  await db.put('favorites', favorite);
  return favorite;
}

export interface FavoritePatch {
  note?: string;
  tags?: string[];
}

export async function updateFavorite(entryId: string, patch: FavoritePatch): Promise<Favorite> {
  const db = await getDatabase();
  const existing = await db.get('favorites', entryId);
  if (!existing) {
    throw new RecordNotFoundError('favorite', `找不到收藏 ${entryId}。`);
  }
  const updated: Favorite = {
    ...existing,
    note: patch.note ?? existing.note,
    tags: patch.tags ?? existing.tags,
  };
  await db.put('favorites', updated);
  return updated;
}

export async function removeFavorite(entryId: string): Promise<boolean> {
  const db = await getDatabase();
  const existing = await db.get('favorites', entryId);
  if (!existing) return false;
  await db.delete('favorites', entryId);
  return true;
}

export async function countFavorites(): Promise<number> {
  const db = await getDatabase();
  return db.count('favorites');
}
