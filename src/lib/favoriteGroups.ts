import type { Entry, Favorite, Language } from '../models/types';

export interface FavoriteGroupItem {
  favorite: Favorite;
  entry: Entry;
}

export interface FavoriteGroup {
  language: Language;
  items: FavoriteGroupItem[];
}

/**
 * Groups favorites by language (in language order) and sorts each group by
 * addedAt descending. Favorites whose entry is missing are skipped.
 */
export function groupFavorites(
  favorites: Favorite[],
  entriesById: ReadonlyMap<string, Entry>,
  languages: Language[],
): FavoriteGroup[] {
  const byLanguage = new Map<string, FavoriteGroupItem[]>();

  for (const favorite of favorites) {
    const entry = entriesById.get(favorite.entryId);
    if (!entry) continue;
    const items = byLanguage.get(favorite.languageId) ?? [];
    items.push({ favorite, entry });
    byLanguage.set(favorite.languageId, items);
  }

  const groups: FavoriteGroup[] = [];
  for (const language of languages) {
    const items = byLanguage.get(language.id);
    if (!items || items.length === 0) continue;
    items.sort(
      (a, b) =>
        b.favorite.addedAt.localeCompare(a.favorite.addedAt) ||
        a.favorite.entryId.localeCompare(b.favorite.entryId),
    );
    groups.push({ language, items });
  }
  return groups;
}
