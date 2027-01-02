import { LANGUAGES } from '../data/languages';

/** Languages used as explanation languages in Entry.meanings. */
export const MEANING_LANGUAGES = LANGUAGES.map((language) => ({
  code: language.id,
  label: language.nativeName,
}));

const LABELS = new Map(MEANING_LANGUAGES.map((language) => [language.code, language.label]));

export function meaningLanguageLabel(code: string): string {
  return LABELS.get(code) ?? code;
}
