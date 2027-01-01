import type { Tag, TagScope } from '../models/types';
import { getDatabase } from './connection';
import { RecordNotFoundError, rethrowConstraint } from './errors';
import { buildTagRecord, type NewTagInput } from './records';

const TAG_DUPLICATE_MESSAGE = '已有同名標籤。';

export async function listTags(): Promise<Tag[]> {
  const db = await getDatabase();
  const tags = await db.getAll('tags');
  return tags.sort((a, b) => a.nameNormalized.localeCompare(b.nameNormalized));
}

export async function listTagsByScope(scope: TagScope): Promise<Tag[]> {
  const db = await getDatabase();
  const tags = await db.getAllFromIndex('tags', 'by-scope', scope);
  return tags.sort((a, b) => a.nameNormalized.localeCompare(b.nameNormalized));
}

export async function getTag(id: string): Promise<Tag | undefined> {
  const db = await getDatabase();
  return db.get('tags', id);
}

export async function createTag(input: NewTagInput): Promise<Tag> {
  const db = await getDatabase();
  const record = buildTagRecord(input, input.id ?? crypto.randomUUID());
  try {
    await db.put('tags', record);
  } catch (error) {
    rethrowConstraint(error, 'tag', TAG_DUPLICATE_MESSAGE);
  }
  return record;
}

export interface TagPatch {
  name?: string;
  color?: string;
  scope?: TagScope;
}

export async function updateTag(id: string, patch: TagPatch): Promise<Tag> {
  const db = await getDatabase();
  const existing = await db.get('tags', id);
  if (!existing) {
    throw new RecordNotFoundError('tag', `找不到標籤 ${id}。`);
  }

  const updated = buildTagRecord(
    {
      id,
      name: patch.name ?? existing.name,
      color: patch.color ?? existing.color,
      scope: patch.scope ?? existing.scope,
    },
    id,
  );
  try {
    await db.put('tags', updated);
  } catch (error) {
    rethrowConstraint(error, 'tag', TAG_DUPLICATE_MESSAGE);
  }
  return updated;
}

export async function deleteTag(id: string): Promise<boolean> {
  const db = await getDatabase();
  const existing = await db.get('tags', id);
  if (!existing) return false;
  await db.delete('tags', id);
  return true;
}
