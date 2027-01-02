import packageJson from '../../package.json';
import { getDatabase } from '../db/connection';
import { createDefaultSettings, CURRENT_SCHEMA_VERSION, SETTINGS_KEY } from '../db/schema';
import type { ExportBundle } from '../models/types';

export const APP_VERSION = packageJson.version;

function dateStamp(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function backupFileName(date = new Date()): string {
  return `linguavault-backup-${dateStamp(date)}.json`;
}

export function languageEntriesFileName(languageId: string, date = new Date()): string {
  return `linguavault-${languageId}-entries-${dateStamp(date)}.json`;
}

export function languageGrammarFileName(languageId: string | null, date = new Date()): string {
  return `linguavault-${languageId ?? 'all'}-grammar-${dateStamp(date)}.json`;
}

export async function buildExportBundle(): Promise<ExportBundle> {
  const db = await getDatabase();
  const transaction = db.transaction(
    [
      'languages',
      'fieldTemplates',
      'entries',
      'grammars',
      'favorites',
      'concepts',
      'tags',
      'settings',
    ],
    'readonly',
  );
  const [
    languages,
    fieldTemplates,
    entries,
    grammars,
    favorites,
    concepts,
    tags,
    storedSettings,
  ] = await Promise.all([
    transaction.objectStore('languages').getAll(),
    transaction.objectStore('fieldTemplates').getAll(),
    transaction.objectStore('entries').getAll(),
    transaction.objectStore('grammars').getAll(),
    transaction.objectStore('favorites').getAll(),
    transaction.objectStore('concepts').getAll(),
    transaction.objectStore('tags').getAll(),
    transaction.objectStore('settings').get(SETTINGS_KEY),
  ]);
  await transaction.done;

  const exportedAt = new Date().toISOString();
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    exportedAt,
    appVersion: APP_VERSION,
    languages,
    fieldTemplates,
    entries,
    grammars,
    favorites,
    concepts,
    tags,
    settings: {
      ...(storedSettings ?? createDefaultSettings()),
      schemaVersion: CURRENT_SCHEMA_VERSION,
      lastExportAt: exportedAt,
    },
  };
}

export async function markExported(exportedAt: string): Promise<void> {
  const db = await getDatabase();
  const transaction = db.transaction('settings', 'readwrite');
  const current = (await transaction.store.get(SETTINGS_KEY)) ?? createDefaultSettings();
  await transaction.store.put({ ...current, lastExportAt: exportedAt }, SETTINGS_KEY);
  await transaction.done;
}

export async function exportDataBundle(): Promise<ExportBundle> {
  const bundle = await buildExportBundle();
  await markExported(bundle.exportedAt);
  return bundle;
}

export async function buildLanguageEntriesExport(languageId: string): Promise<ExportBundle> {
  const db = await getDatabase();
  const transaction = db.transaction(
    ['languages', 'fieldTemplates', 'entries', 'settings'],
    'readonly',
  );
  const [languages, fieldTemplates, entries, storedSettings] = await Promise.all([
    transaction.objectStore('languages').getAll(),
    transaction.objectStore('fieldTemplates').getAll(),
    transaction.objectStore('entries').getAll(),
    transaction.objectStore('settings').get(SETTINGS_KEY),
  ]);
  await transaction.done;

  const language = languages.find((item) => item.id === languageId);
  if (!language) throw new Error(`找不到語言 ${languageId}。`);

  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    appVersion: APP_VERSION,
    languages: [language],
    fieldTemplates: fieldTemplates.filter(
      (template) => template.id === language.fieldTemplateId,
    ),
    entries: entries.filter((entry) => entry.languageId === languageId),
    grammars: [],
    favorites: [],
    concepts: [],
    tags: [],
    settings: {
      ...(storedSettings ?? createDefaultSettings()),
      schemaVersion: CURRENT_SCHEMA_VERSION,
    },
  };
}

export async function buildLanguageGrammarExport(
  languageId: string | null,
): Promise<ExportBundle> {
  const db = await getDatabase();
  const transaction = db.transaction(
    ['languages', 'fieldTemplates', 'grammars', 'settings'],
    'readonly',
  );
  const [languages, fieldTemplates, grammars, storedSettings] = await Promise.all([
    transaction.objectStore('languages').getAll(),
    transaction.objectStore('fieldTemplates').getAll(),
    transaction.objectStore('grammars').getAll(),
    transaction.objectStore('settings').get(SETTINGS_KEY),
  ]);
  await transaction.done;

  if (languageId && !languages.some((language) => language.id === languageId)) {
    throw new Error(`找不到語言 ${languageId}。`);
  }

  const exportedGrammars = languageId
    ? grammars.filter((grammar) => grammar.languageId === languageId)
    : grammars;
  const includedLanguageIds = new Set(exportedGrammars.map((grammar) => grammar.languageId));
  if (languageId) includedLanguageIds.add(languageId);

  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    appVersion: APP_VERSION,
    languages: languages.filter((language) => includedLanguageIds.has(language.id)),
    fieldTemplates: fieldTemplates.filter((template) =>
      includedLanguageIds.has(template.languageId),
    ),
    entries: [],
    grammars: exportedGrammars,
    favorites: [],
    concepts: [],
    tags: [],
    settings: {
      ...(storedSettings ?? createDefaultSettings()),
      schemaVersion: CURRENT_SCHEMA_VERSION,
    },
  };
}

export function downloadJsonFile(fileName: string, data: unknown): void {
  const blob = new Blob([`${JSON.stringify(data, null, 2)}\n`], {
    type: 'application/json',
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}
