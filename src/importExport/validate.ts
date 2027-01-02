import { buildEntryRecord, buildGrammarRecord, buildTagRecord } from '../db/records';
import { CURRENT_SCHEMA_VERSION, createDefaultSettings } from '../db/schema';
import type {
  Concept,
  Entry,
  EntrySource,
  Example,
  ExportBundle,
  Favorite,
  FieldDefinition,
  FieldTemplate,
  FieldType,
  Grammar,
  Language,
  LanguageDirection,
  Settings,
  Tag,
  TagScope,
  ThemeMode,
} from '../models/types';

type UnknownRecord = Record<string, unknown>;

export class ImportValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ImportValidationError';
  }
}

function asRecord(value: unknown, path: string): UnknownRecord {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    throw new ImportValidationError(`${path} 必須是物件。`);
  }
  return value as UnknownRecord;
}

function asArray(value: unknown, path: string): unknown[] {
  if (!Array.isArray(value)) {
    throw new ImportValidationError(`${path} 必須是陣列。`);
  }
  return value;
}

function asString(value: unknown, path: string): string {
  if (typeof value !== 'string') {
    throw new ImportValidationError(`${path} 必須是字串。`);
  }
  return value;
}

function asOptionalString(value: unknown, path: string): string | undefined {
  if (value === undefined || value === null) return undefined;
  return asString(value, path);
}

function asNumber(value: unknown, path: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new ImportValidationError(`${path} 必須是數字。`);
  }
  return value;
}

function asBoolean(value: unknown, path: string): boolean {
  if (typeof value !== 'boolean') {
    throw new ImportValidationError(`${path} 必須是布林值。`);
  }
  return value;
}

function normalizeLanguageCode(code: string): string {
  return code === 'zh' ? 'cmn' : code;
}

function normalizeMeanings(value: unknown, path: string): Record<string, string[]> {
  const raw = asStringArrayRecord(value, path);
  const meanings: Record<string, string[]> = {};
  for (const [code, values] of Object.entries(raw)) {
    const target = normalizeLanguageCode(code);
    meanings[target] = [...(meanings[target] ?? []), ...values];
  }
  return meanings;
}

function asTimestamp(value: unknown, path: string, fallback: string): string {
  if (value === undefined || value === null) return fallback;
  const timestamp = asString(value, path);
  if (Number.isNaN(new Date(timestamp).getTime())) {
    throw new ImportValidationError(`${path} 不是有效的時間格式。`);
  }
  return timestamp;
}

function asStringArray(value: unknown, path: string): string[] {
  if (value === undefined || value === null) return [];
  const items = asArray(value, path);
  return items.map((item, index) => asString(item, `${path}[${index}]`));
}

function asStringRecord(value: unknown, path: string): Record<string, string> {
  if (value === undefined || value === null) return {};
  const record = asRecord(value, path);
  return Object.fromEntries(
    Object.entries(record).map(([key, item]) => [key, asString(item, `${path}.${key}`)]),
  );
}

function asStringArrayRecord(value: unknown, path: string): Record<string, string[]> {
  if (value === undefined || value === null) return {};
  const record = asRecord(value, path);
  return Object.fromEntries(
    Object.entries(record).map(([key, item]) => [
      key,
      asStringArray(item, `${path}.${key}`),
    ]),
  );
}

function asExtendedRecord(value: unknown, path: string): Record<string, unknown> {
  if (value === undefined || value === null) return {};
  return { ...asRecord(value, path) };
}

function asExamples(value: unknown, path: string): Example[] {
  if (value === undefined || value === null) return [];
  return asArray(value, path).map((item, index) => {
    const itemPath = `${path}[${index}]`;
    const record = asRecord(item, itemPath);
    const example: Example = { text: asString(record.text, `${itemPath}.text`) };
    const translation = asOptionalString(record.translation, `${itemPath}.translation`);
    if (translation) example.translation = translation;
    const source = asOptionalString(record.source, `${itemPath}.source`);
    if (source) example.source = source;
    return example;
  });
}

function asDirection(value: unknown, path: string): LanguageDirection {
  if (value !== 'ltr' && value !== 'rtl') {
    throw new ImportValidationError(`${path} 必須是 ltr 或 rtl。`);
  }
  return value;
}

function asFieldType(value: unknown, path: string): FieldType {
  const types: FieldType[] = ['text', 'textarea', 'select', 'tags', 'list'];
  if (!types.includes(value as FieldType)) {
    throw new ImportValidationError(`${path} 不是支援的欄位型別。`);
  }
  return value as FieldType;
}

function asEntrySource(value: unknown, path: string): EntrySource {
  if (value === undefined || value === null) return 'import';
  if (value !== 'builtin' && value !== 'manual' && value !== 'import') {
    throw new ImportValidationError(`${path} 不是支援的來源。`);
  }
  return value;
}

function asTagScope(value: unknown, path: string): TagScope {
  if (value !== 'entry' && value !== 'grammar' && value !== 'favorite') {
    throw new ImportValidationError(`${path} 不是支援的標籤範圍。`);
  }
  return value;
}

function asTheme(value: unknown, path: string): ThemeMode {
  if (value !== 'light' && value !== 'dark' && value !== 'system') {
    throw new ImportValidationError(`${path} 不是支援的主題。`);
  }
  return value;
}

function assertUnique<T>(
  items: T[],
  keyOf: (item: T) => string,
  label: string,
): void {
  const seen = new Set<string>();
  for (const item of items) {
    const key = keyOf(item);
    if (seen.has(key)) {
      throw new ImportValidationError(`${label}重複：${key}。`);
    }
    seen.add(key);
  }
}

function normalizeFieldDefinition(value: unknown, path: string): FieldDefinition {
  const record = asRecord(value, path);
  const definition: FieldDefinition = {
    key: asString(record.key, `${path}.key`),
    label: asString(record.label, `${path}.label`),
    type: asFieldType(record.type, `${path}.type`),
    required: asBoolean(record.required, `${path}.required`),
    order: asNumber(record.order, `${path}.order`),
  };
  const placeholder = asOptionalString(record.placeholder, `${path}.placeholder`);
  if (placeholder) definition.placeholder = placeholder;
  if (record.options !== undefined) {
    definition.options = asStringArray(record.options, `${path}.options`);
  }
  return definition;
}

function normalizeLanguages(value: unknown): Language[] {
  const languages = asArray(value, 'languages').map((item, index) => {
    const path = `languages[${index}]`;
    const record = asRecord(item, path);
    return {
      id: normalizeLanguageCode(asString(record.id, `${path}.id`)),
      name: asString(record.name, `${path}.name`),
      nativeName: asString(record.nativeName, `${path}.nativeName`),
      direction: asDirection(record.direction, `${path}.direction`),
      enabled: asBoolean(record.enabled, `${path}.enabled`),
      fieldTemplateId: normalizeLanguageCode(
        asString(record.fieldTemplateId, `${path}.fieldTemplateId`),
      ),
      order: asNumber(record.order, `${path}.order`),
      color: asString(record.color, `${path}.color`),
    } satisfies Language;
  });
  assertUnique(languages, (language) => language.id, '語言 id ');
  return languages;
}

function normalizeFieldTemplates(value: unknown): FieldTemplate[] {
  const templates = asArray(value, 'fieldTemplates').map((item, index) => {
    const path = `fieldTemplates[${index}]`;
    const record = asRecord(item, path);
    return {
      id: normalizeLanguageCode(asString(record.id, `${path}.id`)),
      languageId: normalizeLanguageCode(asString(record.languageId, `${path}.languageId`)),
      fields: asArray(record.fields, `${path}.fields`).map((field, fieldIndex) =>
        normalizeFieldDefinition(field, `${path}.fields[${fieldIndex}]`),
      ),
    } satisfies FieldTemplate;
  });
  assertUnique(templates, (template) => template.id, '欄位模板 id ');
  return templates;
}

function normalizeEntries(value: unknown, fallbackNow: string, languages: Set<string>): Entry[] {
  const entries = asArray(value, 'entries').map((item, index) => {
    const path = `entries[${index}]`;
    const record = asRecord(item, path);
    const id = asString(record.id, `${path}.id`);
    const languageId = normalizeLanguageCode(
      asString(record.languageId, `${path}.languageId`),
    );
    if (!languages.has(languageId)) {
      throw new ImportValidationError(`${path}.languageId 指向不存在的語言 ${languageId}。`);
    }
    return buildEntryRecord(
      {
        id,
        languageId,
        headword: asString(record.headword, `${path}.headword`),
        readings: asStringRecord(record.readings, `${path}.readings`),
        meanings: normalizeMeanings(record.meanings, `${path}.meanings`),
        pos: asOptionalString(record.pos, `${path}.pos`),
        type: asOptionalString(record.type, `${path}.type`),
        tone: asOptionalString(record.tone, `${path}.tone`),
        examples: asExamples(record.examples, `${path}.examples`),
        synonyms: asStringArray(record.synonyms, `${path}.synonyms`),
        antonyms: asStringArray(record.antonyms, `${path}.antonyms`),
        usage: asOptionalString(record.usage, `${path}.usage`),
        etymology: asOptionalString(record.etymology, `${path}.etymology`),
        extended: asExtendedRecord(record.extended, `${path}.extended`),
        tags: asStringArray(record.tags, `${path}.tags`),
      },
      {
        id,
        source: asEntrySource(record.source, `${path}.source`),
        createdAt: asTimestamp(record.createdAt, `${path}.createdAt`, fallbackNow),
        updatedAt: asTimestamp(record.updatedAt, `${path}.updatedAt`, fallbackNow),
      },
    );
  });
  assertUnique(entries, (entry) => entry.id, '詞條 id ');
  return entries;
}

function normalizeGrammars(
  value: unknown,
  fallbackNow: string,
  languages: Set<string>,
): Grammar[] {
  const grammars = asArray(value, 'grammars').map((item, index) => {
    const path = `grammars[${index}]`;
    const record = asRecord(item, path);
    const id = asString(record.id, `${path}.id`);
    const languageId = normalizeLanguageCode(
      asString(record.languageId, `${path}.languageId`),
    );
    if (!languages.has(languageId)) {
      throw new ImportValidationError(`${path}.languageId 指向不存在的語言 ${languageId}。`);
    }
    return buildGrammarRecord(
      {
        id,
        languageId,
        title: asString(record.title, `${path}.title`),
        structure: asString(record.structure, `${path}.structure`),
        explanation: asString(record.explanation, `${path}.explanation`),
        examples: asExamples(record.examples, `${path}.examples`),
        tags: asStringArray(record.tags, `${path}.tags`),
      },
      {
        id,
        createdAt: asTimestamp(record.createdAt, `${path}.createdAt`, fallbackNow),
        updatedAt: asTimestamp(record.updatedAt, `${path}.updatedAt`, fallbackNow),
      },
    );
  });
  assertUnique(grammars, (grammar) => grammar.id, '語法點 id ');
  return grammars;
}

function normalizeFavorites(value: unknown, fallbackNow: string): Favorite[] {
  return asArray(value, 'favorites').map((item, index) => {
    const path = `favorites[${index}]`;
    const record = asRecord(item, path);
    return {
      entryId: asString(record.entryId, `${path}.entryId`),
      languageId: normalizeLanguageCode(
        asString(record.languageId, `${path}.languageId`),
      ),
      addedAt: asTimestamp(record.addedAt, `${path}.addedAt`, fallbackNow),
      note: asOptionalString(record.note, `${path}.note`) ?? '',
      tags: asStringArray(record.tags, `${path}.tags`),
    };
  });
}

function normalizeConcepts(value: unknown): Concept[] {
  const concepts = asArray(value, 'concepts').map((item, index) => {
    const path = `concepts[${index}]`;
    const record = asRecord(item, path);
    return {
      id: asString(record.id, `${path}.id`),
      label: asString(record.label, `${path}.label`),
      entryIds: asStringArray(record.entryIds, `${path}.entryIds`),
      languageMap: Object.fromEntries(
        Object.entries(asStringRecord(record.languageMap, `${path}.languageMap`)).map(
          ([code, entryId]) => [normalizeLanguageCode(code), entryId],
        ),
      ),
    };
  });
  assertUnique(concepts, (concept) => concept.id, '概念 id ');
  return concepts;
}

function normalizeTags(value: unknown): Tag[] {
  const tags = asArray(value, 'tags').map((item, index) => {
    const path = `tags[${index}]`;
    const record = asRecord(item, path);
    const id = asString(record.id, `${path}.id`);
    return buildTagRecord(
      {
        id,
        name: asString(record.name, `${path}.name`),
        color: asString(record.color, `${path}.color`),
        scope: asTagScope(record.scope, `${path}.scope`),
      },
      id,
    );
  });
  assertUnique(tags, (tag) => tag.id, '標籤 id ');
  assertUnique(tags, (tag) => tag.nameNormalized, '標籤名稱');
  return tags;
}

function normalizeSettings(value: unknown): Settings {
  const defaults = createDefaultSettings();
  const record = asRecord(value, 'settings');
  const lastExportAt = record.lastExportAt;
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    theme: record.theme === undefined ? defaults.theme : asTheme(record.theme, 'settings.theme'),
    defaultSearchLang:
      record.defaultSearchLang === undefined
        ? defaults.defaultSearchLang
        : normalizeLanguageCode(
            asString(record.defaultSearchLang, 'settings.defaultSearchLang'),
          ),
    pageSize:
      record.pageSize === undefined
        ? defaults.pageSize
        : asNumber(record.pageSize, 'settings.pageSize'),
    lastExportAt:
      lastExportAt === null || lastExportAt === undefined
        ? null
        : asTimestamp(lastExportAt, 'settings.lastExportAt', new Date().toISOString()),
  };
}

export function normalizeImportBundle(input: unknown): ExportBundle {
  const record = asRecord(input, '檔案根物件');
  const schemaVersion = asString(record.schemaVersion, 'schemaVersion');
  if (schemaVersion !== CURRENT_SCHEMA_VERSION) {
    throw new ImportValidationError(
      `不支援的資料版本：${schemaVersion}（目前為 ${CURRENT_SCHEMA_VERSION}）。`,
    );
  }

  const now = new Date().toISOString();
  const languages = normalizeLanguages(record.languages);
  const fieldTemplates = normalizeFieldTemplates(record.fieldTemplates);
  const languageIds = new Set(languages.map((language) => language.id));
  const templateIds = new Set(fieldTemplates.map((template) => template.id));

  for (const language of languages) {
    if (!templateIds.has(language.fieldTemplateId)) {
      throw new ImportValidationError(
        `語言 ${language.id} 的欄位模板 ${language.fieldTemplateId} 不存在。`,
      );
    }
  }
  for (const template of fieldTemplates) {
    if (!languageIds.has(template.languageId)) {
      throw new ImportValidationError(
        `欄位模板 ${template.id} 指向不存在的語言 ${template.languageId}。`,
      );
    }
  }

  return {
    schemaVersion,
    exportedAt: asTimestamp(record.exportedAt, 'exportedAt', now),
    appVersion: asOptionalString(record.appVersion, 'appVersion') ?? 'unknown',
    languages,
    fieldTemplates,
    entries: normalizeEntries(record.entries, now, languageIds),
    grammars: normalizeGrammars(record.grammars, now, languageIds),
    favorites: normalizeFavorites(record.favorites, now),
    concepts: normalizeConcepts(record.concepts),
    tags: normalizeTags(record.tags),
    settings: normalizeSettings(record.settings),
  };
}

export function parseImportBundle(text: string): ExportBundle {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new ImportValidationError('檔案不是有效的 JSON。');
  }
  return normalizeImportBundle(parsed);
}
