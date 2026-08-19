import { createClient, type Client } from "@libsql/client";
import { mkdir } from "node:fs/promises";
import { dirname } from "node:path";
import { config } from "./config";

let client: Client | null = null;
let ready: Promise<void> | null = null;

/**
 * One libSQL connection for the engine cache and the personal library.
 * File-backed by default (`server/data/translations.db`). Point DATABASE_URL
 * at Turso later — the schema is the same.
 */
export async function getDb(): Promise<Client> {
  if (client) return client;

  if (config.database.url.startsWith("file:")) {
    await mkdir(dirname(config.database.url.replace("file:", "")), { recursive: true });
  }

  client = createClient({
    url: config.database.url,
    ...(config.database.authToken ? { authToken: config.database.authToken } : {}),
  });
  return client;
}

export function initDatabase(): Promise<void> {
  ready ??= (async () => {
    const db = await getDb();

    await db.execute(`
      CREATE TABLE IF NOT EXISTS translations (
        id TEXT PRIMARY KEY,
        sourceLanguage TEXT NOT NULL,
        targetLanguage TEXT NOT NULL,
        sourceText TEXT NOT NULL,
        engine TEXT NOT NULL,
        result TEXT NOT NULL,
        createdAt TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        hits INTEGER NOT NULL DEFAULT 1
      )
    `);
    await db.execute(
      `CREATE INDEX IF NOT EXISTS idx_source_target ON translations(sourceLanguage, targetLanguage)`,
    );
    await db.execute(`CREATE INDEX IF NOT EXISTS idx_created ON translations(createdAt DESC)`);

    await db.execute(`
      CREATE TABLE IF NOT EXISTS saved_translations (
        id TEXT PRIMARY KEY,
        fingerprint TEXT NOT NULL UNIQUE,
        sourceLanguage TEXT NOT NULL,
        targetLanguage TEXT NOT NULL,
        sourceText TEXT NOT NULL,
        fullTranslation TEXT NOT NULL,
        result TEXT NOT NULL,
        createdAt TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `);
    await db.execute(
      `CREATE INDEX IF NOT EXISTS idx_saved_tr_lang ON saved_translations(sourceLanguage, createdAt DESC)`,
    );

    await db.execute(`
      CREATE TABLE IF NOT EXISTS saved_words (
        id TEXT PRIMARY KEY,
        fingerprint TEXT NOT NULL UNIQUE,
        kind TEXT NOT NULL,
        source TEXT NOT NULL,
        gloss TEXT NOT NULL DEFAULT '',
        pos TEXT NOT NULL DEFAULT '',
        tags TEXT NOT NULL DEFAULT '[]',
        phonetic TEXT NOT NULL DEFAULT '',
        sourceLanguage TEXT NOT NULL,
        targetLanguage TEXT NOT NULL,
        span TEXT,
        parentSentence TEXT NOT NULL DEFAULT '',
        parentId TEXT,
        createdAt TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `);
    await db.execute(
      `CREATE INDEX IF NOT EXISTS idx_saved_words_lang ON saved_words(sourceLanguage, createdAt DESC)`,
    );
  })();

  return ready;
}
