import { config } from "../../config";
import type {
  Confidence,
  IdiomInsight,
  PhraseInsight,
  ProviderInput,
  ProviderOutput,
  TranslationProvider,
  WordGloss,
} from "../../types";
import { fetchJson } from "../../utils/http";

interface ChatResponse {
  choices?: Array<{ message?: { content?: string } }>;
  error?: { message?: string };
}

const SYSTEM_PROMPT = `You are a descriptive linguist producing interlinear glossed text (IGT) following the Leipzig Glossing Rules.
You return only JSON. No prose, no markdown fences.

Rules:
- Gloss every source token you are given, in the order given, keeping its index.
- "pos" is one lowercase Universal Dependencies tag: noun, verb, adj, adv, pron, det, adp, num, conj, part, intj, punct, aux.
- "tags" are Leipzig category abbreviations in capitals (NOM, ACC, DAT, PL, SG, PST, PRS, 3, REFL, DEF, INDF). Use [] when none apply.
- "root" is the citation form only when it differs from the surface form.
- "phonetic" is IPA for the source token. For Japanese give romaji, for Arabic give a Latin transliteration.
- "phrases" are multi-word units whose meaning is not the sum of their parts, with inclusive [start, end] token indices.
- "idioms" covers idioms, slang, proverbs and colloquialisms, each with real cultural context, not a restatement of the meaning.
- Leave arrays empty rather than inventing entries. Never pad.`;

const schemaHint = (tokens: string[], source: string, target: string) => `{
  "fullTranslation": "natural ${target} translation of the whole sentence",
  "alternativeTranslations": ["at most 2 genuinely different renderings"],
  "confidence": "high | medium | low",
  "wordByWord": [{ "index": 0, "word": "${tokens[0] ?? ""}", "translation": "${target} gloss", "pos": "noun", "tags": ["NOM","SG"], "root": "", "phonetic": "", "note": "only when the token does something a learner would miss" }],
  "phrases": [{ "phrase": "source substring", "literalTranslation": "word-for-word in ${target}", "meaning": "what it actually conveys", "span": [0, 1], "kind": "phrase | collocation | grammar" }],
  "idioms": [{ "idiom": "source form", "literalTranslation": "literal reading", "meaning": "actual sense", "culturalContext": "where it comes from and how it lands socially", "alternativeExpressions": ["native ${target} equivalents"], "register": "idiom | slang | proverb | colloquial", "span": [0, 1] }]
}`;

/**
 * Any OpenAI-compatible endpoint. This is the only provider that returns the
 * full analysis in one call; everything else leans on the heuristic layer.
 */
export const llmProvider: TranslationProvider = {
  name: "llm",
  analyzes: true,
  isAvailable: () => Boolean(config.llm.apiKey) || /localhost|127\.0\.0\.1/.test(config.llm.baseUrl),

  async translate(input: ProviderInput): Promise<ProviderOutput> {
    const { text, source, target, tokens, sourceLanguageName, targetLanguageName } = input;

    const userPrompt = [
      `Source language: ${sourceLanguageName} (${source})`,
      `Target language: ${targetLanguageName} (${target})`,
      `Sentence: ${text}`,
      "",
      "Tokens to gloss, as index\ttoken:",
      tokens.map((token, i) => `${i}\t${token}`).join("\n"),
      "",
      `Respond with JSON in exactly this shape:\n${schemaHint(tokens, sourceLanguageName, targetLanguageName)}`,
    ].join("\n");

    const headers: Record<string, string> = { "content-type": "application/json" };
    if (config.llm.apiKey) headers.authorization = `Bearer ${config.llm.apiKey}`;
    if (config.llm.baseUrl.includes("openrouter")) {
      headers["HTTP-Referer"] = config.llm.referer;
      headers["X-Title"] = config.llm.title;
    }

    const data = await fetchJson<ChatResponse>(
      `${config.llm.baseUrl.replace(/\/$/, "")}/chat/completions`,
      {
        method: "POST",
        headers,
        timeoutMs: config.llm.timeoutMs,
        body: JSON.stringify({
          model: config.llm.model,
          temperature: 0.2,
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: SYSTEM_PROMPT },
            { role: "user", content: userPrompt },
          ],
        }),
      },
    );

    if (data.error?.message) throw new Error(`LLM: ${data.error.message}`);
    const content = data.choices?.[0]?.message?.content;
    if (!content) throw new Error("LLM returned an empty completion");

    return normalize(parseJson(content), tokens);
  },
};

/** Models still wrap JSON in fences often enough to be worth handling. */
function parseJson(content: string): Record<string, unknown> {
  const cleaned = content.trim().replace(/^```(?:json)?/i, "").replace(/```$/, "").trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start === -1 || end <= start) throw new Error("LLM response was not valid JSON");
    return JSON.parse(cleaned.slice(start, end + 1));
  }
}

const str = (value: unknown, fallback = "") => (typeof value === "string" ? value.trim() : fallback);
const strArray = (value: unknown) =>
  Array.isArray(value) ? value.map((v) => str(v)).filter(Boolean) : [];

/** The model is a suggestion engine, not a schema; clamp everything it returns. */
function normalize(raw: Record<string, unknown>, tokens: string[]): ProviderOutput {
  const clampSpan = (value: unknown): [number, number] | undefined => {
    if (!Array.isArray(value) || value.length < 2) return undefined;
    const start = Math.max(0, Math.min(Number(value[0]) || 0, tokens.length - 1));
    const end = Math.max(start, Math.min(Number(value[1]) || 0, tokens.length - 1));
    return [start, end];
  };

  const wordByWord: WordGloss[] = Array.isArray(raw.wordByWord)
    ? (raw.wordByWord as Record<string, unknown>[])
        .map((entry, position): WordGloss | null => {
          const index = Number.isInteger(entry.index) ? (entry.index as number) : position;
          if (index < 0 || index >= tokens.length) return null;
          return {
            index,
            word: tokens[index]!,
            translation: str(entry.translation),
            pos: str(entry.pos, "word").toLowerCase(),
            tags: strArray(entry.tags).map((t) => t.toUpperCase()).slice(0, 4),
            root: str(entry.root) || undefined,
            phonetic: str(entry.phonetic) || undefined,
            note: str(entry.note) || undefined,
          };
        })
        .filter((entry): entry is WordGloss => entry !== null)
        .sort((a, b) => a.index - b.index)
    : [];

  const phrases: PhraseInsight[] = Array.isArray(raw.phrases)
    ? (raw.phrases as Record<string, unknown>[])
        .map((entry) => {
          const span = clampSpan(entry.span);
          const phrase = str(entry.phrase);
          if (!span || !phrase) return null;
          return {
            phrase,
            literalTranslation: str(entry.literalTranslation),
            meaning: str(entry.meaning),
            span,
            kind: (["phrase", "collocation", "grammar"] as const).includes(entry.kind as never)
              ? (entry.kind as PhraseInsight["kind"])
              : "phrase",
          } satisfies PhraseInsight;
        })
        .filter((entry): entry is PhraseInsight => entry !== null)
        .slice(0, 6)
    : [];

  const idioms: IdiomInsight[] = Array.isArray(raw.idioms)
    ? (raw.idioms as Record<string, unknown>[])
        .map((entry): IdiomInsight | null => {
          const idiom = str(entry.idiom);
          if (!idiom) return null;
          return {
            idiom,
            literalTranslation: str(entry.literalTranslation),
            meaning: str(entry.meaning),
            culturalContext: str(entry.culturalContext),
            alternativeExpressions: strArray(entry.alternativeExpressions).slice(0, 4),
            register: (["idiom", "slang", "proverb", "colloquial"] as const).includes(
              entry.register as never,
            )
              ? (entry.register as IdiomInsight["register"])
              : "idiom",
            span: clampSpan(entry.span),
          };
        })
        .filter((entry): entry is IdiomInsight => entry !== null)
        .slice(0, 4)
    : [];

  const fullTranslation = str(raw.fullTranslation);
  if (!fullTranslation) throw new Error("LLM response was missing a translation");

  const confidence = (["high", "medium", "low"] as const).includes(raw.confidence as never)
    ? (raw.confidence as Confidence)
    : "medium";

  return {
    fullTranslation,
    alternativeTranslations: strArray(raw.alternativeTranslations).slice(0, 2),
    wordByWord,
    phrases,
    idioms,
    confidence,
  };
}
