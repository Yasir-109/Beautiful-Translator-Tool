export interface Token {
  text: string;
  isWord: boolean;
  /** Position in the word-only stream; -1 for punctuation and whitespace. */
  index: number;
}

/**
 * ICU segmentation via Intl.Segmenter, so Japanese and Thai split without a
 * dictionary dependency and Arabic keeps its clitics attached. Non-word
 * segments are kept so the source line can be re-rendered verbatim.
 */
export function tokenize(text: string, locale: string): Token[] {
  const segmenter = new Intl.Segmenter(safeLocale(locale), { granularity: "word" });
  const tokens: Token[] = [];
  let index = 0;

  for (const segment of segmenter.segment(text)) {
    const isWord = segment.isWordLike ?? false;
    tokens.push({ text: segment.segment, isWord, index: isWord ? index++ : -1 });
  }
  return tokens;
}

export const wordsOf = (tokens: Token[]) => tokens.filter((t) => t.isWord).map((t) => t.text);

/** Intl throws on malformed tags; an unknown language should not break a request. */
function safeLocale(locale: string): string {
  try {
    return Intl.getCanonicalLocales(locale)[0] ?? "en";
  } catch {
    return "en";
  }
}
