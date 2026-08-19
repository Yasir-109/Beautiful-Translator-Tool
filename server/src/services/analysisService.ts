import { GRAMMAR } from "../data/grammar";
import { IDIOMS, normalize } from "../data/idioms";
import type { IdiomInsight, PhraseInsight, WordGloss } from "../types";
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

  // German capitalises nouns, which is a reliable cue away from position one.
  if (profile.capitalisedNouns && !isFirst && /^\p{Lu}/u.test(word)) {
    return { pos: "noun", tags: [] };
  }

  for (const [pattern, pos, tags] of profile.suffixes ?? []) {
    if (pattern.test(word)) return { pos, tags: [...tags] };
  }

  // Arabic's definite article is orthographic, so it can be read off the surface.
  if (language === "ar" && word.startsWith("ال") && word.length > 3) {
    return { pos: "noun", tags: ["DEF"] };
  }
  return { pos: "word", tags: [] };
}

// -------------------------------------------------------------- glossing

export async function buildGlosses(
  tokens: Token[],
  source: string,
  target: string,
): Promise<WordGloss[]> {
  const words = tokens.filter((t) => t.isWord).slice(0, MAX_GLOSSED_WORDS);
  const taggings = words.map((token, position) => tagWord(token.text, source, position === 0));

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
function clean(translation: string, source: string): string {
  // Memories often answer with "gato (cat" or "cap (headwear)"; keep the head.
  const trimmed = translation
    .replace(/\s*\([^)]*\)?\s*$/, "")
    .replace(/^[\s"'([]+|[\s"')\].,;:!?]+$/g, "")
    .trim();

  if (!trimmed) return "";
  if (normalize(trimmed) === normalize(source)) return "";
  if (trimmed.split(/\s+/).length > 4) return "";
  if (/[.;:!?()]/.test(trimmed)) return "";
  return trimmed;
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

    // Adposition heading a phrase, or a verb taking a particle.
    const third = byIndex.get(words[i + 2]?.index ?? -1);
    if (first.pos === "adp" && (second.pos === "det" || second.pos === "noun")) {
      const end = third?.pos === "noun" && second.pos === "det" ? third.index : second.index;
      candidates.push({ span: [first.index, end], kind: "phrase" });
      continue;
    }
    if (first.pos === "verb" && second.pos === "adp") {
      candidates.push({ span: [first.index, second.index], kind: "collocation" });
    }
  }

  const probes = candidates.slice(0, MAX_PHRASE_PROBES);
  const surfaces = probes.map(({ span }) => sliceSource(tokens, span));

  const results = await mapWithLimit(surfaces, 2, (surface) => translateWord(surface, source, target));

  return probes
    .map(({ span, kind }, i) => {
      const phraseTranslation = results[i] ?? "";
      if (!phraseTranslation) return null;

      const literal = rangeIndices(span)
        .map((index) => byIndex.get(index)?.translation)
        .filter(Boolean)
        .join(" ");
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
