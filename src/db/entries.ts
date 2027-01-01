import type { Entry } from '../models/types';
import { getDatabase } from './connection';
import { RecordNotFoundError, rethrowConstraint } from './errors';
import { applyEntryPatch, buildEntryRecord, type EntryPatch, type NewEntryInput } from './records';

const ENTRY_DUPLICATE_MESSAGE = '已存在相同語言、詞彙、讀音、詞性與類型的詞條。';

function sortEntries(entries: Entry[]): Entry[] {
  return [...entries].sort(
    (a, b) =>
      a.headwordNormalized.localeCompare(b.headwordNormalized) || a.id.localeCompare(b.id),
  );
}

export async function getEntry(id: string): Promise<Entry | undefined> {
  const db = await getDatabase();
  return db.get('entries', id);
}

export async function listEntries(): Promise<Entry[]> {
  const db = await getDatabase();
  return sortEntries(await db.getAll('entries'));
}

export async function listEntriesByLanguage(languageId: string): Promise<Entry[]> {
  const db = await getDatabase();
  return sortEntries(await db.getAllFromIndex('entries', 'by-language', languageId));
}

export async function countEntries(): Promise<number> {
  const db = await getDatabase();
  return db.count('entries');
}

export async function createEntry(input: NewEntryInput): Promise<Entry> {
  const db = await getDatabase();
  const timestamp = new Date().toISOString();
  const record = buildEntryRecord(input, {
    id: input.id ?? crypto.randomUUID(),
    source: 'manual',
    createdAt: timestamp,
    updatedAt: timestamp,
  });

  try {
    await db.put('entries', record);
  } catch (error) {
    rethrowConstraint(error, 'entry', ENTRY_DUPLICATE_MESSAGE);
  }
  return record;
}

export async function updateEntry(id: string, patch: EntryPatch): Promise<Entry> {
  const db = await getDatabase();
  const existing = await db.get('entries', id);
  if (!existing) {
    throw new RecordNotFoundError('entry', `找不到詞條 ${id}。`);
  }

  const updated = applyEntryPatch(existing, patch, new Date().toISOString());
  try {
    await db.put('entries', updated);
  } catch (error) {
    rethrowConstraint(error, 'entry', ENTRY_DUPLICATE_MESSAGE);
  }
  return updated;
}

/** Deletes an entry together with its favorite and any concept references. */
export async function deleteEntry(id: string): Promise<boolean> {
  const db = await getDatabase();
  const transaction = db.transaction(['entries', 'favorites', 'concepts'], 'readwrite');

  const existing = await transaction.objectStore('entries').get(id);
  if (!existing) {
    await transaction.done;
    return false;
  }

  await transaction.objectStore('entries').delete(id);
  await transaction.objectStore('favorites').delete(id);

  const concepts = await transaction.objectStore('concepts').getAll();
  for (const concept of concepts) {
    const entryIds = concept.entryIds.filter((entryId) => entryId !== id);
    const languageMap = Object.fromEntries(
      Object.entries(concept.languageMap).filter(([, entryId]) => entryId !== id),
    );
    const changed =
      entryIds.length !== concept.entryIds.length ||
      Object.keys(languageMap).length !== Object.keys(concept.languageMap).length;
    if (changed) {
      await transaction.objectStore('concepts').put({ ...concept, entryIds, languageMap });
    }
  }

  await transaction.done;
  return true;
}
