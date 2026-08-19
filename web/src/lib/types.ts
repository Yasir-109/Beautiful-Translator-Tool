export type Confidence = "high" | "medium" | "low";
export type Register = "idiom" | "slang" | "proverb" | "colloquial";

export interface WordGloss {
  word: string;
  translation: string;
  pos: string;
  tags: string[];
  root?: string;
  phonetic?: string;
  note?: string;
  index: number;
}

export interface PhraseInsight {
  phrase: string;
  literalTranslation: string;
  meaning: string;
  span: [number, number];
  kind: "phrase" | "collocation" | "grammar";
}

export interface IdiomInsight {
  idiom: string;
  literalTranslation: string;
  meaning: string;
  culturalContext: string;
  alternativeExpressions: string[];
  register: Register;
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
  engine: string;
  detected: boolean;
  cached: boolean;
  executionTime: number;
}

export interface Language {
  code: string;
  name: string;
  nativeName: string;
  rtl?: boolean;
}

/** A marked span, resolved to the apparatus entry it points at. */
export interface Marking {
  span: [number, number];
  siglum: string;
  kind: "phrase" | Register;
}

export type SavedWordKind = "word" | "phrase" | Register;

export interface SavedTranslationSummary {
  id: string;
  fingerprint: string;
  sourceLanguage: string;
  targetLanguage: string;
  sourceText: string;
  fullTranslation: string;
  createdAt: string;
}

export interface SavedTranslationRecord extends SavedTranslationSummary {
  result: TranslationResult;
}

export interface SavedWordRecord {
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

export interface KeepWordDraft {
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
