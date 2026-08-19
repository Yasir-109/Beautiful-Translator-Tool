import type { ApparatusEntry } from "./markings";
import type { KeepWordDraft, SavedWordKind, TranslationResult } from "./types";

export const lineFingerprint = (result: TranslationResult) =>
  `${result.sourceLanguage}:${result.targetLanguage}:${result.input.trim()}`;

export const wordFingerprint = (
  sourceLanguage: string,
  targetLanguage: string,
  kind: SavedWordKind,
  source: string,
) => `${sourceLanguage}:${targetLanguage}:${kind}:${source.trim().toLowerCase()}`;

/** Idiom/phrase span wins over a single token — keeping an idiom keeps the span. */
export function draftFromSelection(
  result: TranslationResult,
  apparatus: ApparatusEntry[],
  index: number,
  parentId: string | null,
): KeepWordDraft | null {
  const marked = apparatus.find(
    (entry) => entry.span && index >= entry.span[0] && index <= entry.span[1],
  );

  if (marked) {
    const words = result.wordByWord.filter(
      (word) => marked.span && word.index >= marked.span[0] && word.index <= marked.span[1],
    );
    const gloss = words
      .map((word) => word.translation)
      .filter(Boolean)
      .join(" ");

    return {
      kind: marked.kind,
      source: marked.headword,
      gloss,
      phonetic: words.map((word) => word.phonetic).filter(Boolean).join(" ") || undefined,
      sourceLanguage: result.sourceLanguage,
      targetLanguage: result.targetLanguage,
      span: marked.span ?? null,
      parentSentence: result.input,
      parentId,
    };
  }

  const word = result.wordByWord.find((item) => item.index === index);
  if (!word) return null;

  return {
    kind: "word",
    source: word.word,
    gloss: word.translation,
    pos: word.pos === "word" ? "" : word.pos,
    tags: word.tags,
    phonetic: word.phonetic,
    sourceLanguage: result.sourceLanguage,
    targetLanguage: result.targetLanguage,
    span: null,
    parentSentence: result.input,
    parentId,
  };
}

export const draftFingerprint = (draft: KeepWordDraft) =>
  wordFingerprint(draft.sourceLanguage, draft.targetLanguage, draft.kind, draft.source);
