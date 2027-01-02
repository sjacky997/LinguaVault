import type { FieldDefinition, FieldTemplate } from '../models/types';
import { ETYMOLOGY_FIELD, TAGS_FIELD } from './entryFields';
import { LANGUAGES } from './languages';
import { POS_OPTIONS } from './posOptions';

const CORE_FIELDS: FieldDefinition[] = [
  { key: 'headword', label: '詞彙', type: 'text', required: true, placeholder: '輸入詞彙或字', order: 1 },
  { key: 'meanings', label: '意思', type: 'textarea', required: true, placeholder: '多語言釋義，每行一項', order: 2 },
  { key: 'pos', label: '詞性', type: 'select', required: false, order: 3, options: [...POS_OPTIONS] },
  { key: 'type', label: '類型', type: 'select', required: false, order: 4, options: ['詞', '短語', '成語', '句子', '字'] },
  { key: 'examples', label: '例子', type: 'list', required: false, order: 5 },
  { key: 'synonyms', label: '同義詞', type: 'tags', required: false, order: 6 },
  { key: 'antonyms', label: '反義詞', type: 'tags', required: false, order: 7 },
  { key: 'usage', label: '用法', type: 'textarea', required: false, order: 8 },
];

/** Language-specific fields appended after the common core fields. */
const COMMON_OPTIONAL_FIELDS: FieldDefinition[] = [ETYMOLOGY_FIELD, TAGS_FIELD];

const EXTRA_FIELDS: Record<string, FieldDefinition[]> = {
  ja: [
    { key: 'kana', label: '平假名', type: 'text', required: false, placeholder: 'かな', order: 9 },
    { key: 'pitch', label: '語調', type: 'text', required: false, placeholder: '例如 0 / 1 / 2', order: 10 },
  ],
  yue: [
    { key: 'yueping', label: '粵拼', type: 'text', required: false, placeholder: 'jyutping', order: 9 },
    { key: 'tone', label: '聲調', type: 'text', required: false, placeholder: '例如 1–6', order: 10 },
  ],
  hak: [
    { key: 'hakkaPinyin', label: '客家拼音', type: 'text', required: false, placeholder: '可選', order: 9 },
  ],
  cmn: [
    { key: 'pinyin', label: '拼音', type: 'text', required: false, placeholder: '例如 nǐ hǎo', order: 9 },
    { key: 'tone', label: '聲調', type: 'text', required: false, placeholder: '例如 3-3', order: 10 },
  ],
  en: [
    { key: 'ipa', label: '音標', type: 'text', required: false, placeholder: '可選', order: 9 },
  ],
  ko: [
    { key: 'romaja', label: '羅馬拼音', type: 'text', required: false, placeholder: '可選', order: 9 },
  ],
  ar: [
    { key: 'diacritics', label: '變音符號', type: 'text', required: false, placeholder: '可選', order: 9 },
  ],
  he: [
    { key: 'niqqud', label: '變音符號', type: 'text', required: false, placeholder: '可選', order: 9 },
  ],
  es: [{ key: 'romanization', label: '羅馬拼音', type: 'text', required: false, placeholder: '可選', order: 9 }],
  fr: [{ key: 'romanization', label: '羅馬拼音', type: 'text', required: false, placeholder: '可選', order: 9 }],
  de: [{ key: 'romanization', label: '羅馬拼音', type: 'text', required: false, placeholder: '可選', order: 9 }],
  ru: [{ key: 'romanization', label: '羅馬拼音', type: 'text', required: false, placeholder: '可選', order: 9 }],
  hi: [{ key: 'romanization', label: '羅馬拼音', type: 'text', required: false, placeholder: '可選', order: 9 }],
  hu: [{ key: 'romanization', label: '羅馬拼音', type: 'text', required: false, placeholder: '可選', order: 9 }],
  th: [{ key: 'romanization', label: '羅馬拼音', type: 'text', required: false, placeholder: '可選', order: 9 }],
  sw: [{ key: 'romanization', label: '羅馬拼音', type: 'text', required: false, placeholder: '可選', order: 9 }],
  vi: [{ key: 'romanization', label: '羅馬拼音', type: 'text', required: false, placeholder: '可選', order: 9 }],
  pl: [{ key: 'romanization', label: '羅馬拼音', type: 'text', required: false, placeholder: '可選', order: 9 }],
  el: [{ key: 'romanization', label: '羅馬拼音', type: 'text', required: false, placeholder: '可選', order: 9 }],
  la: [{ key: 'romanization', label: '羅馬拼音', type: 'text', required: false, placeholder: '可選', order: 9 }],
};

export const FIELD_TEMPLATES: FieldTemplate[] = LANGUAGES.map((language) => ({
  id: language.fieldTemplateId,
  languageId: language.id,
  fields: [...CORE_FIELDS, ...(EXTRA_FIELDS[language.id] ?? []), ...COMMON_OPTIONAL_FIELDS],
}));

export const FIELD_TEMPLATE_BY_ID: ReadonlyMap<string, FieldTemplate> = new Map(
  FIELD_TEMPLATES.map((template) => [template.id, template]),
);

/**
 * Language-specific field keys that map into Entry.readings.
 * `tone` is excluded because it maps to the top-level Entry.tone field.
 */
export const READING_FIELD_KEYS: ReadonlySet<string> = new Set(
  Object.values(EXTRA_FIELDS)
    .flat()
    .map((field) => field.key)
    .filter((key) => key !== 'tone'),
);
