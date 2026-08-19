import type { IdiomInsight, PhraseInsight, Register, TranslationResult } from "./types";

export type EntryKind = "phrase" | Register;

export interface ApparatusEntry {
  siglum: string;
  kind: EntryKind;
  headword: string;
  literal: string;
  meaning: string;
  context?: string;
  alternatives: string[];
  span?: [number, number];
  /** Which rule row this entry's underline occupies, so spans never collide. */
  lane: number;
}

const INK: Record<EntryKind, string> = {
  phrase: "var(--acid)",
  idiom: "var(--coral)",
  slang: "var(--violet)",
  proverb: "var(--amber)",
  colloquial: "var(--violet)",
};

export const KIND_TEXT: Record<EntryKind, string> = {
  phrase: "text-ink/50",
  idiom: "text-coral",
  slang: "text-violet",
  proverb: "text-amber",
  colloquial: "text-violet",
};

export const KIND_DOT: Record<EntryKind, string> = {
  phrase: "bg-acid",
  idiom: "bg-coral",
  slang: "bg-violet",
  proverb: "bg-amber",
  colloquial: "bg-violet",
};

const LABEL: Record<EntryKind, string> = {
  phrase: "phrase",
  idiom: "idiom",
  slang: "slang",
  proverb: "proverb",
  colloquial: "colloquial",
};

export const inkFor = (kind: EntryKind) => INK[kind];
export const labelFor = (kind: EntryKind) => LABEL[kind];

const siglumAt = (index: number) => String.fromCharCode(97 + (index % 26));

/**
 * Builds the critical apparatus: idioms first because they carry the most
 * explanation, then phrases. Each entry gets a siglum and a lane so that
 * overlapping spans stack instead of drawing over one another.
 */
export function buildApparatus(result: TranslationResult): ApparatusEntry[] {
  const fromIdioms = result.idioms.map((idiom: IdiomInsight) => ({
    kind: idiom.register as EntryKind,
    headword: idiom.idiom,
    literal: idiom.literalTranslation,
    meaning: idiom.meaning,
    context: idiom.culturalContext,
    alternatives: idiom.alternativeExpressions,
    span: idiom.span,
  }));

  const fromPhrases = result.phrases.map((phrase: PhraseInsight) => ({
    kind: "phrase" as EntryKind,
    headword: phrase.phrase,
    literal: phrase.literalTranslation,
    meaning: phrase.meaning,
    context: undefined,
    alternatives: [],
    span: phrase.span,
  }));

  const lanes: Array<[number, number][]> = [];

  return [...fromIdioms, ...fromPhrases].map((entry, index) => {
    let lane = 0;
    if (entry.span) {
      // First lane with no overlapping span already in it.
      while (
        lanes[lane]?.some(([start, end]) => entry.span![0] <= end && entry.span![1] >= start)
      ) {
        lane += 1;
      }
      (lanes[lane] ??= []).push(entry.span);
    }
    return { ...entry, siglum: siglumAt(index), lane };
  });
}

/** Part-of-speech decides the register a source word is set in. */
export function faceFor(pos: string): "source" | "ui" | "notation" {
  if (["det", "adp", "conj", "part", "aux", "pron"].includes(pos)) return "ui";
  if (pos === "num") return "notation";
  return "source";
}

export const POS_LABEL: Record<string, string> = {
  noun: "noun",
  verb: "verb",
  adj: "adjective",
  adv: "adverb",
  pron: "pronoun",
  det: "determiner",
  adp: "adposition",
  num: "numeral",
  conj: "conjunction",
  part: "particle",
  intj: "interjection",
  aux: "auxiliary",
  word: "",
};
