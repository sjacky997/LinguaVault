import { deleteDB, openDB } from 'idb';
import type { IDBPDatabase } from 'idb';
import {
  createDefaultSettings,
  DB_NAME,
  DB_VERSION,
  SETTINGS_KEY,
  upgradeLinguaVaultDatabase,
  type LinguaVaultDB,
} from './schema';
import {
  ensureBuiltinData,
  migrateEntryEtymologyField,
  migrateLegacyBuiltinTimestamps,
  migrateMandarinLanguage,
  migratePosOptions,
  migratePukGaaiEntry,
  migrateTagsField,
  migrateTigerCrabEntry,
  migrateTigerCrabTags,
  type SeedLoader,
} from './seed';

let databasePromise: Promise<IDBPDatabase<LinguaVaultDB>> | null = null;
let initializationPromise: Promise<IDBPDatabase<LinguaVaultDB>> | null = null;

export function getDatabase(): Promise<IDBPDatabase<LinguaVaultDB>> {
  if (!databasePromise) {
    const promise = openDB<LinguaVaultDB>(DB_NAME, DB_VERSION, {
      upgrade: (db, oldVersion) => upgradeLinguaVaultDatabase(db, oldVersion),
    });
    databasePromise = promise;
    void promise.catch(() => {
      if (databasePromise === promise) databasePromise = null;
    });
  }
  return databasePromise;
}

export interface InitializeDatabaseOptions {
  seedLoader?: SeedLoader;
}

/**
 * Opens the database, seeds built-in data on first run, and ensures the app
 * settings record exists. The returned promise is shared so concurrent callers
 * (app bootstrap, Dashboard, Settings) do not seed twice.
 */
export function initializeDatabase(
  options: InitializeDatabaseOptions = {},
): Promise<IDBPDatabase<LinguaVaultDB>> {
  if (!initializationPromise) {
    const run = (async () => {
      const db = await getDatabase();
      await ensureBuiltinData(db, options.seedLoader);
      await migrateTigerCrabEntry(db, options.seedLoader);
      await migrateTigerCrabTags(db, options.seedLoader);
      await migratePukGaaiEntry(db, options.seedLoader);
      await migrateMandarinLanguage(db, options.seedLoader);
      await migrateEntryEtymologyField(db);
      await migrateTagsField(db);
      await migratePosOptions(db);
      await migrateLegacyBuiltinTimestamps(db);
      const settings = await db.get('settings', SETTINGS_KEY);
      if (!settings) {
        await db.put('settings', createDefaultSettings(), SETTINGS_KEY);
      }
      return db;
    })();
    initializationPromise = run;
    void run.catch(() => {
      if (initializationPromise === run) initializationPromise = null;
    });
  }
  return initializationPromise;
}

export async function closeDatabase(): Promise<void> {
  const pendingInit = initializationPromise;
  const pendingDb = databasePromise;
  initializationPromise = null;
  databasePromise = null;

  if (pendingInit) {
    try {
      await pendingInit;
    } catch {
      // Initialization errors are surfaced by initializeDatabase callers.
    }
  }
  if (pendingDb) {
    try {
      (await pendingDb).close();
    } catch {
      // The connection may already be closed.
    }
  }
}

export async function deleteDatabase(): Promise<void> {
  await closeDatabase();
  await deleteDB(DB_NAME);
}
