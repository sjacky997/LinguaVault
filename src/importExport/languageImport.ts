import type { ExportBundle, Settings } from '../models/types';

/** Keeps only the selected language's entries and its reference data. */
export function scopeEntriesImport(
  bundle: ExportBundle,
  languageId: string,
  currentSettings: Settings,
): ExportBundle {
  const language = bundle.languages.find((item) => item.id === languageId);
  if (!language) throw new Error('檔案中沒有這個語言的資料。');

  const fieldTemplate = bundle.fieldTemplates.find(
    (template) => template.id === language.fieldTemplateId,
  );
  if (!fieldTemplate) throw new Error('檔案缺少這個語言的欄位模板。');

  const entries = bundle.entries.filter((entry) => entry.languageId === languageId);
  if (entries.length === 0) throw new Error('檔案中沒有這個語言的詞條。');

  return {
    ...bundle,
    languages: [language],
    fieldTemplates: [fieldTemplate],
    entries,
    grammars: [],
    favorites: [],
    concepts: [],
    tags: [],
    settings: currentSettings,
  };
}
