import { config } from "../../config";
import type { ProviderInput, ProviderOutput, TranslationProvider } from "../../types";
import { fetchJson } from "../../utils/http";

interface LibreResponse {
  translatedText: string;
  alternatives?: string[];
}

/** Self-hosted or public LibreTranslate. Off unless LIBRETRANSLATE_URL is set. */
export const libreTranslateProvider: TranslationProvider = {
  name: "libretranslate",
  analyzes: false,
  isAvailable: () => Boolean(config.libretranslate.url),

  async translate({ text, source, target }: ProviderInput): Promise<ProviderOutput> {
    const data = await fetchJson<LibreResponse>(
      new URL("/translate", config.libretranslate.url).toString(),
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          q: text,
          source,
          target,
          format: "text",
          alternatives: 3,
          ...(config.libretranslate.apiKey ? { api_key: config.libretranslate.apiKey } : {}),
        }),
        timeoutMs: 12000,
      },
    );

    if (!data.translatedText) throw new Error("LibreTranslate returned an empty translation");

    return {
      fullTranslation: data.translatedText.trim(),
      alternativeTranslations: (data.alternatives ?? []).slice(0, 3),
      confidence: "medium",
    };
  },
};

export async function libreTranslateWord(word: string, source: string, target: string): Promise<string> {
  try {
    const data = await fetchJson<LibreResponse>(
      new URL("/translate", config.libretranslate.url).toString(),
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          q: word,
          source,
          target,
          format: "text",
          ...(config.libretranslate.apiKey ? { api_key: config.libretranslate.apiKey } : {}),
        }),
        timeoutMs: 8000,
      },
    );
    return data.translatedText?.trim() ?? "";
  } catch {
    return "";
  }
}
