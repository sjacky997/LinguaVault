import type { DBSchema, IDBPDatabase } from 'idb';
import type {
  Concept,
  Entry,
  Favorite,
  FieldTemplate,
  Grammar,
  Language,
  Settings,
  Tag,
} from '../models/types';

export const DB_NAME = 'linguavault';
export const DB_VERSION = 1;
export const SETTINGS_KEY = 'app';
export const CURRENT_SCHEMA_VERSION = '1.0';

export function createDefaultSettings(): Settings {
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    theme: 'system',
    defaultSearchLang: 'all',
    pageSize: 25,
    lastExportAt: null,
  };
}

export interface LinguaVaultDB extends DBSchema {
  languages: {
    key: string;
    value: Language;
    indexes: { 'by-order': number };
  };
  fieldTemplates: {
    key: string;
    value: FieldTemplate;
  };
  entries: {
    key: string;
    value: Entry;
    indexes: {
      'by-language': string;
      'by-headword': string;
      'by-unique-key': string;
      'by-updated': string;
      'by-source': string;
      'by-tags': string;
    };
  };
  concepts: {
    key: string;
    value: Concept;
    indexes: { 'by-label': string };
  };
  grammars: {
    key: string;
    value: Grammar;
    indexes: {
      'by-language': string;
      'by-unique-key': string;
      'by-updated': string;
    };
  };
  favorites: {
    key: string;
    value: Favorite;
    indexes: {
      'by-language': string;
      'by-added': string;
    };
  };
  tags: {
    key: string;
    value: Tag;
    indexes: {
      'by-name-normalized': string;
      'by-scope': string;
    };
  };
  settings: {
    key: string;
    value: Settings;
  };
}

export type StoreName = keyof LinguaVaultDB;

export function upgradeLinguaVaultDatabase(
  db: IDBPDatabase<LinguaVaultDB>,
  oldVersion: number,
): void {
  if (oldVersion >= 1) return;

  const languages = db.createObjectStore('languages', { keyPath: 'id' });
  languages.createIndex('by-order', 'order');

  db.createObjectStore('fieldTemplates', { keyPath: 'id' });

  const entries = db.createObjectStore('entries', { keyPath: 'id' });
  entries.createIndex('by-language', 'languageId');
  entries.createIndex('by-headword', 'headwordNormalized');
  entries.createIndex('by-unique-key', 'entryKey', { unique: true });
  entries.createIndex('by-updated', 'updatedAt');
  entries.createIndex('by-source', 'source');
  entries.createIndex('by-tags', 'tags', { multiEntry: true });

  const concepts = db.createObjectStore('concepts', { keyPath: 'id' });
  concepts.createIndex('by-label', 'label');

  const grammars = db.createObjectStore('grammars', { keyPath: 'id' });
  grammars.createIndex('by-language', 'languageId');
  grammars.createIndex('by-unique-key', 'grammarKey', { unique: true });
  grammars.createIndex('by-updated', 'updatedAt');

  const favorites = db.createObjectStore('favorites', { keyPath: 'entryId' });
  favorites.createIndex('by-language', 'languageId');
  favorites.createIndex('by-added', 'addedAt');

  const tags = db.createObjectStore('tags', { keyPath: 'id' });
  tags.createIndex('by-name-normalized', 'nameNormalized', { unique: true });
  tags.createIndex('by-scope', 'scope');

  // Settings is a single record stored under SETTINGS_KEY, so no keyPath.
  db.createObjectStore('settings');
}
