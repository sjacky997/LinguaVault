import { describe, expect, it } from 'vitest';
import { LANGUAGES } from '../src/data/languages';
import { buildGrammarRecord } from '../src/db/records';
import { groupGrammars } from '../src/lib/grammarGroups';
import type { Grammar } from '../src/models/types';

function makeGrammar(id: string, languageId: string, title: string, structure = 'S'): Grammar {
  return buildGrammarRecord(
    { id, languageId, title, structure, explanation: '解釋' },
    {
      id,
      createdAt: '2027-01-02T00:00:00.000Z',
      updatedAt: '2027-01-02T00:00:00.000Z',
    },
  );
}

describe('groupGrammars', () => {
  const grammars = [
    makeGrammar('ja-b', 'ja', 'B grammar'),
    makeGrammar('yue-b', 'yue', 'B grammar'),
    makeGrammar('yue-a', 'yue', 'A grammar'),
    makeGrammar('unknown', 'missing-language', 'Orphan grammar'),
  ];

  it('groups by language in language order and sorts each group by title', () => {
    const groups = groupGrammars(grammars, LANGUAGES);
    expect(groups.map((group) => group.language.id)).toEqual(['yue', 'ja']);
    expect(groups[0]?.grammars.map((grammar) => grammar.title)).toEqual([
      'A grammar',
      'B grammar',
    ]);
    expect(groups[1]?.grammars.map((grammar) => grammar.title)).toEqual(['B grammar']);
  });

  it('skips grammars whose language is missing', () => {
    const groups = groupGrammars(grammars, LANGUAGES);
    const ids = groups.flatMap((group) => group.grammars.map((grammar) => grammar.id));
    expect(ids).not.toContain('unknown');
    expect(ids).toHaveLength(3);
  });

  it('returns an empty list when there are no grammars', () => {
    expect(groupGrammars([], LANGUAGES)).toEqual([]);
  });
});
