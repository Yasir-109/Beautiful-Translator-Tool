export type Confidence = "high" | "medium" | "low";

export interface WordGloss {
  /** Surface form exactly as it appears in the source text. */
  word: string;
  translation: string;
  /** Universal Dependencies-style tag, lowercased: noun, verb, article... */
  pos: string;
  /** Leipzig-style grammatical tags rendered as small caps: NOM, PL, PST. */
  tags: string[];
  /** Dictionary/citation form when it differs from the surface form. */
  root?: string;
  phonetic?: string;
  note?: string;
  /** Index into the source token stream, used to align the gloss line. */
  index: number;
}

export interface PhraseInsight {
  phrase: string;
  literalTranslation: string;
  meaning: string;
  /** Inclusive token indices the phrase spans, for underlining the source line. */
  span: [number, number];
  kind: "phrase" | "collocation" | "grammar";
}

export interface IdiomInsight {
  idiom: string;
  literalTranslation: string;
  meaning: string;
  culturalContext: string;
  alternativeExpressions: string[];
  register: "idiom" | "slang" | "proverb" | "colloquial";
  span?: [number, number];
}

export interface TranslationResult {
  status: "success";
  sourceLanguage: string;
  sourceLanguageName: string;
  targetLanguage: string;
  targetLanguageName: string;
  sourceRtl: boolean;
  targetRtl: boolean;
  input: string;
  fullTranslation: string;
  alternativeTranslations: string[];
  wordByWord: WordGloss[];
  phrases: PhraseInsight[];
  idioms: IdiomInsight[];
  confidence: Confidence;
  /** Which provider produced the analysis, surfaced in the UI as a colophon. */
  engine: string;
  detected: boolean;
  cached: boolean;
  executionTime: number;
}

export interface TranslateRequest {
  text: string;
  source?: string;
  target?: string;
}

/**
 * Every engine implements this. The router walks providers in order and keeps
 * the first complete answer, so a provider may return partial analysis and let
 * the heuristic layer fill the rest.
 */
export interface TranslationProvider {
  name: string;
  /** Providers report themselves unavailable when their config is missing. */
  isAvailable(): boolean;
  /** True when the provider returns glosses/idioms, not just a sentence. */
  readonly analyzes: boolean;
  translate(input: ProviderInput): Promise<ProviderOutput>;
}

export interface ProviderInput {
  text: string;
  source: string;
  target: string;
  tokens: string[];
  sourceLanguageName: string;
  targetLanguageName: string;
}

export interface ProviderOutput {
  fullTranslation: string;
  alternativeTranslations?: string[];
  wordByWord?: WordGloss[];
  phrases?: PhraseInsight[];
  idioms?: IdiomInsight[];
  confidence?: Confidence;
}
