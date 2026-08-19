import { createHash } from "node:crypto";
import { getDb, initDatabase } from "../db";
import type { TranslationResult } from "../types";

export const initCache = initDatabase;

/**
 * Bump when the analysis output changes shape or quality. Together with the
 * engine name this means a cached row is only ever served to the code that
 * produced it — otherwise a glossing fix stays invisible behind old rows.
 */
const ANALYSIS_VERSION = 6;

export const cacheKey = (text: string, source: string, target: string, engine: string) =>
  createHash("sha256")
    .update(`v${ANALYSIS_VERSION}:${engine}:${source}:${target}:${text.trim()}`)
    .digest("hex")
    .slice(0, 32);

export async function readCache(id: string): Promise<TranslationResult | null> {
  try {
    await initDatabase();
    const db = await getDb();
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
    await initDatabase();
    const db = await getDb();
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
    await initDatabase();
    const db = await getDb();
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
