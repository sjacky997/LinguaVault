import type { Concept } from '../models/types';
import { getDatabase } from './connection';

export async function listConcepts(): Promise<Concept[]> {
  const db = await getDatabase();
  return db.getAll('concepts');
}

export async function getConcept(id: string): Promise<Concept | undefined> {
  const db = await getDatabase();
  return db.get('concepts', id);
}

export async function countConcepts(): Promise<number> {
  const db = await getDatabase();
  return db.count('concepts');
}

/** Concepts that reference an entry, used by search and entry detail views. */
export async function getConceptsForEntry(entryId: string): Promise<Concept[]> {
  const concepts = await listConcepts();
  return concepts.filter(
    (concept) =>
      concept.entryIds.includes(entryId) ||
      Object.values(concept.languageMap).includes(entryId),
  );
}

export async function putConcept(concept: Concept): Promise<void> {
  const db = await getDatabase();
  await db.put('concepts', concept);
}

export async function deleteConcept(id: string): Promise<boolean> {
  const db = await getDatabase();
  const existing = await db.get('concepts', id);
  if (!existing) return false;
  await db.delete('concepts', id);
  return true;
}
