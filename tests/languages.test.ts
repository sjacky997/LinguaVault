import { describe, expect, it } from 'vitest';
import { LANGUAGES } from '../src/data/languages';
import { FIELD_TEMPLATES, FIELD_TEMPLATE_BY_ID, READING_FIELD_KEYS } from '../src/data/fieldTemplates';
import { meaningLanguageLabel } from '../src/lib/meaningLanguages';

describe('built-in languages', () => {
  it('contains the 20 languages including Mandarin', () => {
    expect(LANGUAGES).toHaveLength(20);
    expect(LANGUAGES.map((language) => language.name)).toEqual([
      '粵語', '客家話', '普通話', '英語', '日語', '韓語', '西班牙語', '阿拉伯語', '法語', '德語',
      '俄語', '印地語', '匈牙利語', '泰語', '史瓦希利語', '越南語', '波蘭語', '希臘語',
      '希伯來語', '拉丁語',
    ]);
  });

  it('has unique ids and contiguous order', () => {
    const ids = LANGUAGES.map((language) => language.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(LANGUAGES.map((language) => language.order)).toEqual(
      LANGUAGES.map((_, index) => index + 1),
    );
  });

  it('marks only Arabic and Hebrew as RTL', () => {
    const rtl = LANGUAGES.filter((language) => language.direction === 'rtl').map((l) => l.id);
    expect(rtl).toEqual(['ar', 'he']);
  });

  it('links every language to a field template', () => {
    for (const language of LANGUAGES) {
      expect(FIELD_TEMPLATE_BY_ID.has(language.fieldTemplateId)).toBe(true);
    }
    expect(FIELD_TEMPLATES).toHaveLength(LANGUAGES.length);
  });
});

describe('field templates', () => {
  const keys = (languageId: string) =>
    FIELD_TEMPLATE_BY_ID.get(languageId)?.fields.map((field) => field.key) ?? [];

  it('includes the common core fields', () => {
    for (const template of FIELD_TEMPLATES) {
      expect(template.fields.map((field) => field.key)).toEqual(
        expect.arrayContaining([
          'headword', 'meanings', 'pos', 'type', 'examples', 'synonyms', 'antonyms', 'usage',
        ]),
      );
    }
  });

  it('includes 語氣助詞 as a POS option', () => {
    for (const template of FIELD_TEMPLATES) {
      const pos = template.fields.find((field) => field.key === 'pos');
      expect(pos?.options).toContain('語氣助詞');
      expect(pos?.options?.indexOf('語氣助詞')).toBe((pos?.options?.indexOf('助詞') ?? -1) + 1);
    }
  });

  it('adds Mandarin pinyin and tone fields', () => {
    expect(keys('cmn')).toEqual(expect.arrayContaining(['pinyin', 'tone']));
  });

  it('labels cmn meanings as 普通話', () => {
    expect(meaningLanguageLabel('cmn')).toBe('普通話');
  });

  it('adds Japanese kana and pitch fields', () => {
    expect(keys('ja')).toEqual(expect.arrayContaining(['kana', 'pitch']));
  });

  it('adds Cantonese Jyutping fields', () => {
    expect(keys('yue')).toEqual(expect.arrayContaining(['yueping', 'tone']));
  });

  it('adds a common optional tags field', () => {
    for (const template of FIELD_TEMPLATES) {
      expect(template.fields.map((field) => field.key)).toContain('tags');
    }
  });

  it('adds an optional romanization fallback for languages without one', () => {
    for (const id of ['es', 'fr', 'de', 'ru', 'hi', 'hu', 'th', 'sw', 'vi', 'pl', 'el', 'la']) {
      expect(keys(id)).toEqual(expect.arrayContaining(['romanization']));
    }
  });

  it('maps reading fields separately from the top-level tone value', () => {
    expect(READING_FIELD_KEYS.has('kana')).toBe(true);
    expect(READING_FIELD_KEYS.has('romanization')).toBe(true);
    expect(READING_FIELD_KEYS.has('tone')).toBe(false);
    for (const key of READING_FIELD_KEYS) {
      expect(FIELD_TEMPLATES.some((template) => template.fields.some((field) => field.key === key))).toBe(
        true,
      );
    }
  });

  it('keeps language-specific fields optional', () => {
    for (const template of FIELD_TEMPLATES) {
      const core = new Set(['headword', 'meanings']);
      for (const field of template.fields) {
        if (!core.has(field.key)) {
          expect(field.required).toBe(false);
        }
      }
    }
  });
});
