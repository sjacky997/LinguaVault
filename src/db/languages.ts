import type { FieldTemplate, Language } from '../models/types';
import { getDatabase } from './connection';

export async function listLanguages(): Promise<Language[]> {
  const db = await getDatabase();
  const languages = await db.getAll('languages');
  return languages.sort((a, b) => a.order - b.order);
}

export async function getLanguage(id: string): Promise<Language | undefined> {
  const db = await getDatabase();
  return db.get('languages', id);
}

export async function listFieldTemplates(): Promise<FieldTemplate[]> {
  const db = await getDatabase();
  return db.getAll('fieldTemplates');
}

export async function getFieldTemplate(id: string): Promise<FieldTemplate | undefined> {
  const db = await getDatabase();
  return db.get('fieldTemplates', id);
}
