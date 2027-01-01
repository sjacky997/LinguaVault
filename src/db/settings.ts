import type { Settings } from '../models/types';
import { getDatabase } from './connection';
import { createDefaultSettings, SETTINGS_KEY } from './schema';

export async function getSettings(): Promise<Settings> {
  const db = await getDatabase();
  return (await db.get('settings', SETTINGS_KEY)) ?? createDefaultSettings();
}

export async function updateSettings(patch: Partial<Settings>): Promise<Settings> {
  const db = await getDatabase();
  const transaction = db.transaction('settings', 'readwrite');
  const current = (await transaction.store.get(SETTINGS_KEY)) ?? createDefaultSettings();
  const next: Settings = { ...current, ...patch };
  await transaction.store.put(next, SETTINGS_KEY);
  await transaction.done;
  return next;
}
