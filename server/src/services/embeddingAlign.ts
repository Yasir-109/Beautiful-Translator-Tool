/**
 * Contextual word alignment between a source sentence and its own translation,
 * using multilingual sentence embeddings — the same family of technique as
 * SimAlign (Jalili Sabet et al., 2020, "SimAlign: High Quality Word Alignments
 * without Parallel Training Data using Static and Contextualized Embeddings").
 *
 * Given a source sentence and the fluent translation the user already sees,
 * this finds which target word each source word actually corresponds to in
 * *this* sentence, rather than asking a translation memory for the word in
 * isolation and hoping the answer survives a string match. It runs fully
 * locally (ONNX via Transformers.js) — no API key, no network call per word.
 *
 * Method: mean-pool each word's contextual subword vectors, build a cosine
 * similarity matrix between source and target words, then keep a pair only
 * when each is the other's best match (mutual "argmax" — SimAlign's own
 * highest-precision variant). Words with no mutual match come back
 * unaligned; a blank gloss is correct, an invented one is not.
 */
import { AutoModel, AutoTokenizer, env } from "@xenova/transformers";
import type { PreTrainedModel, PreTrainedTokenizer } from "@xenova/transformers";

const MODEL_ID = "Xenova/paraphrase-multilingual-MiniLM-L12-v2";
const SPECIAL_TOKENS = new Set(["<s>", "</s>", "<pad>", "<unk>", "<mask>"]);

env.allowLocalModels = false;
env.cacheDir = process.env.EMBEDDING_CACHE_DIR?.trim() || "./.cache/models";

let loadPromise: Promise<{ tokenizer: PreTrainedTokenizer; model: PreTrainedModel }> | null = null;

function load() {
  if (!loadPromise) {
    loadPromise = Promise.all([
      AutoTokenizer.from_pretrained(MODEL_ID),
      AutoModel.from_pretrained(MODEL_ID),
    ]).then(([tokenizer, model]) => ({ tokenizer, model }));
  }
  return loadPromise;
}

/** True once the model has been requested, so callers can skip a cold load on the critical path. */
export function alignerReady(): boolean {
  return loadPromise !== null;
}

/** Warms the model outside a request's timing budget (call once at server start). */
export function warmAligner(): void {
  load().catch((error) => {
    console.warn("[align] model warm-up failed:", error instanceof Error ? error.message : error);
  });
}

interface WordVector {
  text: string;
  vector: Float32Array;
}

/** Groups SentencePiece subwords back into whole words via the "▁" boundary marker, then mean-pools each word's hidden states. */
async function embedWords(sentence: string): Promise<WordVector[]> {
  const { tokenizer, model } = await load();
  const inputs = tokenizer(sentence);
  const output = await model(inputs);
  const hidden = output.last_hidden_state;
  const dim = hidden.dims.at(-1)!;
  const data = hidden.data as Float32Array;
  const ids = (inputs.input_ids.tolist() as number[][])[0]!;
  const tokens = tokenizer.model.convert_ids_to_tokens(ids) as string[];

  const words: WordVector[] = [];
  let currentText = "";
  let sum: Float32Array | null = null;
  let count = 0;

  const flush = () => {
    if (sum && count > 0 && currentText) {
      const mean = new Float32Array(dim);
      for (let d = 0; d < dim; d++) mean[d] = sum[d]! / count;
      words.push({ text: currentText, vector: mean });
    }
    currentText = "";
    sum = null;
    count = 0;
  };

  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i]!;
    if (SPECIAL_TOKENS.has(token)) continue;

    const startsWord = token.startsWith("\u2581"); // SentencePiece "▁"
    const clean = token.replace(/^\u2581/, "");
    if (startsWord) flush();
    if (!clean) continue;

    currentText += clean;
    const vector = data.subarray(i * dim, (i + 1) * dim);
    if (!sum) sum = new Float32Array(dim);
    for (let d = 0; d < dim; d++) sum[d]! += vector[d]!;
    count += 1;
  }
  flush();
  return words;
}

function cosine(a: Float32Array, b: Float32Array): number {
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i]! * b[i]!;
    na += a[i]! * a[i]!;
    nb += b[i]! * b[i]!;
  }
  if (na === 0 || nb === 0) return 0;
  return dot / (Math.sqrt(na) * Math.sqrt(nb));
}

const normalizeSurface = (text: string) =>
  text.toLowerCase().replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "");

export interface AlignedWord {
  /** Index into the source word stream (matches Token.index / WordGloss.index). */
  index: number;
  /** The target sentence's own text for this word, not a re-translation. */
  target: string;
  /** Cosine similarity of the mutual best match; higher is more trustworthy. */
  confidence: number;
}

/**
 * Aligns each of `sourceWords` (surface form + token index, in sentence order)
 * to a span of `targetSentence`. Returns only mutually-best pairs — anything
 * ambiguous is simply absent rather than guessed.
 */
export async function alignToTranslation(
  sourceSentence: string,
  sourceWords: Array<{ text: string; index: number }>,
  targetSentence: string,
): Promise<Map<number, AlignedWord>> {
  const result = new Map<number, AlignedWord>();
  if (!sourceSentence.trim() || !targetSentence.trim() || sourceWords.length === 0) return result;

  let sourceVectors: WordVector[];
  let targetVectors: WordVector[];
  try {
    [sourceVectors, targetVectors] = await Promise.all([
      embedWords(sourceSentence),
      embedWords(targetSentence),
    ]);
  } catch (error) {
    console.warn("[align] embedding failed:", error instanceof Error ? error.message : error);
    return result;
  }
  if (sourceVectors.length === 0 || targetVectors.length === 0) return result;

  const indexByPosition = matchPositions(sourceWords, sourceVectors);

  const sims = sourceVectors.map((s) => targetVectors.map((t) => cosine(s.vector, t.vector)));
  const bestForSource = sims.map((row) => argmax(row));
  const bestForTarget = targetVectors.map((_, j) => argmax(sims.map((row) => row[j]!)));

  sourceVectors.forEach((_, i) => {
    const index = indexByPosition.get(i);
    if (index === undefined) return;
    const j = bestForSource[i]!;
    if (j === undefined || bestForTarget[j] !== i) return;
    const confidence = sims[i]![j]!;
    if (confidence < 0.35) return;
    result.set(index, { index, target: targetVectors[j]!.text, confidence });
  });

  return result;
}

function argmax(row: number[]): number | undefined {
  let best = -1;
  let bestScore = -Infinity;
  for (let i = 0; i < row.length; i++) {
    if (row[i]! > bestScore) {
      bestScore = row[i]!;
      best = i;
    }
  }
  return best === -1 ? undefined : best;
}

/**
 * The model's own SentencePiece word boundaries usually line up 1:1 with our
 * ICU word tokens for the languages in this pilot. When counts match, zip by
 * position; otherwise fall back to normalized substring matching so a split
 * compound doesn't silently misalign every word after it.
 */
function matchPositions(
  sourceWords: Array<{ text: string; index: number }>,
  vectors: WordVector[],
): Map<number, number> {
  const map = new Map<number, number>();
  if (sourceWords.length === vectors.length) {
    sourceWords.forEach((word, i) => map.set(i, word.index));
    return map;
  }

  let j = 0;
  for (const word of sourceWords) {
    const target = normalizeSurface(word.text);
    if (!target) continue;
    let found = -1;
    for (let k = j; k < vectors.length && k < j + 3; k++) {
      const candidate = normalizeSurface(vectors[k]!.text);
      if (candidate === target || candidate.includes(target) || target.includes(candidate)) {
        found = k;
        break;
      }
    }
    if (found !== -1) {
      map.set(found, word.index);
      j = found + 1;
    }
  }
  return map;
}
