import { describe, expect, it } from 'vitest';
import { FIELD_TEMPLATE_BY_ID } from '../src/data/fieldTemplates';
import {
  createDraftFromEntry,
  createEmptyDraft,
  draftToEntryPatch,
  draftToNewEntry,
} from '../src/lib/entryForm';
import type { Entry, FieldTemplate } from '../src/models/types';

const yueTemplate = FIELD_TEMPLATE_BY_ID.get('yue')!;
const jaTemplate = FIELD_TEMPLATE_BY_ID.get('ja')!;

const existingEntry: Entry = {
  id: 'entry-1',
  languageId: 'yue',
  headword: '你好',
  headwordNormalized: '你好',
  entryKey: 'yue|你好|[["yueping","nei5 hou2"]]|感嘆詞|短語',
  readings: { yueping: 'nei5 hou2' },
  meanings: { cmn: ['你好'], en: ['hello'] },
  pos: '感嘆詞',
  type: '短語',
  tone: '5-2',
  examples: [{ text: '你好！', translation: 'Hello!', source: 'built-in' }],
  synonyms: ['您好'],
  antonyms: [],
  usage: '見面問候。',
  etymology: '源自中古漢語「問候」。',
  extended: { extra: 'keep-me' },
  tags: ['問候'],
  source: 'manual',
  createdAt: '2027-01-02T00:00:00.000Z',
  updatedAt: '2027-01-02T00:00:00.000Z',
};

describe('entry form drafts', () => {
  it('creates an empty draft from the language template', () => {
    const draft = createEmptyDraft(jaTemplate);
    expect(draft.meanings.map((row) => row.language)).toEqual(['cmn', 'en']);
    expect(draft.readings).toEqual({ kana: '', pitch: '' });
    expect(draft.extended).toEqual({});
    expect(draft.pos).toEqual([]);
    expect(draft.etymology).toBe('');
    expect(draft.headword).toBe('');
  });

  it('maps draft fields to a new entry input', () => {
    const draft = createEmptyDraft(yueTemplate);
    draft.headword = '  測試  ';
    draft.meanings = [
      { language: 'ZH', text: '測試\n試驗' },
      { language: 'en', text: 'test' },
    ];
    draft.pos = ['名詞'];
    draft.type = '詞';
    draft.tone = '3';
    draft.readings.yueping = 'si3';
    draft.synonyms = '甲, 乙，甲';
    draft.tags = 'tag1, tag2';
    draft.etymology = '  源自測試  ';

    const result = draftToNewEntry(draft, yueTemplate, 'yue');
    expect(result.errors).toEqual([]);
    expect(result.input).toMatchObject({
      languageId: 'yue',
      headword: '測試',
      meanings: { cmn: ['測試', '試驗'], en: ['test'] },
      readings: { yueping: 'si3' },
      tone: '3',
      synonyms: ['甲', '乙'],
      tags: ['tag1', 'tag2'],
      etymology: '源自測試',
    });
  });

  it('validates required headword and meanings', () => {
    const draft = createEmptyDraft(yueTemplate);
    const result = draftToNewEntry(draft, yueTemplate, 'yue');
    expect(result.errors).toEqual(['詞彙為必填。', '請至少填寫一個意思。']);
    expect(result.input).toBeUndefined();
  });

  it('rejects meaning text without a language code', () => {
    const draft = createEmptyDraft(yueTemplate);
    draft.headword = '你好';
    draft.meanings = [{ language: '', text: '你好' }];
    const result = draftToNewEntry(draft, yueTemplate, 'yue');
    expect(result.errors).toContain('請為每個意思填寫語言代碼。');
  });

  it('maps template reading fields and preserves unknown extended values on edit', () => {
    const template: FieldTemplate = {
      ...yueTemplate,
      fields: [
        ...yueTemplate.fields,
        {
          key: 'custom',
          label: '自訂欄位',
          type: 'text',
          required: false,
          order: 99,
        },
      ],
    };
    const entry: Entry = { ...existingEntry, extended: { extra: 'keep-me', custom: 'old' } };
    const draft = createDraftFromEntry(entry, template);
    expect(draft.extended).toEqual({ custom: 'old' });
    expect(draft.readings.yueping).toBe('nei5 hou2');
    expect(draft.pos).toEqual(['感嘆詞']);
    expect(draft.etymology).toBe('源自中古漢語「問候」。');

    draft.extended.custom = 'new';
    draft.headword = '您好';
    const result = draftToEntryPatch(draft, template, entry);
    expect(result.errors).toEqual([]);
    expect(result.patch).toMatchObject({
      headword: '您好',
      readings: { yueping: 'nei5 hou2' },
      examples: [{ text: '你好！', translation: 'Hello!', source: 'built-in' }],
      etymology: '源自中古漢語「問候」。',
      extended: { extra: 'keep-me', custom: 'new' },
    });
  });

  it('combines multiple positions in the template order', () => {
    const draft = createEmptyDraft(yueTemplate);
    draft.headword = '跑';
    draft.meanings = [{ language: 'cmn', text: '跑步' }];
    draft.pos = ['動詞', '名詞', '動詞'];

    const result = draftToNewEntry(draft, yueTemplate, 'yue');
    expect(result.errors).toEqual([]);
    expect(result.input?.pos).toBe('名詞、動詞');

    const existing: Entry = { ...existingEntry, pos: '名詞、動詞' };
    expect(createDraftFromEntry(existing, yueTemplate).pos).toEqual(['名詞', '動詞']);
  });

  it('clears empty reading fields while preserving unrelated readings', () => {
    const entry: Entry = {
      ...existingEntry,
      readings: { yueping: 'nei5 hou2', legacy: 'keep' },
    };
    const draft = createDraftFromEntry(entry, yueTemplate);
    draft.readings.yueping = '';
    const result = draftToEntryPatch(draft, yueTemplate, entry);
    expect(result.patch?.readings).toEqual({ legacy: 'keep' });
  });
});
