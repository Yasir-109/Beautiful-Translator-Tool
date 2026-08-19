import { getDb, initDatabase } from "../db";
import type { TranslationResult } from "../types";

export type SavedWordKind = "word" | "phrase" | "idiom" | "slang" | "proverb" | "colloquial";

export interface SavedTranslationSummary {
  id: string;
  fingerprint: string;
  sourceLanguage: string;
  targetLanguage: string;
  sourceText: string;
  fullTranslation: string;
  createdAt: string;
}

export interface SavedTranslation extends SavedTranslationSummary {
  result: TranslationResult;
}

export interface SavedWord {
  id: string;
  fingerprint: string;
  kind: SavedWordKind;
  source: string;
  gloss: string;
  pos: string;
  tags: string[];
  phonetic: string;
  sourceLanguage: string;
  targetLanguage: string;
  span: [number, number] | null;
  parentSentence: string;
  parentId: string | null;
  createdAt: string;
}

export interface SaveWordInput {
  kind: SavedWordKind;
  source: string;
  gloss?: string;
  pos?: string;
  tags?: string[];
  phonetic?: string;
  sourceLanguage: string;
  targetLanguage: string;
  span?: [number, number] | null;
  parentSentence?: string;
  parentId?: string | null;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

export const lineFingerprint = (sourceLanguage: string, targetLanguage: string, sourceText: string) =>
  `${sourceLanguage}:${targetLanguage}:${sourceText.trim()}`;

export const wordFingerprint = (
  sourceLanguage: string,
  targetLanguage: string,
  kind: string,
  source: string,
) => `${sourceLanguage}:${targetLanguage}:${kind}:${source.trim().toLowerCase()}`;

function asTranslation(value: unknown): TranslationResult {
  if (!isRecord(value) || typeof value.input !== "string" || !Array.isArray(value.wordByWord)) {
    throw new LibraryError(400, "That breakdown could not be kept — it was missing the sentence.");
  }
  return value as unknown as TranslationResult;
}

function parseTags(raw: string): string[] {
  try {
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

function parseSpan(raw: unknown): [number, number] | null {
  if (typeof raw !== "string" || !raw) return null;
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (Array.isArray(parsed) && parsed.length === 2) {
      return [Number(parsed[0]), Number(parsed[1])];
    }
  } catch {
    /* ignore */
  }
  return null;
}

function mapWord(row: Record<string, unknown>): SavedWord {
  return {
    id: String(row.id),
    fingerprint: String(row.fingerprint),
    kind: String(row.kind) as SavedWordKind,
    source: String(row.source),
    gloss: String(row.gloss ?? ""),
    pos: String(row.pos ?? ""),
    tags: parseTags(String(row.tags ?? "[]")),
    phonetic: String(row.phonetic ?? ""),
    sourceLanguage: String(row.sourceLanguage),
    targetLanguage: String(row.targetLanguage),
    span: parseSpan(row.span),
    parentSentence: String(row.parentSentence ?? ""),
    parentId: row.parentId == null ? null : String(row.parentId),
    createdAt: String(row.createdAt),
  };
}

export class LibraryError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

const KINDS = new Set<SavedWordKind>(["word", "phrase", "idiom", "slang", "proverb", "colloquial"]);

export async function keepTranslation(raw: unknown): Promise<{ entry: SavedTranslation; created: boolean }> {
  await initDatabase();
  const result = asTranslation(raw);
  const fingerprint = lineFingerprint(result.sourceLanguage, result.targetLanguage, result.input);
  const db = await getDb();

  const existing = await db.execute({
    sql: "SELECT id, createdAt FROM saved_translations WHERE fingerprint = ? LIMIT 1",
    args: [fingerprint],
  });

  if (existing.rows[0]) {
    const id = String(existing.rows[0].id);
    await db.execute({
      sql: `UPDATE saved_translations
            SET result = ?, fullTranslation = ?, sourceText = ?
            WHERE id = ?`,
      args: [JSON.stringify(result), result.fullTranslation ?? "", result.input, id],
    });
    const entry = await getTranslation(id);
    return { entry: entry!, created: false };
  }

  const id = crypto.randomUUID();
  await db.execute({
    sql: `INSERT INTO saved_translations
            (id, fingerprint, sourceLanguage, targetLanguage, sourceText, fullTranslation, result)
          VALUES (?, ?, ?, ?, ?, ?, ?)`,
    args: [
      id,
      fingerprint,
      result.sourceLanguage,
      result.targetLanguage,
      result.input,
      result.fullTranslation ?? "",
      JSON.stringify(result),
    ],
  });

  const entry = await getTranslation(id);
  return { entry: entry!, created: true };
}

export async function listTranslations(query?: string, lang?: string): Promise<SavedTranslationSummary[]> {
  await initDatabase();
  const db = await getDb();
  const needle = query?.trim().toLowerCase() ?? "";
  const { rows } = await db.execute({
    sql: `SELECT id, fingerprint, sourceLanguage, targetLanguage, sourceText, fullTranslation, createdAt
          FROM saved_translations
          ORDER BY createdAt DESC`,
  });

  return rows
    .map((row) => ({
      id: String(row.id),
      fingerprint: String(row.fingerprint),
      sourceLanguage: String(row.sourceLanguage),
      targetLanguage: String(row.targetLanguage),
      sourceText: String(row.sourceText),
      fullTranslation: String(row.fullTranslation),
      createdAt: String(row.createdAt),
    }))
    .filter((entry) => {
      if (lang && entry.sourceLanguage !== lang) return false;
      if (!needle) return true;
      return (
        entry.sourceText.toLowerCase().includes(needle) ||
        entry.fullTranslation.toLowerCase().includes(needle)
      );
    });
}

export async function getTranslation(id: string): Promise<SavedTranslation | null> {
  await initDatabase();
  const db = await getDb();
  const { rows } = await db.execute({
    sql: `SELECT id, fingerprint, sourceLanguage, targetLanguage, sourceText, fullTranslation, result, createdAt
          FROM saved_translations WHERE id = ? LIMIT 1`,
    args: [id],
  });
  const row = rows[0];
  if (!row) return null;
  return {
    id: String(row.id),
    fingerprint: String(row.fingerprint),
    sourceLanguage: String(row.sourceLanguage),
    targetLanguage: String(row.targetLanguage),
    sourceText: String(row.sourceText),
    fullTranslation: String(row.fullTranslation),
    createdAt: String(row.createdAt),
    result: JSON.parse(String(row.result)) as TranslationResult,
  };
}

export async function forgetTranslation(id: string): Promise<boolean> {
  await initDatabase();
  const db = await getDb();
  const { rowsAffected } = await db.execute({
    sql: "DELETE FROM saved_translations WHERE id = ?",
    args: [id],
  });
  return rowsAffected > 0;
}

export async function keepWord(input: SaveWordInput): Promise<{ entry: SavedWord; created: boolean }> {
  await initDatabase();
  const source = input.source.trim();
  if (!source) throw new LibraryError(400, "Nothing to keep — that card has no source form.");
  if (!KINDS.has(input.kind)) throw new LibraryError(400, "That kind of card cannot be kept.");
  if (!input.sourceLanguage || !input.targetLanguage) {
    throw new LibraryError(400, "A kept word needs a language pair.");
  }

  const fingerprint = wordFingerprint(input.sourceLanguage, input.targetLanguage, input.kind, source);
  const db = await getDb();
  const gloss = input.gloss ?? "";
  const tags = JSON.stringify(input.tags ?? []);
  const span = input.span ? JSON.stringify(input.span) : null;

  const existing = await db.execute({
    sql: "SELECT id FROM saved_words WHERE fingerprint = ? LIMIT 1",
    args: [fingerprint],
  });

  if (existing.rows[0]) {
    const id = String(existing.rows[0].id);
    await db.execute({
      sql: `UPDATE saved_words
            SET gloss = ?, pos = ?, tags = ?, phonetic = ?, span = ?,
                parentSentence = ?, parentId = ?
            WHERE id = ?`,
      args: [
        gloss,
        input.pos ?? "",
        tags,
        input.phonetic ?? "",
        span,
        input.parentSentence ?? "",
        input.parentId ?? null,
        id,
      ],
    });
    const entry = await getWord(id);
    return { entry: entry!, created: false };
  }

  const id = crypto.randomUUID();
  await db.execute({
    sql: `INSERT INTO saved_words
            (id, fingerprint, kind, source, gloss, pos, tags, phonetic,
             sourceLanguage, targetLanguage, span, parentSentence, parentId)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    args: [
      id,
      fingerprint,
      input.kind,
      source,
      gloss,
      input.pos ?? "",
      tags,
      input.phonetic ?? "",
      input.sourceLanguage,
      input.targetLanguage,
      span,
      input.parentSentence ?? "",
      input.parentId ?? null,
    ],
  });
  const entry = await getWord(id);
  return { entry: entry!, created: true };
}

export async function listWords(query?: string, lang?: string): Promise<SavedWord[]> {
  await initDatabase();
  const db = await getDb();
  const needle = query?.trim().toLowerCase() ?? "";
  const { rows } = await db.execute({
    sql: `SELECT * FROM saved_words ORDER BY createdAt DESC`,
  });

  return rows
    .map((row) => mapWord(row as Record<string, unknown>))
    .filter((entry) => {
      if (lang && entry.sourceLanguage !== lang) return false;
      if (!needle) return true;
      return (
        entry.source.toLowerCase().includes(needle) ||
        entry.gloss.toLowerCase().includes(needle) ||
        entry.parentSentence.toLowerCase().includes(needle)
      );
    });
}

export async function getWord(id: string): Promise<SavedWord | null> {
  await initDatabase();
  const db = await getDb();
  const { rows } = await db.execute({
    sql: "SELECT * FROM saved_words WHERE id = ? LIMIT 1",
    args: [id],
  });
  const row = rows[0];
  return row ? mapWord(row as Record<string, unknown>) : null;
}

export async function forgetWord(id: string): Promise<boolean> {
  await initDatabase();
  const db = await getDb();
  const { rowsAffected } = await db.execute({
    sql: "DELETE FROM saved_words WHERE id = ?",
    args: [id],
  });
  return rowsAffected > 0;
}
