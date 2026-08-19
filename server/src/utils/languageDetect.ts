import { francAll } from "franc-min";
import { ISO3_TO_ISO1, isSupported } from "./languages";

/**
 * Scripts that identify a language on their own. Checked before any statistical
 * model because franc needs far more text than a single sentence provides, and
 * a user pasting one line of Japanese should never be guessed at.
 */
const SCRIPT_TESTS: Array<[RegExp, string]> = [
  [/[\u3040-\u309F\u30A0-\u30FF]/, "ja"], // kana settles Japanese vs. Chinese
  [/[\uAC00-\uD7AF\u1100-\u11FF]/, "ko"],
  [/[\u0590-\u05FF]/, "he"],
  [/[\u0E00-\u0E7F]/, "th"],
  [/[\u0900-\u097F]/, "hi"],
  [/[\u0370-\u03FF]/, "el"],
];

/** Persian and Urdu use letters Arabic does not; check them before falling back to Arabic. */
const ARABIC_VARIANTS: Array<[RegExp, string]> = [
  [/[\u0679\u0688\u0691\u06BA\u06BE\u06C1\u06D2]/, "ur"],
  [/[\u067E\u0686\u0698\u06AF\u06CC\u06A9]/, "fa"],
];

const CYRILLIC = /[\u0400-\u04FF]/;
const UKRAINIAN_ONLY = /[іїєґІЇЄҐ]/;
const HAN = /[\u4E00-\u9FFF]/;
const ARABIC = /[\u0600-\u06FF]/;

export interface Detection {
  code: string;
  reliable: boolean;
}

export function detectLanguage(text: string): Detection {
  const sample = text.trim();
  if (!sample) return { code: "en", reliable: false };

  for (const [pattern, code] of SCRIPT_TESTS) {
    if (pattern.test(sample)) return { code, reliable: true };
  }
  if (ARABIC.test(sample)) {
    for (const [pattern, code] of ARABIC_VARIANTS) {
      if (pattern.test(sample)) return { code, reliable: true };
    }
    return { code: "ar", reliable: true };
  }
  if (CYRILLIC.test(sample)) {
    return { code: UKRAINIAN_ONLY.test(sample) ? "uk" : "ru", reliable: true };
  }
  if (HAN.test(sample)) return { code: "zh", reliable: true };

  const ranked = francAll(sample, { minLength: 3 })
    .map(([iso3, score]) => [ISO3_TO_ISO1[iso3], score] as const)
    .filter(([code]) => code && isSupported(code));

  const best = ranked[0];
  if (!best) return { code: "en", reliable: false };

  // franc scores are relative to the winner, so a close runner-up means the
  // sample was too short to separate two Latin-script languages.
  const runnerUp = ranked[1]?.[1] ?? 0;
  return { code: best[0]!, reliable: best[1] >= 0.9 && runnerUp < 0.98 && sample.length >= 12 };
}
