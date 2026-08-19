import { GRAMMAR } from "../data/grammar";
import { IDIOMS, normalize } from "../data/idioms";
import { lemmatize, lexiconLookup } from "../data/lexicon";
import type { IdiomInsight, PhraseInsight, WordGloss } from "../types";
import { alignToTranslation } from "./embeddingAlign";
import { mapWithLimit } from "../utils/http";
import { romanize } from "../utils/romanize";
import type { Token } from "../utils/tokenize";
import { translateWord } from "./providers";

/** Per-request ceilings so one long sentence cannot exhaust a free-tier quota. */
const MAX_GLOSSED_WORDS = 30;
const MAX_PHRASE_PROBES = 2;
const GLOSS_CONCURRENCY = 4;

// ---------------------------------------------------------------- idioms

export function findIdioms(text: string, tokens: Token[], source: string, target: string): IdiomInsight[] {
  const words = tokens.filter((t) => t.isWord);
  const normalizedWords = words.map((t) => normalize(t.text));
  const haystack = normalize(text);

  const found: IdiomInsight[] = [];

  for (const entry of IDIOMS) {
    if (entry.lang !== source) continue;

    // Stems must appear in order. Track token positions so the source line can
    // underline exactly the words the idiom occupies.
    let cursor = 0;
    let first = -1;
    let last = -1;
    let matched = true;

    for (const stem of entry.match) {
      const at = normalizedWords.findIndex((word, i) => i >= cursor && word.includes(stem));
      if (at === -1) {
        matched = false;
        break;
      }
      if (first === -1) first = at;
      last = at;
      cursor = at + 1;
    }

    // Single-token entries such as "krass" can also match inside a compound.
    if (!matched && entry.match.length === 1 && haystack.includes(entry.match[0]!)) {
      matched = true;
      first = normalizedWords.findIndex((w) => w.includes(entry.match[0]!));
      last = first;
    }
    if (!matched || first === -1) continue;

    found.push({
      idiom: entry.phrase,
      literalTranslation: entry.literal,
      meaning: entry.meaning,
      culturalContext: entry.context,
      alternativeExpressions: entry.alternatives[target] ?? entry.alternatives.en ?? [],
      register: entry.register,
      span: [first, last],
    });
  }

  // A longer idiom subsumes a shorter one sharing its span.
  return found
    .sort((a, b) => spanLength(b) - spanLength(a))
    .filter((entry, i, all) => !all.slice(0, i).some((other) => covers(other, entry)))
    .slice(0, 4);
}

const spanLength = (entry: IdiomInsight) => (entry.span ? entry.span[1] - entry.span[0] : 0);
const covers = (outer: IdiomInsight, inner: IdiomInsight) =>
  Boolean(outer.span && inner.span && outer.span[0] <= inner.span[0] && outer.span[1] >= inner.span[1]);

// ------------------------------------------------------------ POS tagging

export interface Tagging {
  pos: string;
  tags: string[];
  /** Present only for closed-class words, which are glossed without a network call. */
  gloss?: string;
}

export function tagWord(word: string, language: string, isFirst: boolean): Tagging {
  const profile = GRAMMAR[language];
  if (!profile) return { pos: "word", tags: [] };

  const lower = word.toLowerCase();
  const direct = profile.functionWords[lower] ?? profile.functionWords[word];
  if (direct) return { pos: direct[0], tags: [...direct[1]], gloss: direct[2] };

  if (/^\d+([.,]\d+)?$/.test(word)) return { pos: "num", tags: [] };

  // German capitalises nouns, which is a reliable cue away from a sentence start.
  if (profile.capitalisedNouns && !isFirst && /^\p{Lu}/u.test(word)) {
    return { pos: "noun", tags: [] };
  }

  for (const [pattern, pos, tags] of profile.suffixes ?? []) {
    // Bare "-en" infinitives are lowercase in running German; a capitalised
    // "Guten" is an adjective, not "to guten".
    if (pos === "verb" && tags.includes("INF") && /^\p{Lu}/u.test(word)) continue;
    if (pattern.test(word)) return { pos, tags: [...tags] };
  }

  // Arabic's definite article is orthographic, so it can be read off the surface.
  if (language === "ar" && word.startsWith("ال") && word.length > 3) {
    return { pos: "noun", tags: ["DEF"] };
  }
  return { pos: "word", tags: [] };
}

/** True for the first word of the input and the first word after . ? ! */
export function sentenceInitials(tokens: Token[]): Map<number, boolean> {
  const map = new Map<number, boolean>();
  let start = true;
  for (const token of tokens) {
    if (!token.isWord) {
      if (/[.!?…]/.test(token.text)) start = true;
      continue;
    }
    map.set(token.index, start);
    start = false;
  }
  return map;
}

// -------------------------------------------------------------- glossing

export async function buildGlosses(
  tokens: Token[],
  source: string,
  target: string,
): Promise<WordGloss[]> {
  const words = tokens.filter((t) => t.isWord).slice(0, MAX_GLOSSED_WORDS);
  const initials = sentenceInitials(tokens);
  const taggings = words.map((token) =>
    tagWord(token.text, source, initials.get(token.index) ?? false),
  );

  // Closed-class words are glossed locally: a translation memory queried with a
  // bare "ist" answers with whatever segment happened to contain it. Only open
  // -class words reach the network, which also keeps the request count down.
  const needsLookup = [
    ...new Set(
      words
        .filter((_, i) => !(target === "en" && taggings[i]!.gloss))
        .map((token) => token.text.toLowerCase()),
    ),
  ];

  const translations = await mapWithLimit(needsLookup, GLOSS_CONCURRENCY, (word) =>
    translateWord(word, source, target),
  );
  const lookup = new Map(needsLookup.map((word, i) => [word, translations[i] ?? ""]));

  return words.map((token, position): WordGloss => {
    const { pos, tags, gloss } = taggings[position]!;
    const local = target === "en" ? gloss : undefined;
    const remote = clean(lookup.get(token.text.toLowerCase()) ?? "", token.text);
    const phonetic = romanize(token.text, source);

    return {
      index: token.index,
      word: token.text,
      translation: local ?? remote,
      pos,
      tags,
      phonetic: phonetic || undefined,
    };
  });
}

/**
 * Translation memories answer single-word queries with whole segments. A gloss
 * that echoes its source, runs to a clause, or arrives punctuated is noise, and
 * a blank cell reads more honestly than a wrong one.
 */
function tidy(translation: string): string {
  return translation
    .replace(/\s*\([^)]*\)?\s*$/, "")
    .replace(/^[\s"'([]+|[\s"')\].,;:!?]+$/g, "")
    .trim();
}

function clean(translation: string, source: string): string {
  const trimmed = tidy(translation);
  if (!trimmed) return "";
  if (normalize(trimmed) === normalize(source)) return "";
  if (trimmed.split(/\s+/).length > 4) return "";
  if (/[.;:!?()]/.test(trimmed)) return "";
  return trimmed;
}

/**
 * An aligned token is already a piece of the sentence the user can see.
 * Strip the punctuation SentencePiece often glues on ("morning," / "park.")
 * and keep cognates — Park glossing as park is correct IGT, not TM noise.
 */
function tidyAligned(translation: string): string {
  const trimmed = tidy(translation);
  if (!trimmed) return "";
  if (trimmed.split(/\s+/).length > 4) return "";
  if (/[.;:!?()]/.test(trimmed)) return "";
  return trimmed;
}

/** TM probes invent ALL-CAPS fragments; those are not glosses. */
function looksLikeGloss(text: string): boolean {
  if (!text) return false;
  if (text === text.toUpperCase() && /[A-Z]/.test(text)) return false;
  return true;
}

const LIGHT = new Set([
  "a", "an", "the", "of", "to", "in", "on", "at", "for", "and", "or", "as",
  "is", "are", "be", "am", "was", "were", "do", "does", "did", "it",
]);

const MAX_CONTEXT_PROBES = 8;

function contentTokens(text: string): string[] {
  return text
    .split(/\s+/)
    .map((part) => part.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, ""))
    .filter((part) => part.length > 1 && !LIGHT.has(normalize(part)));
}

/** True when at least one content token of the gloss occurs in the sentence. */
function fitsSentence(gloss: string, sentence: string): boolean {
  const hay = normalize(sentence);
  const parts = contentTokens(gloss);
  if (parts.length === 0) return true;
  return parts.some((part) => hay.includes(normalize(part)));
}

/**
 * Isolated translation-memory glosses have no access to the sentence, so they
 * pick a language's most common sense (Morgen → tomorrow). The sentence
 * translation *does* have context. If a remote gloss is not in that sentence,
 * retry the word with a neighbour; if that n-gram matches the line, take the
 * edge token. Otherwise leave the cell blank — a wrong sense is worse than none.
 *
 * Closed-class table glosses are left alone: they are finite and already trusted.
 * LLM-produced glosses should not go through this — they were already contextual.
 */
export async function constrainGlosses(
  glosses: WordGloss[],
  sentence: string,
  tokens: Token[],
  source: string,
  target: string,
): Promise<WordGloss[]> {
  if (!sentence.trim()) return glosses;

  const words = tokens.filter((token) => token.isWord);
  const initials = sentenceInitials(tokens);
  const cache = new Map<string, string>();
  let probes = 0;

  const ngram = async (left: string, right: string) => {
    const key = `${left} ${right}`;
    const hit = cache.get(key);
    if (hit !== undefined) return hit;
    if (probes >= MAX_CONTEXT_PROBES) return "";
    probes += 1;
    const raw = await translateWord(key, source, target);
    const value = clean(raw, key);
    cache.set(key, value);
    return value;
  };

  const resolved: WordGloss[] = [];
  for (let i = 0; i < glosses.length; i++) {
    const gloss = glosses[i]!;
    const local = tagWord(gloss.word, source, initials.get(gloss.index) ?? false).gloss;
    if (local) {
      resolved.push({ ...gloss, translation: local });
      continue;
    }
    if (!gloss.translation || fitsSentence(gloss.translation, sentence)) {
      resolved.push(gloss);
      continue;
    }

    let next = "";
    const prev = words[i - 1]?.text;
    const following = words[i + 1]?.text;
    if (prev) {
      const pair = await ngram(prev, gloss.word);
      if (pair && fitsSentence(pair, sentence)) {
        next = contentTokens(pair).at(-1) ?? "";
      }
    }
    if (!next && following) {
      const pair = await ngram(gloss.word, following);
      if (pair && fitsSentence(pair, sentence)) {
        next = contentTokens(pair)[0] ?? "";
      }
    }
    resolved.push({ ...gloss, translation: next });
  }
  return resolved;
}

// ----------------------------------------------------------- alignment

/** Language pairs the local embedding aligner has been validated against so far. */
const ALIGNED_PAIRS = new Set(["de:en", "en:de"]);

export const isAlignedPair = (source: string, target: string): boolean =>
  ALIGNED_PAIRS.has(`${source}:${target}`);

/**
 * Overrides isolated-lookup glosses with the sentence's own contextual
 * alignment wherever the aligner found a confident (mutual best) match —
 * see `embeddingAlign.ts`. Where alignment has nothing to say, falls back in
 * order to whatever `constrainGlosses` already resolved, then a bundled
 * lemma dictionary, and otherwise leaves the existing (possibly blank) gloss
 * alone. Closed-class words are never touched here.
 */
export async function alignGlosses(
  glosses: WordGloss[],
  tokens: Token[],
  sourceText: string,
  targetSentence: string,
  source: string,
  target: string,
): Promise<WordGloss[]> {
  if (!targetSentence.trim()) return glosses;

  const words = tokens.filter((token) => token.isWord);
  const initials = sentenceInitials(tokens);
  const sourceWords = words.map((token) => ({ text: token.text, index: token.index }));

  const alignment = await alignToTranslation(sourceText, sourceWords, targetSentence);

  return glosses.map((gloss) => {
    if (tagWord(gloss.word, source, initials.get(gloss.index) ?? false).gloss) return gloss;

    const aligned = alignment.get(gloss.index);
    if (aligned) return { ...gloss, translation: tidyAligned(aligned.target) };

    // No mutual match means the aligner actively found nothing trustworthy —
    // that is itself a signal, usually a collocation like "geht" in "wie geht
    // es Ihnen". A bundled literal sense (real IGT convention: gloss the
    // morpheme, let the idiom note carry the actual meaning) is more honest
    // here than trusting the old bigram-probe fallback, which only checked
    // that its guess appeared *somewhere* in the sentence.
    const lemma = lemmatize(gloss.word, source);
    const entry = lexiconLookup(lemma, source, target);
    if (entry) {
      return {
        ...gloss,
        translation: entry.senses[0]!,
        root: lemma !== gloss.word.toLowerCase() ? lemma : gloss.root,
      };
    }

    return gloss;
  });
}

// --------------------------------------------------------------- phrases

/**
 * Finds multi-word units by testing compositionality: translate the n-gram,
 * then compare against the concatenated single-word glosses. When the two
 * disagree the phrase carries meaning its parts do not, which is exactly the
 * thing a learner needs pointed out.
 */
export async function detectPhrases(
  tokens: Token[],
  glosses: WordGloss[],
  source: string,
  target: string,
  excluded: Array<[number, number]>,
): Promise<PhraseInsight[]> {
  const words = tokens.filter((t) => t.isWord);
  const byIndex = new Map(glosses.map((g) => [g.index, g]));
  const candidates: Array<{ span: [number, number]; kind: PhraseInsight["kind"] }> = [];

  for (let i = 0; i < words.length - 1; i++) {
    const first = byIndex.get(words[i]!.index);
    const second = byIndex.get(words[i + 1]!.index);
    if (!first || !second) continue;

    const inIdiom = excluded.some(([start, end]) => first.index >= start && first.index <= end);
    if (inIdiom) continue;

    // Ordinary prepositional phrases (durch den Park) are compositional: each
    // card already carries its gloss. Boxing them as a "phrase" is the thing
    // we were trying not to do. Only probe verb + particle, where the unit
    // can actually mean something the parts do not.
    if (first.pos === "verb" && second.pos === "adp") {
      candidates.push({ span: [first.index, second.index], kind: "collocation" });
    }
  }

  const probes = candidates.slice(0, MAX_PHRASE_PROBES);
  const surfaces = probes.map(({ span }) => sliceSource(tokens, span));

  const results = await mapWithLimit(surfaces, 2, (surface) => translateWord(surface, source, target));

  return probes
    .map(({ span, kind }, i) => {
      const phraseTranslation = tidy(results[i] ?? "");
      if (!phraseTranslation || !looksLikeGloss(phraseTranslation)) return null;

      const pieces = rangeIndices(span).map((index) => byIndex.get(index)?.translation ?? "");
      if (pieces.some((piece) => !piece)) return null;

      const literal = pieces.join(" ");
      if (!literal || overlap(literal, phraseTranslation) > 0.6) return null;

      return {
        phrase: surfaces[i]!,
        literalTranslation: literal,
        meaning: phraseTranslation,
        span,
        kind,
      } satisfies PhraseInsight;
    })
    .filter((entry): entry is PhraseInsight => entry !== null);
}

const rangeIndices = ([start, end]: [number, number]) =>
  Array.from({ length: end - start + 1 }, (_, i) => start + i);

/** Rebuilds the original substring for a token span, punctuation included. */
export function sliceSource(tokens: Token[], [start, end]: [number, number]): string {
  const from = tokens.findIndex((t) => t.isWord && t.index === start);
  const to = tokens.findIndex((t) => t.isWord && t.index === end);
  if (from === -1 || to === -1) return "";
  return tokens.slice(from, to + 1).map((t) => t.text).join("").trim();
}

/** Jaccard overlap of content words, used to judge compositionality. */
function overlap(a: string, b: string): number {
  const setOf = (text: string) =>
    new Set(normalize(text).split(/\s+/).filter((w) => w.length > 2));
  const first = setOf(a);
  const second = setOf(b);
  if (first.size === 0 || second.size === 0) return 0;

  const shared = [...first].filter((word) => second.has(word)).length;
  return shared / Math.min(first.size, second.size);
}
