import { buildEntryKey, buildGrammarKey, normalizeText } from '../lib/normalize';
import type { Entry, EntrySource, Example, Grammar, Tag, TagScope } from '../models/types';

export interface NewEntryInput {
  id?: string;
  languageId: string;
  headword: string;
  readings: Record<string, string>;
  meanings: Record<string, string[]>;
  pos?: string;
  type?: string;
  tone?: string;
  examples?: Example[];
  synonyms?: string[];
  antonyms?: string[];
  usage?: string;
  etymology?: string;
  extended?: Record<string, unknown>;
  tags?: string[];
}

export type EntryPatch = Partial<Omit<NewEntryInput, 'id'>>;

export interface NewGrammarInput {
  id?: string;
  languageId: string;
  title: string;
  structure: string;
  explanation: string;
  examples?: Example[];
  tags?: string[];
}

export type GrammarPatch = Partial<Omit<NewGrammarInput, 'id'>>;

export interface NewTagInput {
  id?: string;
  name: string;
  color: string;
  scope: TagScope;
}

export interface EntryMeta {
  id: string;
  source: EntrySource;
  createdAt: string;
  updatedAt: string;
}

export interface GrammarMeta {
  id: string;
  createdAt: string;
  updatedAt: string;
}

function definedOnly<T extends object>(value: T): Partial<T> {
  const result: Partial<T> = {};
  for (const [key, item] of Object.entries(value)) {
    if (item !== undefined) {
      (result as Record<string, unknown>)[key] = item;
    }
  }
  return result;
}

function withDerivedEntryKeys(entry: Entry): Entry {
  return {
    ...entry,
    headwordNormalized: normalizeText(entry.headword),
    entryKey: buildEntryKey({
      languageId: entry.languageId,
      headword: entry.headword,
      readings: entry.readings,
      pos: entry.pos,
      type: entry.type,
    }),
  };
}

export function buildEntryRecord(input: NewEntryInput, meta: EntryMeta): Entry {
  return withDerivedEntryKeys({
    id: meta.id,
    languageId: input.languageId,
    headword: input.headword,
    headwordNormalized: '',
    entryKey: '',
    readings: input.readings ?? {},
    meanings: input.meanings ?? {},
    pos: input.pos,
    type: input.type,
    tone: input.tone,
    examples: input.examples ?? [],
    synonyms: input.synonyms ?? [],
    antonyms: input.antonyms ?? [],
    usage: input.usage,
    etymology: input.etymology,
    extended: input.extended ?? {},
    tags: input.tags ?? [],
    source: meta.source,
    createdAt: meta.createdAt,
    updatedAt: meta.updatedAt,
  });
}

export function applyEntryPatch(existing: Entry, patch: EntryPatch, updatedAt: string): Entry {
  const merged: Entry = {
    ...existing,
    ...definedOnly(patch),
    updatedAt,
  };
  return withDerivedEntryKeys({
    ...merged,
    examples: merged.examples ?? [],
    synonyms: merged.synonyms ?? [],
    antonyms: merged.antonyms ?? [],
    extended: merged.extended ?? {},
    tags: merged.tags ?? [],
  });
}

function withGrammarKey(grammar: Grammar): Grammar {
  return {
    ...grammar,
    grammarKey: buildGrammarKey({
      languageId: grammar.languageId,
      title: grammar.title,
      structure: grammar.structure,
    }),
  };
}

export function buildGrammarRecord(input: NewGrammarInput, meta: GrammarMeta): Grammar {
  return withGrammarKey({
    id: meta.id,
    languageId: input.languageId,
    grammarKey: '',
    title: input.title,
    structure: input.structure,
    explanation: input.explanation,
    examples: input.examples ?? [],
    tags: input.tags ?? [],
    createdAt: meta.createdAt,
    updatedAt: meta.updatedAt,
  });
}

export function applyGrammarPatch(
  existing: Grammar,
  patch: GrammarPatch,
  updatedAt: string,
): Grammar {
  const merged: Grammar = {
    ...existing,
    ...definedOnly(patch),
    updatedAt,
  };
  return withGrammarKey({
    ...merged,
    examples: merged.examples ?? [],
    tags: merged.tags ?? [],
  });
}

export function buildTagRecord(input: NewTagInput, id: string): Tag {
  return {
    id,
    name: input.name,
    nameNormalized: normalizeText(input.name),
    color: input.color,
    scope: input.scope,
  };
}
