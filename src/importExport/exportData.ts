import packageJson from '../../package.json';
import { getDatabase } from '../db/connection';
import { createDefaultSettings, CURRENT_SCHEMA_VERSION, SETTINGS_KEY } from '../db/schema';
import type { ExportBundle } from '../models/types';

export const APP_VERSION = packageJson.version;

export function backupFileName(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `linguavault-backup-${year}-${month}-${day}.json`;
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
