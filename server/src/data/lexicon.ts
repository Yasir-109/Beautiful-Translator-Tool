/**
 * Lemma resolution and a bundled multi-sense dictionary for the open classes
 * (nouns, verbs, adjectives, adverbs) that `grammar.ts` deliberately leaves
 * alone. This is a *fallback and citation-form* layer, not the primary
 * source of a gloss: the primary source is `embeddingAlign.ts`, which reads
 * the meaning straight off the sentence's own translation. This file exists
 * for two narrower jobs:
 *
 *  1. A real citation form (`root`) instead of guessing one from a suffix.
 *  2. A known sense to fall back to when alignment has no confident match
 *     (short function-like content words, a translation the alignment model
 *     genuinely can't place).
 *
 * Coverage is intentionally small and stated as such — same spirit as
 * `idioms.ts`: a bundled seed to extend, not a claim of completeness. An
 * online source (PanLex) was evaluated for this and is not wired in: its
 * documented REST host (api.panlex.org) does not currently resolve, so
 * nothing here silently depends on a service that isn't actually reachable.
 * `lookupOnline` is a real extension point for whichever source replaces it.
 */

export interface LemmaEntry {
  /** Known target-language senses, most common first. */
  senses: string[];
  pos?: string;
}

type Lexicon = Record<string, LemmaEntry>;

// --------------------------------------------------------------- lemmatize

const DE_IRREGULAR_LEMMAS: Record<string, string> = {
  bin: "sein", bist: "sein", ist: "sein", sind: "sein", seid: "sein", war: "sein", waren: "sein",
  habe: "haben", hast: "haben", hat: "haben", habt: "haben", hatte: "haben", hatten: "haben",
  gehe: "gehen", gehst: "gehen", geht: "gehen", ging: "gehen", gegangen: "gehen",
  verstehe: "verstehen", verstehst: "verstehen", versteht: "verstehen", verstand: "verstehen",
  spreche: "sprechen", sprichst: "sprechen", spricht: "sprechen", sprach: "sprechen",
  sehe: "sehen", siehst: "sehen", sieht: "sehen", sah: "sehen",
  komme: "kommen", kommst: "kommen", kommt: "kommen", kam: "kommen",
  weiss: "wissen", weiß: "wissen", weisst: "wissen", weißt: "wissen", wusste: "wissen",
};

/** Strips the common German finite-verb and case endings a suffix table alone would leave attached. */
export function lemmatizeGerman(word: string): string {
  const lower = word.toLowerCase();
  if (DE_IRREGULAR_LEMMAS[lower]) return DE_IRREGULAR_LEMMAS[lower]!;

  const rules: Array<[RegExp, string]> = [
    [/(iere)(st|t|n)?$/i, "ieren"],
    [/(e|st|t)$/i, "en"],
    [/en$/i, "en"],
  ];
  for (const [pattern, replacement] of rules) {
    if (pattern.test(lower)) return lower.replace(pattern, replacement);
  }
  return lower;
}

const EN_IRREGULAR_LEMMAS: Record<string, string> = {
  am: "be", is: "be", are: "be", was: "be", were: "be", been: "be", being: "be",
  has: "have", had: "have", having: "have",
  went: "go", gone: "go", goes: "go",
  understood: "understand", understands: "understand",
  spoke: "speak", spoken: "speak", speaks: "speak",
  saw: "see", seen: "see", sees: "see",
  came: "come", comes: "come",
  knew: "know", known: "know", knows: "know",
};

/** English morphology is shallow enough that a handful of suffix rules cover most regular forms. */
export function lemmatizeEnglish(word: string): string {
  const lower = word.toLowerCase();
  if (EN_IRREGULAR_LEMMAS[lower]) return EN_IRREGULAR_LEMMAS[lower]!;

  if (/ies$/.test(lower)) return lower.replace(/ies$/, "y");
  if (/(sses|shes|ches|xes)$/.test(lower)) return lower.replace(/es$/, "");
  if (/s$/.test(lower) && !/(ss|us|is)$/.test(lower)) return lower.replace(/s$/, "");
  if (/ying$/.test(lower)) return lower.replace(/ying$/, "y");
  if (/([^aeiou])\1ing$/.test(lower)) return lower.replace(/(.)\1ing$/, "$1");
  if (/ing$/.test(lower)) return lower.replace(/ing$/, "");
  if (/ied$/.test(lower)) return lower.replace(/ied$/, "y");
  if (/([^aeiou])\1ed$/.test(lower)) return lower.replace(/(.)\1ed$/, "$1");
  if (/ed$/.test(lower)) return lower.replace(/ed$/, "");
  return lower;
}

export function lemmatize(word: string, language: string): string {
  if (language === "de") return lemmatizeGerman(word);
  if (language === "en") return lemmatizeEnglish(word);
  return word.toLowerCase();
}

// ----------------------------------------------------------------- lexicon

/**
 * Seed dictionary: common open-class German lemmas with their English
 * senses. Deliberately small — extend as real gaps show up, the way
 * `idioms.ts` grew. A blank cell beats a fabricated entry, so words missing
 * here simply fall through to the alignment-only path.
 */
const DE_EN: Lexicon = {
  sein: { senses: ["to be"], pos: "verb" }, haben: { senses: ["to have"], pos: "verb" },
  werden: { senses: ["to become"], pos: "verb" }, gehen: { senses: ["to go"], pos: "verb" },
  kommen: { senses: ["to come"], pos: "verb" }, machen: { senses: ["to make", "to do"], pos: "verb" },
  sagen: { senses: ["to say"], pos: "verb" }, sprechen: { senses: ["to speak"], pos: "verb" },
  verstehen: { senses: ["to understand"], pos: "verb" }, sehen: { senses: ["to see"], pos: "verb" },
  wissen: { senses: ["to know"], pos: "verb" }, kennen: { senses: ["to know", "to be familiar with"], pos: "verb" },
  denken: { senses: ["to think"], pos: "verb" }, glauben: { senses: ["to believe"], pos: "verb" },
  finden: { senses: ["to find"], pos: "verb" }, geben: { senses: ["to give"], pos: "verb" },
  nehmen: { senses: ["to take"], pos: "verb" }, bringen: { senses: ["to bring"], pos: "verb" },
  brauchen: { senses: ["to need"], pos: "verb" }, mögen: { senses: ["to like"], pos: "verb" },
  lieben: { senses: ["to love"], pos: "verb" }, arbeiten: { senses: ["to work"], pos: "verb" },
  spielen: { senses: ["to play"], pos: "verb" }, leben: { senses: ["to live"], pos: "verb" },
  wohnen: { senses: ["to live", "to reside"], pos: "verb" }, essen: { senses: ["to eat"], pos: "verb" },
  trinken: { senses: ["to drink"], pos: "verb" }, schlafen: { senses: ["to sleep"], pos: "verb" },
  fahren: { senses: ["to drive", "to travel"], pos: "verb" }, laufen: { senses: ["to run", "to walk"], pos: "verb" },
  hören: { senses: ["to hear"], pos: "verb" }, lesen: { senses: ["to read"], pos: "verb" },
  schreiben: { senses: ["to write"], pos: "verb" }, kaufen: { senses: ["to buy"], pos: "verb" },
  helfen: { senses: ["to help"], pos: "verb" }, zeigen: { senses: ["to show"], pos: "verb" },
  fragen: { senses: ["to ask"], pos: "verb" }, antworten: { senses: ["to answer"], pos: "verb" },
  bleiben: { senses: ["to stay", "to remain"], pos: "verb" }, beginnen: { senses: ["to begin"], pos: "verb" },
  Morgen: { senses: ["morning"], pos: "noun" }, Bahnhof: { senses: ["station", "train station"], pos: "noun" },
  Zeit: { senses: ["time"], pos: "noun" }, Jahr: { senses: ["year"], pos: "noun" },
  Tag: { senses: ["day"], pos: "noun" }, Mensch: { senses: ["person", "human"], pos: "noun" },
  Frau: { senses: ["woman"], pos: "noun" }, Mann: { senses: ["man"], pos: "noun" },
  Kind: { senses: ["child"], pos: "noun" }, Haus: { senses: ["house"], pos: "noun" },
  Wasser: { senses: ["water"], pos: "noun" }, Freund: { senses: ["friend"], pos: "noun" },
  Arbeit: { senses: ["work"], pos: "noun" }, Wort: { senses: ["word"], pos: "noun" },
  Leben: { senses: ["life"], pos: "noun" }, Welt: { senses: ["world"], pos: "noun" },
  Stadt: { senses: ["city", "town"], pos: "noun" }, Land: { senses: ["country", "land"], pos: "noun" },
  gut: { senses: ["good"], pos: "adj" }, schlecht: { senses: ["bad"], pos: "adj" },
  gross: { senses: ["big", "tall"], pos: "adj" }, groß: { senses: ["big", "tall"], pos: "adj" },
  klein: { senses: ["small"], pos: "adj" }, neu: { senses: ["new"], pos: "adj" },
  alt: { senses: ["old"], pos: "adj" }, schön: { senses: ["beautiful", "nice"], pos: "adj" },
  wichtig: { senses: ["important"], pos: "adj" }, richtig: { senses: ["right", "correct"], pos: "adj" },
  falsch: { senses: ["wrong", "false"], pos: "adj" }, einfach: { senses: ["simple", "easy"], pos: "adj" },
  schwer: { senses: ["heavy", "difficult"], pos: "adj" }, schnell: { senses: ["fast"], pos: "adj" },
  langsam: { senses: ["slow"], pos: "adj" },
};

const EN_DE: Lexicon = Object.fromEntries(
  Object.entries(DE_EN).flatMap(([lemma, entry]) =>
    entry.senses.map((sense) => [
      sense.replace(/^to /, "").toLowerCase(),
      { senses: [lemma], pos: entry.pos },
    ]),
  ),
);

const LEXICONS: Record<string, Lexicon> = {
  "de:en": DE_EN,
  "en:de": EN_DE,
};

export function lexiconLookup(lemma: string, source: string, target: string): LemmaEntry | undefined {
  const table = LEXICONS[`${source}:${target}`];
  if (!table) return undefined;
  return table[lemma] ?? table[lemma.toLowerCase()];
}

/**
 * Extension point for a real online multi-sense dictionary. Left unimplemented
 * on purpose: PanLex's documented REST host does not resolve today, and a
 * fabricated integration would be worse than an honest gap. Wire a working
 * provider in here once one exists; callers already treat it as best-effort.
 */
export async function lookupOnline(
  _lemma: string,
  _source: string,
  _target: string,
): Promise<string[]> {
  return [];
}
