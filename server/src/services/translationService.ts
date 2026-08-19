import { config } from "../config";
import type { IdiomInsight, TranslateRequest, TranslationResult, WordGloss } from "../types";
import { detectLanguage } from "../utils/languageDetect";
import { getLanguage, isRtl, isSupported } from "../utils/languages";
import { tokenize, wordsOf, type Token } from "../utils/tokenize";
import {
  alignGlosses,
  buildGlosses,
  constrainGlosses,
  detectPhrases,
  findIdioms,
  isAlignedPair,
  sentenceInitials,
  tagWord,
} from "./analysisService";
import { cacheKey, readCache, writeCache } from "./cacheService";
import { activeProviders, routeTranslation } from "./providers";

export class TranslationError extends Error {
  constructor(message: string, readonly status = 400) {
    super(message);
  }
}

export async function translate(request: TranslateRequest): Promise<TranslationResult> {
  const started = performance.now();
  const text = request.text?.trim() ?? "";

  if (!text) throw new TranslationError("Enter a sentence to translate.");
  if (text.length > config.maxChars) {
    throw new TranslationError(
      `That is ${text.length} characters. Trim it to ${config.maxChars} or fewer so the breakdown stays fast.`,
    );
  }

  const detection = request.source && request.source !== "auto"
    ? { code: request.source, reliable: true }
    : detectLanguage(text);

  const source = detection.code;
  const target = pickTarget(request.target, source);

  if (source === target) {
    throw new TranslationError(
      `The text already reads as ${getLanguage(source).name}. Choose a different target language.`,
    );
  }
  if (!isSupported(target)) throw new TranslationError(`${target} is not a supported target language.`);

  const tokens = tokenize(text, source);
  const words = wordsOf(tokens);
  if (words.length === 0) throw new TranslationError("No words were found in that input.");

  // The engine identity is part of the cache key, so a later provider change
  // never serves an answer built by a different one.
  const engineId = activeProviders().map((p) => p.name).join("+") || "none";
  const key = cacheKey(text, source, target, engineId);

  const cached = await readCache(key);
  if (cached) {
    return { ...cached, cached: true, executionTime: Math.round(performance.now() - started) };
  }

  const routed = await routeTranslation({
    text,
    source,
    target,
    tokens: words,
    sourceLanguageName: getLanguage(source).name,
    targetLanguageName: getLanguage(target).name,
  });

  const dictionaryIdioms = findIdioms(text, tokens, source, target);

  // An analysing engine already returned glosses; the dictionary still gets
  // merged in because its cultural notes are hand-written and better sourced.
  let wordByWord: WordGloss[] = routed.wordByWord?.length
    ? routed.wordByWord
    : await buildGlosses(tokens, source, target);

  if (!routed.analyzed) {
    wordByWord = await constrainGlosses(wordByWord, routed.fullTranslation, tokens, source, target);
    if (isAlignedPair(source, target)) {
      wordByWord = await alignGlosses(wordByWord, tokens, text, routed.fullTranslation, source, target);
    }
  }

  const idioms = mergeIdioms(dictionaryIdioms, routed.idioms ?? []);

  const phrases = routed.phrases?.length
    ? routed.phrases
    : await detectPhrases(
        tokens,
        wordByWord,
        source,
        target,
        idioms.map((i) => i.span).filter((s): s is [number, number] => Boolean(s)),
      );

  const result: TranslationResult = {
    status: "success",
    sourceLanguage: source,
    sourceLanguageName: getLanguage(source).name,
    targetLanguage: target,
    targetLanguageName: getLanguage(target).name,
    sourceRtl: isRtl(source),
    targetRtl: isRtl(target),
    input: text,
    fullTranslation: routed.fullTranslation,
    alternativeTranslations: routed.alternativeTranslations ?? [],
    wordByWord: fillMissingTags(wordByWord, source, tokens),
    phrases,
    idioms,
    confidence: routed.confidence ?? "medium",
    engine: routed.engine,
    detected: !request.source || request.source === "auto",
    cached: false,
    executionTime: Math.round(performance.now() - started),
  };

  await writeCache(key, result);
  return result;
}

/** English unless the source is already English, in which case German. */
function pickTarget(requested: string | undefined, source: string): string {
  if (requested && requested !== "auto") return requested;
  return source === "en" ? "de" : "en";
}

/** Hand-written dictionary entries win over model output for the same idiom. */
function mergeIdioms(dictionary: IdiomInsight[], generated: IdiomInsight[]): IdiomInsight[] {
  const seen = new Set(dictionary.map((entry) => entry.idiom.toLowerCase()));
  const extra = generated.filter((entry) => {
    const key = entry.idiom.toLowerCase();
    if (seen.has(key)) return false;
    // Also drop model entries whose span the dictionary already covers.
    return !dictionary.some(
      (known) => known.span && entry.span && known.span[0] <= entry.span[0] && known.span[1] >= entry.span[1],
    );
  });
  return [...dictionary, ...extra].slice(0, 5);
}

/** An analysing engine may skip tags; the closed-class tables can still supply them. */
function fillMissingTags(glosses: WordGloss[], source: string, tokens: Token[]): WordGloss[] {
  const initials = sentenceInitials(tokens);
  return glosses.map((gloss) => {
    if (gloss.tags.length > 0 && gloss.pos !== "word") return gloss;
    const fallback = tagWord(gloss.word, source, initials.get(gloss.index) ?? false);
    return {
      ...gloss,
      pos: gloss.pos && gloss.pos !== "word" ? gloss.pos : fallback.pos,
      tags: gloss.tags.length > 0 ? gloss.tags : fallback.tags,
      translation: gloss.translation || fallback.gloss || "",
    };
  });
}
