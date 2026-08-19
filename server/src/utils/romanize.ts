/**
 * Deterministic romanization for scripts whose spelling is phonetic. Kanji and
 * unpointed Arabic vowels are not recoverable without a dictionary, so those
 * return nothing rather than a guess a learner might trust.
 */

const DIGRAPHS: Record<string, string> = {
  きゃ: "kya", きゅ: "kyu", きょ: "kyo", しゃ: "sha", しゅ: "shu", しょ: "sho",
  ちゃ: "cha", ちゅ: "chu", ちょ: "cho", にゃ: "nya", にゅ: "nyu", にょ: "nyo",
  ひゃ: "hya", ひゅ: "hyu", ひょ: "hyo", みゃ: "mya", みゅ: "myu", みょ: "myo",
  りゃ: "rya", りゅ: "ryu", りょ: "ryo", ぎゃ: "gya", ぎゅ: "gyu", ぎょ: "gyo",
  じゃ: "ja", じゅ: "ju", じょ: "jo", びゃ: "bya", びゅ: "byu", びょ: "byo",
  ぴゃ: "pya", ぴゅ: "pyu", ぴょ: "pyo",
};

const KANA: Record<string, string> = {
  あ: "a", い: "i", う: "u", え: "e", お: "o",
  か: "ka", き: "ki", く: "ku", け: "ke", こ: "ko",
  さ: "sa", し: "shi", す: "su", せ: "se", そ: "so",
  た: "ta", ち: "chi", つ: "tsu", て: "te", と: "to",
  な: "na", に: "ni", ぬ: "nu", ね: "ne", の: "no",
  は: "ha", ひ: "hi", ふ: "fu", へ: "he", ほ: "ho",
  ま: "ma", み: "mi", む: "mu", め: "me", も: "mo",
  や: "ya", ゆ: "yu", よ: "yo",
  ら: "ra", り: "ri", る: "ru", れ: "re", ろ: "ro",
  わ: "wa", を: "wo", ん: "n",
  が: "ga", ぎ: "gi", ぐ: "gu", げ: "ge", ご: "go",
  ざ: "za", じ: "ji", ず: "zu", ぜ: "ze", ぞ: "zo",
  だ: "da", ぢ: "ji", づ: "zu", で: "de", ど: "do",
  ば: "ba", び: "bi", ぶ: "bu", べ: "be", ぼ: "bo",
  ぱ: "pa", ぴ: "pi", ぷ: "pu", ぺ: "pe", ぽ: "po",
  ぁ: "a", ぃ: "i", ぅ: "u", ぇ: "e", ぉ: "o",
};

const KATAKANA_OFFSET = 0x30a1 - 0x3041;

const toHiragana = (text: string) =>
  text.replace(/[\u30A1-\u30F6]/g, (char) =>
    String.fromCharCode(char.charCodeAt(0) - KATAKANA_OFFSET),
  );

const HAS_KANJI = /[\u4E00-\u9FFF]/;
const HAS_KANA = /[\u3040-\u309F\u30A0-\u30FF]/;

export function romanizeJapanese(text: string): string {
  if (HAS_KANJI.test(text) || !HAS_KANA.test(text)) return "";

  const source = toHiragana(text);
  let result = "";
  let i = 0;

  while (i < source.length) {
    const pair = source.slice(i, i + 2);
    if (DIGRAPHS[pair]) {
      result += DIGRAPHS[pair];
      i += 2;
      continue;
    }
    const char = source[i]!;
    if (char === "っ") {
      // Sokuon geminates the following consonant.
      const next = DIGRAPHS[source.slice(i + 1, i + 3)] ?? KANA[source[i + 1] ?? ""] ?? "";
      if (next) result += next[0];
      i += 1;
      continue;
    }
    if (char === "ー") {
      result += result.at(-1) ?? "";
      i += 1;
      continue;
    }
    result += KANA[char] ?? char;
    i += 1;
  }
  return result;
}

const ARABIC_LETTERS: Record<string, string> = {
  ا: "ā", أ: "a", إ: "i", آ: "ā", ب: "b", ت: "t", ث: "th", ج: "j", ح: "ḥ", خ: "kh",
  د: "d", ذ: "dh", ر: "r", ز: "z", س: "s", ش: "sh", ص: "ṣ", ض: "ḍ", ط: "ṭ", ظ: "ẓ",
  ع: "ʿ", غ: "gh", ف: "f", ق: "q", ك: "k", ل: "l", م: "m", ن: "n", ه: "h", و: "w",
  ي: "y", ى: "ā", ة: "a", ء: "ʾ", ئ: "ʾ", ؤ: "ʾ", پ: "p", چ: "ch", ژ: "zh", گ: "g",
};

const HARAKAT: Record<string, string> = {
  "\u064E": "a", "\u064F": "u", "\u0650": "i", "\u064B": "an", "\u064C": "un",
  "\u064D": "in", "\u0652": "", "\u0651": "",
};

const HAS_ARABIC = /[\u0600-\u06FF]/;

export function romanizeArabic(text: string): string {
  if (!HAS_ARABIC.test(text)) return "";

  let result = "";
  for (const char of text.replace(/\u0640/g, "")) {
    if (HARAKAT[char] !== undefined) {
      result += HARAKAT[char];
      continue;
    }
    result += ARABIC_LETTERS[char] ?? (/\s/.test(char) ? char : "");
  }
  // Assimilate the definite article before sun letters: al-shams -> ash-shams.
  return result.replace(/^ā?l(?=[tthdhrzsshṣḍṭẓn])/, "a").trim();
}

export function romanize(text: string, language: string): string {
  if (language === "ja") return romanizeJapanese(text);
  if (["ar", "ur", "fa"].includes(language)) return romanizeArabic(text);
  return "";
}
