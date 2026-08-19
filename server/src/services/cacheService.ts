import { createClient, type Client } from "@libsql/client";
import { createHash } from "node:crypto";
import { mkdir } from "node:fs/promises";
import { dirname } from "node:path";
import { config } from "../config";
import type { TranslationResult } from "../types";

let client: Client | null = null;
let ready: Promise<void> | null = null;

/** Same file-backed API as Turso; set DATABASE_URL to a libsql:// URL to switch. */
async function connect(): Promise<Client> {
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

export function initCache(): Promise<void> {
  ready ??= (async () => {
    const db = await connect();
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
  })();

  return ready;
}

/**
 * Bump when the analysis output changes shape or quality. Together with the
 * engine name this means a cached row is only ever served to the code that
 * produced it — otherwise a glossing fix stays invisible behind old rows.
 */
const ANALYSIS_VERSION = 2;

export const cacheKey = (text: string, source: string, target: string, engine: string) =>
  createHash("sha256")
    .update(`v${ANALYSIS_VERSION}:${engine}:${source}:${target}:${text.trim()}`)
    .digest("hex")
    .slice(0, 32);

export async function readCache(id: string): Promise<TranslationResult | null> {
  try {
    await initCache();
    const db = await connect();
    const { rows } = await db.execute({
      sql: "SELECT result FROM translations WHERE id = ? LIMIT 1",
      args: [id],
    });
    if (rows.length === 0) return null;

    await db.execute({ sql: "UPDATE translations SET hits = hits + 1 WHERE id = ?", args: [id] });
    return JSON.parse(String(rows[0]!.result)) as TranslationResult;
  } catch (error) {
    // A cache miss must never fail the request.
    console.warn("[cache] read failed:", error instanceof Error ? error.message : error);
    return null;
  }
}

export async function writeCache(id: string, result: TranslationResult): Promise<void> {
  try {
    await initCache();
    const db = await connect();
    await db.execute({
      sql: `INSERT INTO translations (id, sourceLanguage, targetLanguage, sourceText, engine, result)
            VALUES (?, ?, ?, ?, ?, ?)
            ON CONFLICT(id) DO UPDATE SET hits = hits + 1`,
      args: [
        id,
        result.sourceLanguage,
        result.targetLanguage,
        result.input,
        result.engine,
        JSON.stringify(result),
      ],
    });
  } catch (error) {
    console.warn("[cache] write failed:", error instanceof Error ? error.message : error);
  }
}

export interface CacheEntry {
  id: string;
  sourceLanguage: string;
  targetLanguage: string;
  sourceText: string;
  fullTranslation: string;
  hits: number;
  createdAt: string;
}

export async function recentTranslations(limit = 12): Promise<CacheEntry[]> {
  try {
    await initCache();
    const db = await connect();
    const { rows } = await db.execute({
      sql: `SELECT id, sourceLanguage, targetLanguage, sourceText, result, hits, createdAt
            FROM translations ORDER BY createdAt DESC LIMIT ?`,
      args: [Math.min(limit, 50)],
    });

    return rows.map((row) => ({
      id: String(row.id),
      sourceLanguage: String(row.sourceLanguage),
      targetLanguage: String(row.targetLanguage),
      sourceText: String(row.sourceText),
      fullTranslation: (JSON.parse(String(row.result)) as TranslationResult).fullTranslation,
      hits: Number(row.hits),
      createdAt: String(row.createdAt),
    }));
  } catch {
    return [];
  }
}
