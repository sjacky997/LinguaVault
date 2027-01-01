import type { Grammar, Language } from '../models/types';

export interface GrammarGroup {
  language: Language;
  grammars: Grammar[];
}

/**
 * Groups grammars by language (in language order), sorts each group by title
 * and skips grammars whose language is not in the language list.
 */
export function groupGrammars(grammars: Grammar[], languages: Language[]): GrammarGroup[] {
  const byLanguage = new Map<string, Grammar[]>();
  for (const grammar of grammars) {
    const items = byLanguage.get(grammar.languageId) ?? [];
    items.push(grammar);
    byLanguage.set(grammar.languageId, items);
  }

  const groups: GrammarGroup[] = [];
  for (const language of languages) {
    const items = byLanguage.get(language.id);
    if (!items || items.length === 0) continue;
    items.sort(
      (a, b) => a.title.localeCompare(b.title) || a.id.localeCompare(b.id),
    );
    groups.push({ language, grammars: items });
  }
  return groups;
}
