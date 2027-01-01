import { LANGUAGES } from '../data/languages';

/**
 * Languages used as explanation languages in Entry.meanings.
 * `zh` (Chinese) is not an entry language in v1.0 but is a common explanation language.
 */
export const MEANING_LANGUAGES = [
  { code: 'zh', label: '中文' },
  ...LANGUAGES.map((language) => ({ code: language.id, label: language.nativeName })),
];

const LABELS = new Map(MEANING_LANGUAGES.map((language) => [language.code, language.label]));

export function meaningLanguageLabel(code: string): string {
  return LABELS.get(code) ?? code;
}
