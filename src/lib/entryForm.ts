import { READING_FIELD_KEYS } from '../data/fieldTemplates';
import type { EntryPatch, NewEntryInput } from '../db/records';
import { splitCommaList } from './listInput';
import { formatPositions, parsePositions } from './pos';
import type { Entry, Example, FieldTemplate } from '../models/types';

const CORE_FIELD_KEYS = new Set([
  'headword',
  'meanings',
  'pos',
  'type',
  'examples',
  'synonyms',
  'antonyms',
  'usage',
  'etymology',
  'tags',
]);

export interface MeaningDraft {
  language: string;
  text: string;
}

export interface ExampleDraft {
  text: string;
  translation: string;
  source?: string;
}

export interface EntryDraft {
  headword: string;
  meanings: MeaningDraft[];
  pos: string[];
  type: string;
  tone: string;
  examples: ExampleDraft[];
  synonyms: string;
  antonyms: string;
  tags: string;
  usage: string;
  etymology: string;
  readings: Record<string, string>;
  extended: Record<string, string>;
}

export interface DraftBuildResult {
  errors: string[];
}

interface DraftFields {
  headword: string;
  readings: Record<string, string>;
  meanings: Record<string, string[]>;
  pos: string;
  type: string;
  tone: string;
  examples: Example[];
  synonyms: string[];
  antonyms: string[];
  usage: string;
  etymology: string;
  extended: Record<string, unknown>;
  tags: string[];
}

function templateReadingKeys(template: FieldTemplate): string[] {
  return template.fields
    .map((field) => field.key)
    .filter((key) => READING_FIELD_KEYS.has(key));
}

function templateExtendedKeys(template: FieldTemplate): string[] {
  return template.fields
    .map((field) => field.key)
    .filter(
      (key) => !CORE_FIELD_KEYS.has(key) && !READING_FIELD_KEYS.has(key) && key !== 'tone',
    );
}

function valueToText(value: unknown): string {
  if (value === undefined || value === null) return '';
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  try {
    return JSON.stringify(value) ?? '';
  } catch {
    return '';
  }
}

function emptyStringMap(keys: string[]): Record<string, string> {
  return Object.fromEntries(keys.map((key) => [key, '']));
}

function defaultMeanings(): MeaningDraft[] {
  return [
    { language: 'cmn', text: '' },
    { language: 'en', text: '' },
  ];
}

function collectMeanings(rows: MeaningDraft[]): {
  meanings: Record<string, string[]>;
  errors: string[];
} {
  const meanings: Record<string, string[]> = {};
  const errors: string[] = [];

  for (const row of rows) {
    const text = row.text.trim();
    if (!text) continue;
    const language = row.language.trim().toLowerCase();
    if (!language) {
      errors.push('請為每個意思填寫語言代碼。');
      continue;
    }
    const targetLanguage = language === 'zh' ? 'cmn' : language;
    const lines = text
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);
    if (lines.length === 0) continue;
    meanings[targetLanguage] = [...(meanings[targetLanguage] ?? []), ...lines];
  }

  if (Object.keys(meanings).length === 0) {
    errors.push('請至少填寫一個意思。');
  }
  return { meanings, errors };
}

function buildExamples(rows: ExampleDraft[]): Example[] {
  const examples: Example[] = [];
  for (const row of rows) {
    const text = row.text.trim();
    if (!text) continue;
    const example: Example = { text };
    const translation = row.translation.trim();
    if (translation) example.translation = translation;
    const source = row.source?.trim();
    if (source) example.source = source;
    examples.push(example);
  }
  return examples;
}

function buildFields(
  draft: EntryDraft,
  template: FieldTemplate,
  existing?: Entry,
): { errors: string[]; fields?: DraftFields } {
  const errors: string[] = [];
  const headword = draft.headword.trim();
  if (!headword) errors.push('詞彙為必填。');

  const { meanings, errors: meaningErrors } = collectMeanings(draft.meanings);
  errors.push(...meaningErrors);

  if (errors.length > 0) return { errors };

  const readings: Record<string, string> = existing ? { ...existing.readings } : {};
  for (const key of templateReadingKeys(template)) {
    const value = (draft.readings[key] ?? '').trim();
    if (value) readings[key] = value;
    else delete readings[key];
  }

  const extended: Record<string, unknown> = existing ? { ...existing.extended } : {};
  for (const key of templateExtendedKeys(template)) {
    const value = (draft.extended[key] ?? '').trim();
    if (value) extended[key] = value;
    else delete extended[key];
  }

  return {
    errors: [],
    fields: {
      headword,
      readings,
      meanings,
      pos: formatPositions(
        draft.pos,
        template.fields.find((field) => field.key === 'pos')?.options ?? [],
      ),
      type: draft.type.trim(),
      tone: draft.tone.trim(),
      examples: buildExamples(draft.examples),
      synonyms: splitCommaList(draft.synonyms),
      antonyms: splitCommaList(draft.antonyms),
      usage: draft.usage.trim(),
      etymology: draft.etymology.trim(),
      extended,
      tags: splitCommaList(draft.tags),
    },
  };
}

export function createEmptyDraft(template: FieldTemplate): EntryDraft {
  return {
    headword: '',
    meanings: defaultMeanings(),
    pos: [],
    type: '',
    tone: '',
    examples: [],
    synonyms: '',
    antonyms: '',
    tags: '',
    usage: '',
    etymology: '',
    readings: emptyStringMap(templateReadingKeys(template)),
    extended: emptyStringMap(templateExtendedKeys(template)),
  };
}

export function createDraftFromEntry(entry: Entry, template: FieldTemplate): EntryDraft {
  const meaningEntries = Object.entries(entry.meanings);
  return {
    headword: entry.headword,
    meanings:
      meaningEntries.length > 0
        ? meaningEntries.map(([language, values]) => ({
            language,
            text: values.join('\n'),
          }))
        : defaultMeanings(),
    pos: parsePositions(entry.pos),
    type: entry.type ?? '',
    tone: entry.tone ?? '',
    examples: entry.examples.map((example) => ({
      text: example.text,
      translation: example.translation ?? '',
      source: example.source,
    })),
    synonyms: entry.synonyms.join(', '),
    antonyms: entry.antonyms.join(', '),
    tags: entry.tags.join(', '),
    usage: entry.usage ?? '',
    etymology: entry.etymology ?? '',
    readings: Object.fromEntries(
      templateReadingKeys(template).map((key) => [key, entry.readings[key] ?? '']),
    ),
    extended: Object.fromEntries(
      templateExtendedKeys(template).map((key) => [key, valueToText(entry.extended[key])]),
    ),
  };
}

export function draftToNewEntry(
  draft: EntryDraft,
  template: FieldTemplate,
  languageId: string,
): DraftBuildResult & { input?: NewEntryInput } {
  const { errors, fields } = buildFields(draft, template);
  if (!fields) return { errors };
  return {
    errors,
    input: { languageId, ...fields },
  };
}

export function draftToEntryPatch(
  draft: EntryDraft,
  template: FieldTemplate,
  existing: Entry,
): DraftBuildResult & { patch?: EntryPatch } {
  const { errors, fields } = buildFields(draft, template, existing);
  if (!fields) return { errors };
  return {
    errors,
    patch: { languageId: existing.languageId, ...fields },
  };
}
