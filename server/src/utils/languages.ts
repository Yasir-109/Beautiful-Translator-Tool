export interface Language {
  code: string;
  name: string;
  nativeName: string;
  rtl?: boolean;
}

export const LANGUAGES: Language[] = [
  { code: "en", name: "English", nativeName: "English" },
  { code: "de", name: "German", nativeName: "Deutsch" },
  { code: "ja", name: "Japanese", nativeName: "日本語" },
  { code: "ar", name: "Arabic", nativeName: "العربية", rtl: true },
  { code: "es", name: "Spanish", nativeName: "Español" },
  { code: "fr", name: "French", nativeName: "Français" },
  { code: "it", name: "Italian", nativeName: "Italiano" },
  { code: "pt", name: "Portuguese", nativeName: "Português" },
  { code: "nl", name: "Dutch", nativeName: "Nederlands" },
  { code: "ru", name: "Russian", nativeName: "Русский" },
  { code: "zh", name: "Chinese", nativeName: "中文" },
  { code: "ko", name: "Korean", nativeName: "한국어" },
  { code: "hi", name: "Hindi", nativeName: "हिन्दी" },
  { code: "ur", name: "Urdu", nativeName: "اردو", rtl: true },
  { code: "he", name: "Hebrew", nativeName: "עברית", rtl: true },
  { code: "fa", name: "Persian", nativeName: "فارسی", rtl: true },
  { code: "tr", name: "Turkish", nativeName: "Türkçe" },
  { code: "pl", name: "Polish", nativeName: "Polski" },
  { code: "sv", name: "Swedish", nativeName: "Svenska" },
  { code: "da", name: "Danish", nativeName: "Dansk" },
  { code: "no", name: "Norwegian", nativeName: "Norsk" },
  { code: "fi", name: "Finnish", nativeName: "Suomi" },
  { code: "cs", name: "Czech", nativeName: "Čeština" },
  { code: "el", name: "Greek", nativeName: "Ελληνικά" },
  { code: "uk", name: "Ukrainian", nativeName: "Українська" },
  { code: "ro", name: "Romanian", nativeName: "Română" },
  { code: "hu", name: "Hungarian", nativeName: "Magyar" },
  { code: "th", name: "Thai", nativeName: "ไทย" },
  { code: "vi", name: "Vietnamese", nativeName: "Tiếng Việt" },
  { code: "id", name: "Indonesian", nativeName: "Bahasa Indonesia" },
];

const byCode = new Map(LANGUAGES.map((l) => [l.code, l]));

export const getLanguage = (code: string): Language =>
  byCode.get(code) ?? { code, name: code.toUpperCase(), nativeName: code.toUpperCase() };

export const isRtl = (code: string) => Boolean(byCode.get(code)?.rtl);

export const isSupported = (code: string) => byCode.has(code);

/** ISO 639-3 (what franc returns) to the ISO 639-1 codes translation APIs expect. */
export const ISO3_TO_ISO1: Record<string, string> = {
  eng: "en", deu: "de", jpn: "ja", arb: "ar", spa: "es", fra: "fr", ita: "it",
  por: "pt", nld: "nl", rus: "ru", cmn: "zh", kor: "ko", hin: "hi", urd: "ur",
  heb: "he", pes: "fa", tur: "tr", pol: "pl", swe: "sv", dan: "da", nob: "no",
  nno: "no", fin: "fi", ces: "cs", ell: "el", ukr: "uk", ron: "ro", hun: "hu",
  tha: "th", vie: "vi", ind: "id",
};
