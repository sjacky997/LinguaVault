export type LanguageDirection = 'ltr' | 'rtl';

export type FieldType = 'text' | 'textarea' | 'select' | 'tags' | 'list';

export interface FieldDefinition {
  key: string;
  label: string;
  type: FieldType;
  required: boolean;
  placeholder?: string;
  order: number;
  options?: string[];
}

export interface Language {
  id: string;
  name: string;
  nativeName: string;
  direction: LanguageDirection;
  enabled: boolean;
  fieldTemplateId: string;
  order: number;
  color: string;
}

export interface FieldTemplate {
  id: string;
  languageId: string;
  fields: FieldDefinition[];
}

export interface Example {
  text: string;
  translation?: string;
  source?: string;
}

export type EntrySource = 'builtin' | 'manual' | 'import';

export interface Entry {
  id: string;
  languageId: string;
  headword: string;
  headwordNormalized: string;
  entryKey: string;
  readings: Record<string, string>;
  meanings: Record<string, string[]>;
  pos?: string;
  type?: string;
  tone?: string;
  examples: Example[];
  synonyms: string[];
  antonyms: string[];
  usage?: string;
  etymology?: string;
  extended: Record<string, unknown>;
  tags: string[];
  source: EntrySource;
  createdAt: string;
  updatedAt: string;
}

export interface Concept {
  id: string;
  label: string;
  entryIds: string[];
  languageMap: Record<string, string>;
}

export interface Grammar {
  id: string;
  languageId: string;
  grammarKey: string;
  title: string;
  structure: string;
  explanation: string;
  examples: Example[];
  tags: string[];
  createdAt: string;
  updatedAt: string;
}

export interface Favorite {
  entryId: string;
  languageId: string;
  addedAt: string;
  note: string;
  tags: string[];
}

export type TagScope = 'entry' | 'grammar' | 'favorite';

export interface Tag {
  id: string;
  name: string;
  nameNormalized: string;
  color: string;
  scope: TagScope;
}

export type ThemeMode = 'light' | 'dark' | 'system';

export interface Settings {
  schemaVersion: string;
  theme: ThemeMode;
  defaultSearchLang: string;
  pageSize: number;
  lastExportAt: string | null;
}

export interface ExportBundle {
  schemaVersion: string;
  exportedAt: string;
  appVersion: string;
  languages: Language[];
  fieldTemplates: FieldTemplate[];
  entries: Entry[];
  grammars: Grammar[];
  favorites: Favorite[];
  concepts: Concept[];
  tags: Tag[];
  settings: Settings;
}
