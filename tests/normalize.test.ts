import { describe, expect, it } from 'vitest';
import {
  buildEntryKey,
  buildGrammarKey,
  normalizeReadings,
  normalizeText,
} from '../src/lib/normalize';

describe('normalizeText', () => {
  it('applies NFC normalization', () => {
    const decomposed = 'e\u0301';
    expect(normalizeText(decomposed)).toBe('\u00e9');
  });

  it('trims, collapses whitespace and lowercases', () => {
    expect(normalizeText('  Hello   World  ')).toBe('hello world');
  });

  it('keeps CJK text intact', () => {
    expect(normalizeText('日本語')).toBe('日本語');
  });
});

describe('normalizeReadings', () => {
  it('is independent of key order and ignores empty values', () => {
    const a = normalizeReadings({ kana: 'かな', yueping: 'gaa1' });
    const b = normalizeReadings({ yueping: 'gaa1', kana: 'かな', empty: '' });
    expect(a).toBe(b);
  });
});

describe('buildEntryKey', () => {
  it('treats case and whitespace differences as duplicates', () => {
    const a = buildEntryKey({
      languageId: 'en',
      headword: 'Hello',
      readings: { ipa: 'həˈloʊ' },
      pos: 'noun',
      type: 'word',
    });
    const b = buildEntryKey({
      languageId: 'en',
      headword: '  hello ',
      readings: { ipa: 'həˈloʊ' },
      pos: 'noun',
      type: 'word',
    });
    expect(a).toBe(b);
  });

  it('keeps different languages apart', () => {
    const base = { headword: '你好', readings: {}, pos: 'phrase', type: 'word' };
    expect(buildEntryKey({ ...base, languageId: 'yue' })).not.toBe(
      buildEntryKey({ ...base, languageId: 'hak' }),
    );
  });

  it('treats missing and empty pos/type the same', () => {
    const base = { languageId: 'ja', headword: '猫', readings: {} };
    expect(buildEntryKey(base)).toBe(buildEntryKey({ ...base, pos: '', type: '' }));
  });
});

describe('buildGrammarKey', () => {
  it('normalizes title and structure', () => {
    expect(
      buildGrammarKey({ languageId: 'ja', title: 'て いる', structure: 'V + ている' }),
    ).toBe(buildGrammarKey({ languageId: 'ja', title: 'て いる', structure: 'v + ている' }));
  });
});
