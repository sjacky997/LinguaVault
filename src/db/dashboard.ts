import type { Entry, Language } from '../models/types';
import { parsePositions } from '../lib/pos';
import { getDatabase } from './connection';

export interface DashboardStats {
  languageCount: number;
  enabledLanguageCount: number;
  entryCount: number;
  grammarCount: number;
  favoriteCount: number;
}

export interface LanguageCount {
  language: Language;
  entryCount: number;
  grammarCount: number;
}

export interface PosCount {
  pos: string;
  count: number;
}

export interface TagCount {
  tag: string;
  count: number;
}

export interface DashboardData {
  stats: DashboardStats;
  languageStats: LanguageCount[];
  posByLanguage: Record<string, PosCount[]>;
  recentEntries: Entry[];
  tagCounts: TagCount[];
}

function addCount(map: Map<string, number>, key: string): void {
  map.set(key, (map.get(key) ?? 0) + 1);
}

function addTags(map: Map<string, number>, tags: string[]): void {
  for (const tag of new Set(tags)) {
    addCount(map, tag);
  }
}

function sortedPosCounts(map: Map<string, number> | undefined): PosCount[] {
  if (!map) return [];
  return [...map.entries()]
    .map(([pos, count]) => ({ pos, count }))
    .sort((a, b) => b.count - a.count || a.pos.localeCompare(b.pos));
}

export async function getDashboardData(): Promise<DashboardData> {
  const db = await getDatabase();
  const transaction = db.transaction(
    ['languages', 'entries', 'grammars', 'favorites'],
    'readonly',
  );
  const [languages, entries, grammars, favorites] = await Promise.all([
    transaction.objectStore('languages').getAll(),
    transaction.objectStore('entries').getAll(),
    transaction.objectStore('grammars').getAll(),
    transaction.objectStore('favorites').getAll(),
  ]);
  await transaction.done;

  const sortedLanguages = [...languages].sort((a, b) => a.order - b.order);

  const entryCounts = new Map<string, number>();
  const grammarCounts = new Map<string, number>();
  const posByLanguageMap = new Map<string, Map<string, number>>();
  const allPositions = new Map<string, number>();
  const tagCountsMap = new Map<string, number>();

  for (const entry of entries) {
    addCount(entryCounts, entry.languageId);
    addTags(tagCountsMap, entry.tags);

    const positions = parsePositions(entry.pos);
    const countedPositions = positions.length > 0 ? positions : ['未分類'];
    let posMap = posByLanguageMap.get(entry.languageId);
    if (!posMap) {
      posMap = new Map<string, number>();
      posByLanguageMap.set(entry.languageId, posMap);
    }
    for (const pos of countedPositions) {
      addCount(allPositions, pos);
      addCount(posMap, pos);
    }
  }

  for (const grammar of grammars) {
    addCount(grammarCounts, grammar.languageId);
    addTags(tagCountsMap, grammar.tags);
  }
  for (const favorite of favorites) {
    addTags(tagCountsMap, favorite.tags);
  }

  const posByLanguage: Record<string, PosCount[]> = {
    all: sortedPosCounts(allPositions),
  };
  for (const language of sortedLanguages) {
    posByLanguage[language.id] = sortedPosCounts(posByLanguageMap.get(language.id));
  }

  const recentEntries = [...entries]
    .sort(
      (a, b) =>
        b.createdAt.localeCompare(a.createdAt) ||
        b.updatedAt.localeCompare(a.updatedAt) ||
        a.id.localeCompare(b.id),
    )
    .slice(0, 5);

  const tagCounts = [...tagCountsMap.entries()]
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));

  const languageStats: LanguageCount[] = sortedLanguages.map((language) => ({
    language,
    entryCount: entryCounts.get(language.id) ?? 0,
    grammarCount: grammarCounts.get(language.id) ?? 0,
  }));

  return {
    stats: {
      languageCount: sortedLanguages.length,
      enabledLanguageCount: sortedLanguages.filter((language) => language.enabled).length,
      entryCount: entries.length,
      grammarCount: grammars.length,
      favoriteCount: favorites.length,
    },
    languageStats,
    posByLanguage,
    recentEntries,
    tagCounts,
  };
}
