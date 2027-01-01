import type { Grammar } from '../models/types';
import { getDatabase } from './connection';
import { RecordNotFoundError, rethrowConstraint } from './errors';
import {
  applyGrammarPatch,
  buildGrammarRecord,
  type GrammarPatch,
  type NewGrammarInput,
} from './records';

const GRAMMAR_DUPLICATE_MESSAGE = '已存在相同語言、標題與結構的語法點。';

function sortGrammars(grammars: Grammar[]): Grammar[] {
  return [...grammars].sort((a, b) => a.title.localeCompare(b.title) || a.id.localeCompare(b.id));
}

export async function getGrammar(id: string): Promise<Grammar | undefined> {
  const db = await getDatabase();
  return db.get('grammars', id);
}

export async function listGrammars(): Promise<Grammar[]> {
  const db = await getDatabase();
  return sortGrammars(await db.getAll('grammars'));
}

export async function listGrammarsByLanguage(languageId: string): Promise<Grammar[]> {
  const db = await getDatabase();
  return sortGrammars(await db.getAllFromIndex('grammars', 'by-language', languageId));
}

export async function countGrammars(): Promise<number> {
  const db = await getDatabase();
  return db.count('grammars');
}

export async function createGrammar(input: NewGrammarInput): Promise<Grammar> {
  const db = await getDatabase();
  const timestamp = new Date().toISOString();
  const record = buildGrammarRecord(input, {
    id: input.id ?? crypto.randomUUID(),
    createdAt: timestamp,
    updatedAt: timestamp,
  });

  try {
    await db.put('grammars', record);
  } catch (error) {
    rethrowConstraint(error, 'grammar', GRAMMAR_DUPLICATE_MESSAGE);
  }
  return record;
}

export async function updateGrammar(id: string, patch: GrammarPatch): Promise<Grammar> {
  const db = await getDatabase();
  const existing = await db.get('grammars', id);
  if (!existing) {
    throw new RecordNotFoundError('grammar', `找不到語法點 ${id}。`);
  }

  const updated = applyGrammarPatch(existing, patch, new Date().toISOString());
  try {
    await db.put('grammars', updated);
  } catch (error) {
    rethrowConstraint(error, 'grammar', GRAMMAR_DUPLICATE_MESSAGE);
  }
  return updated;
}

export async function deleteGrammar(id: string): Promise<boolean> {
  const db = await getDatabase();
  const existing = await db.get('grammars', id);
  if (!existing) return false;
  await db.delete('grammars', id);
  return true;
}
