import { config } from "../../config";
import type { ProviderInput, ProviderOutput, TranslationProvider } from "../../types";
import { fetchJson } from "../../utils/http";

interface MyMemoryResponse {
  responseData: { translatedText: string; match: number };
  responseStatus: number | string;
  matches?: Array<{ translation: string; quality: string | number; match: number }>;
}

const build = (text: string, source: string, target: string) => {
  const url = new URL(config.mymemory.url);
  url.searchParams.set("q", text);
  url.searchParams.set("langpair", `${source}|${target}`);
  if (config.mymemory.email) url.searchParams.set("de", config.mymemory.email);
  return url.toString();
};

/**
 * Free, keyless, and the reason this app runs with no configuration at all.
 * It returns a sentence and nothing else, so analysisService supplies the
 * glosses, phrases and idioms around it.
 */
export const myMemoryProvider: TranslationProvider = {
  name: "mymemory",
  analyzes: false,
  isAvailable: () => true,

  async translate({ text, source, target }: ProviderInput): Promise<ProviderOutput> {
    const data = await fetchJson<MyMemoryResponse>(build(text, source, target), { timeoutMs: 8000 });

    if (Number(data.responseStatus) !== 200 || !data.responseData?.translatedText) {
      throw new Error("MyMemory returned no translation for this pair");
    }

    const primary = decode(data.responseData.translatedText);
    const alternatives = (data.matches ?? [])
      .map((m) => decode(m.translation))
      .filter((t) => t && t.toLowerCase() !== primary.toLowerCase())
      .filter((t, i, all) => all.indexOf(t) === i)
      .slice(0, 3);

    const match = data.responseData.match ?? 0;
    return {
      fullTranslation: primary,
      alternativeTranslations: alternatives,
      confidence: match >= 0.85 ? "high" : match >= 0.6 ? "medium" : "low",
    };
  },
};

/** MyMemory echoes HTML entities back in its translations. */
const decode = (text: string) =>
  text
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .trim();

/** Word-level lookups reuse the same endpoint; used by the heuristic analyzer. */
export async function myMemoryWord(word: string, source: string, target: string): Promise<string> {
  try {
    const data = await fetchJson<MyMemoryResponse>(build(word, source, target), { timeoutMs: 6000 });
    return decode(data.responseData?.translatedText ?? "");
  } catch {
    return "";
  }
}
