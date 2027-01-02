import { describe, expect, it } from 'vitest';
import { LANGUAGES } from '../src/data/languages';
import { buildEntryRecord } from '../src/db/records';
import { groupFavorites } from '../src/lib/favoriteGroups';
import { splitCommaList } from '../src/lib/listInput';
import type { Entry, Favorite } from '../src/models/types';

function makeEntry(id: string, languageId: string, headword: string): Entry {
  return buildEntryRecord(
    {
      id,
      languageId,
      headword,
      readings: {},
      meanings: { cmn: [headword] },
    },
    {
      id,
      source: 'manual',
      createdAt: '2027-01-02T00:00:00.000Z',
      updatedAt: '2027-01-02T00:00:00.000Z',
    },
  );
}

const entriesById = new Map<string, Entry>([
  ['yue-1', makeEntry('yue-1', 'yue', '你好')],
  ['yue-2', makeEntry('yue-2', 'yue', '唔該')],
  ['ja-1', makeEntry('ja-1', 'ja', 'ありがとう')],
]);

const favorites: Favorite[] = [
  {
    entryId: 'yue-1',
    languageId: 'yue',
    addedAt: '2027-01-02T01:00:00.000Z',
    note: '較早收藏',
    tags: [],
  },
  {
    entryId: 'ja-1',
    languageId: 'ja',
    addedAt: '2027-01-02T03:00:00.000Z',
    note: '',
    tags: ['日語'],
  },
  {
    entryId: 'yue-2',
    languageId: 'yue',
    addedAt: '2027-01-02T04:00:00.000Z',
    note: '',
    tags: [],
  },
  {
    entryId: 'missing-entry',
    languageId: 'yue',
    addedAt: '2027-01-02T05:00:00.000Z',
    note: '',
    tags: [],
  },
];

describe('groupFavorites', () => {
  it('groups by language in language order and sorts each group by addedAt', () => {
    const groups = groupFavorites(favorites, entriesById, LANGUAGES);
    expect(groups.map((group) => group.language.id)).toEqual(['yue', 'ja']);
    expect(groups[0]?.items.map((item) => item.entry.id)).toEqual(['yue-2', 'yue-1']);
    expect(groups[0]?.items[0]?.entry.headword).toBe('唔該');
    expect(groups[1]?.items[0]?.favorite.tags).toEqual(['日語']);
  });

  it('skips favorites whose entry is missing', () => {
    const groups = groupFavorites(favorites, entriesById, LANGUAGES);
    const ids = groups.flatMap((group) => group.items.map((item) => item.entry.id));
    expect(ids).not.toContain('missing-entry');
    expect(ids).toHaveLength(3);
  });

  it('returns an empty list when there are no favorites', () => {
    expect(groupFavorites([], entriesById, LANGUAGES)).toEqual([]);
  });
});

describe('splitCommaList', () => {
  it('splits on half-width and full-width commas, trims and deduplicates', () => {
    expect(splitCommaList(' 甲, 乙，甲 ,, ')).toEqual(['甲', '乙']);
  });

  it('returns an empty list for blank input', () => {
    expect(splitCommaList('  ，, ')).toEqual([]);
  });
});
