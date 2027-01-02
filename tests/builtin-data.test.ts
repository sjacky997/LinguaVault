import { describe, expect, it } from 'vitest';
import languagesJson from '../public/data/languages.json';
import fieldTemplatesJson from '../public/data/field-templates.json';
import entriesJson from '../public/data/builtin-entries.json';
import conceptsJson from '../public/data/builtin-concepts.json';
import { LANGUAGES } from '../src/data/languages';
import { FIELD_TEMPLATE_BY_ID, FIELD_TEMPLATES } from '../src/data/fieldTemplates';
import { validateSeedData, type BuiltinEntrySeed } from '../src/db/seed';
import type { Concept, FieldTemplate, Language } from '../src/models/types';

const seedData = {
  languages: languagesJson as unknown as Language[],
  fieldTemplates: fieldTemplatesJson as unknown as FieldTemplate[],
  entries: entriesJson as unknown as BuiltinEntrySeed[],
  concepts: conceptsJson as unknown as Concept[],
};

describe('built-in JSON files', () => {
  it('match the TypeScript language and template definitions', () => {
    expect(seedData.languages).toEqual(LANGUAGES);
    expect(seedData.fieldTemplates).toEqual(FIELD_TEMPLATES);
  });

  it('passes seed validation', () => {
    expect(() => validateSeedData(seedData)).not.toThrow();
  });

  it('contains a greeting entry for every language plus the tiger-crab example', () => {
    const entryLanguages = new Set(seedData.entries.map((entry) => entry.languageId));
    expect(entryLanguages).toEqual(new Set(LANGUAGES.map((language) => language.id)));
    expect(seedData.entries).toHaveLength(22);
  });

  it('includes the Mandarin greeting with pinyin and tone', () => {
    const entry = seedData.entries.find((item) => item.id === 'builtin-greeting-zh');
    expect(entry).toBeDefined();
    expect(entry?.languageId).toBe('cmn');
    expect(entry?.readings).toEqual({ pinyin: 'nǐ hǎo' });
    expect(entry?.tone).toBe('3-3');
  });

  it('includes the 仆街 profanity example with tags', () => {
    const entry = seedData.entries.find((item) => item.id === 'builtin-puk-gaai-yue');
    expect(entry).toBeDefined();
    expect(entry?.headword).toBe('仆街');
    expect(entry?.pos).toBe('動詞、名詞、形容詞、感嘆詞');
    expect(entry?.readings).toEqual({ yueping: 'puk gaai' });
    expect(entry?.tone).toBe('1-1');
    expect(entry?.tags).toEqual(['粗口', '罵人', '口語', '語氣']);
    expect(entry?.meanings.cmn).toHaveLength(4);
    expect(entry?.examples).toHaveLength(4);
    expect(entry?.etymology).toContain('仆倒');
  });

  it('uses only readings fields that exist in the language template', () => {
    for (const entry of seedData.entries) {
      const language = LANGUAGES.find((item) => item.id === entry.languageId);
      const template = language ? FIELD_TEMPLATE_BY_ID.get(language.fieldTemplateId) : undefined;
      const allowed = new Set(template?.fields.map((field) => field.key) ?? []);
      for (const key of Object.keys(entry.readings)) {
        expect(allowed.has(key), `${entry.id} reading "${key}"`).toBe(true);
      }
    }
  });

  it('links the greeting concept to all 20 greeting entries', () => {
    const concept = seedData.concepts[0];
    const greetingIds = new Set(
      seedData.entries
        .filter((entry) => entry.id.startsWith('builtin-greeting-'))
        .map((entry) => entry.id),
    );
    expect(concept?.entryIds).toHaveLength(20);
    expect(Object.keys(concept?.languageMap ?? {})).toHaveLength(20);
    expect(new Set(concept?.entryIds)).toEqual(greetingIds);
  });

  it('includes the 老虎蟹 multi-POS example', () => {
    const entry = seedData.entries.find((item) => item.id === 'builtin-tiger-crab-yue');
    expect(entry).toBeDefined();
    expect(entry?.headword).toBe('老虎蟹');
    expect(entry?.pos).toBe('名詞、語氣助詞');
    expect(entry?.meanings.cmn).toHaveLength(2);
    expect(entry?.etymology).toContain('粗口');
    expect(entry?.examples).toHaveLength(2);
    expect(entry?.readings).toEqual({ yueping: 'lou fu haai' });
    expect(entry?.tone).toBe('5-2-5');
    expect(entry?.tags).toEqual(['俗語', '口語', '語氣']);
  });

  it('rejects duplicate seed entries', () => {
    const firstEntry = seedData.entries[0]!;
    const duplicateId = { ...firstEntry, id: 'builtin-greeting-en' };
    expect(() =>
      validateSeedData({ ...seedData, entries: [...seedData.entries, duplicateId] }),
    ).toThrow(/id 重複/);

    const duplicateKey = { ...firstEntry, id: 'builtin-greeting-yue-copy' };
    expect(() =>
      validateSeedData({ ...seedData, entries: [...seedData.entries, duplicateKey] }),
    ).toThrow(/唯一鍵重複/);
  });

  it('rejects concepts with dangling entry references', () => {
    const concept = seedData.concepts[0]!;
    expect(() =>
      validateSeedData({
        ...seedData,
        concepts: [{ ...concept, entryIds: ['missing-entry'] }],
      }),
    ).toThrow(/不存在的詞條/);
  });
});
