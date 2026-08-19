import { config } from "../../config";
import type { ProviderInput, ProviderOutput, TranslationProvider } from "../../types";
import { libreTranslateProvider, libreTranslateWord } from "./libretranslate";
import { llmProvider } from "./llm";
import { myMemoryProvider, myMemoryWord } from "./mymemory";

const REGISTRY: Record<string, TranslationProvider> = {
  llm: llmProvider,
  libretranslate: libreTranslateProvider,
  mymemory: myMemoryProvider,
};

export const activeProviders = (): TranslationProvider[] =>
  config.providerOrder
    .map((name) => REGISTRY[name])
    .filter((provider): provider is TranslationProvider => Boolean(provider?.isAvailable()));

export interface RoutedTranslation extends ProviderOutput {
  engine: string;
  /** True when the engine produced glosses itself, so heuristics only fill gaps. */
  analyzed: boolean;
}

/**
 * Walks the configured order and keeps the first engine that answers. An LLM
 * sits at the front when a key exists, so adding one upgrades the whole app
 * without changing a call site; without one the free engines carry it.
 */
export async function routeTranslation(input: ProviderInput): Promise<RoutedTranslation> {
  const providers = activeProviders();
  if (providers.length === 0) throw new Error("No translation provider is configured");

  const failures: string[] = [];

  for (const provider of providers) {
    try {
      const output = await provider.translate(input);
      if (output.fullTranslation) {
        return { ...output, engine: provider.name, analyzed: provider.analyzes };
      }
      failures.push(`${provider.name}: empty translation`);
    } catch (error) {
      failures.push(`${provider.name}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  throw new Error(`Every translation provider failed — ${failures.join("; ")}`);
}

/** Single-word lookup for the heuristic gloss layer, using the cheapest engine available. */
export async function translateWord(word: string, source: string, target: string): Promise<string> {
  if (libreTranslateProvider.isAvailable()) {
    const result = await libreTranslateWord(word, source, target);
    if (result) return result;
  }
  return myMemoryWord(word, source, target);
}

export const engineSummary = () => ({
  order: config.providerOrder,
  active: activeProviders().map((p) => ({ name: p.name, analyzes: p.analyzes })),
});
