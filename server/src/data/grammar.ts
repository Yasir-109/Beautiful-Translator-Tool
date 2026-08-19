/**
 * Closed-class word lists. These are finite in every language here, so tagging
 * against them is exact rather than guessed — the open classes fall back to
 * morphology, and anything still unresolved is left as a plain "word".
 *
 * The third field is an English gloss. Translation-memory APIs return noise for
 * isolated function words ("ist" comes back as "is the following authority"),
 * so these are glossed locally and never sent to a network engine.
 */
export type Entry = [pos: string, tags: string[], gloss: string];

export interface GrammarProfile {
  functionWords: Record<string, Entry>;
  /** Morphological cues applied only when the form is not a function word. */
  suffixes?: Array<[RegExp, string, string[]]>;
  /** True when nouns are capitalised mid-sentence, as in German. */
  capitalisedNouns?: boolean;
}

const de: GrammarProfile = {
  capitalisedNouns: true,
  functionWords: {
    der: ["det", ["DEF", "M", "NOM.SG"], "the"], die: ["det", ["DEF", "F/PL"], "the"],
    das: ["det", ["DEF", "N", "NOM.SG"], "the / that"], den: ["det", ["DEF", "M", "ACC.SG"], "the"],
    dem: ["det", ["DEF", "DAT.SG"], "the"], des: ["det", ["DEF", "GEN.SG"], "of the"],
    ein: ["det", ["INDF"], "a"], eine: ["det", ["INDF", "F"], "a"],
    einen: ["det", ["INDF", "ACC.M"], "a"], einem: ["det", ["INDF", "DAT"], "a"],
    einer: ["det", ["INDF", "DAT.F"], "a"], eines: ["det", ["INDF", "GEN"], "of a"],
    ich: ["pron", ["1", "SG", "NOM"], "I"], du: ["pron", ["2", "SG", "NOM"], "you"],
    er: ["pron", ["3", "SG", "M"], "he"], sie: ["pron", ["3", "SG.F/PL"], "she / they"],
    es: ["pron", ["3", "SG", "N"], "it"], wir: ["pron", ["1", "PL"], "we"],
    ihr: ["pron", ["2", "PL"], "you / her"], mich: ["pron", ["1", "SG", "ACC"], "me"],
    mir: ["pron", ["1", "SG", "DAT"], "to me"], dich: ["pron", ["2", "SG", "ACC"], "you"],
    dir: ["pron", ["2", "SG", "DAT"], "to you"], sich: ["pron", ["REFL"], "oneself"],
    man: ["pron", ["IMPRS"], "one"], wer: ["pron", ["Q"], "who"], was: ["pron", ["Q"], "what"],
    mein: ["det", ["POSS", "1SG"], "my"], dein: ["det", ["POSS", "2SG"], "your"],
    sein: ["det", ["POSS", "3SG"], "his / its"], unser: ["det", ["POSS", "1PL"], "our"],
    in: ["adp", ["LOC"], "in"], an: ["adp", [], "at / on"], auf: ["adp", [], "on"],
    aus: ["adp", ["DAT"], "out of"], bei: ["adp", ["DAT"], "at / near"], mit: ["adp", ["DAT"], "with"],
    nach: ["adp", ["DAT"], "after / to"], von: ["adp", ["DAT"], "from / of"], zu: ["adp", ["DAT"], "to"],
    über: ["adp", [], "over / about"], unter: ["adp", [], "under"], vor: ["adp", [], "before"],
    für: ["adp", ["ACC"], "for"], um: ["adp", ["ACC"], "around / at"], durch: ["adp", ["ACC"], "through"],
    gegen: ["adp", ["ACC"], "against"], ohne: ["adp", ["ACC"], "without"], seit: ["adp", ["DAT"], "since"],
    und: ["conj", ["COORD"], "and"], oder: ["conj", ["COORD"], "or"], aber: ["conj", ["COORD"], "but"],
    denn: ["conj", ["COORD"], "because"], dass: ["conj", ["SUB"], "that"], weil: ["conj", ["SUB"], "because"],
    wenn: ["conj", ["SUB"], "if / when"], ob: ["conj", ["SUB"], "whether"], als: ["conj", ["SUB"], "when / than"],
    nicht: ["part", ["NEG"], "not"], kein: ["det", ["NEG"], "no / none"], keine: ["det", ["NEG", "F"], "no / none"],
    ist: ["aux", ["3", "SG", "PRS"], "is"], sind: ["aux", ["3", "PL", "PRS"], "are"],
    bin: ["aux", ["1", "SG", "PRS"], "am"], bist: ["aux", ["2", "SG", "PRS"], "are"],
    war: ["aux", ["3", "SG", "PST"], "was"], waren: ["aux", ["3", "PL", "PST"], "were"],
    hat: ["aux", ["3", "SG", "PRS"], "has"], habe: ["aux", ["1", "SG", "PRS"], "have"],
    haben: ["aux", ["PL", "PRS"], "have"], hatte: ["aux", ["3", "SG", "PST"], "had"],
    wird: ["aux", ["3", "SG", "FUT"], "will / becomes"], werden: ["aux", ["PL", "FUT"], "will / become"],
    kann: ["aux", ["3", "SG", "MOD"], "can"], muss: ["aux", ["3", "SG", "MOD"], "must"],
    will: ["aux", ["3", "SG", "MOD"], "wants to"], soll: ["aux", ["3", "SG", "MOD"], "should"],
    darf: ["aux", ["3", "SG", "MOD"], "may"], möchte: ["aux", ["3", "SG", "MOD"], "would like"],
    sehr: ["adv", [], "very"], auch: ["adv", [], "also"], noch: ["adv", [], "still"],
    schon: ["adv", [], "already"], nur: ["adv", ["FOC"], "only"], immer: ["adv", [], "always"],
    hier: ["adv", ["LOC"], "here"], da: ["adv", ["LOC"], "there"], jetzt: ["adv", ["TEMP"], "now"],
    ja: ["part", ["AFF"], "yes"], nein: ["part", ["NEG"], "no"], mal: ["part", ["MOD"], "just / once"],
    doch: ["part", ["MOD"], "though / yet"], wohl: ["part", ["MOD"], "probably"],
    eben: ["part", ["MOD"], "just / precisely"], halt: ["part", ["MOD"], "just / simply"],
    wie: ["adv", ["Q"], "how"], wo: ["adv", ["Q"], "where"], wann: ["adv", ["Q"], "when"],
    warum: ["adv", ["Q"], "why"],
    gut: ["adj", [], "good"], gute: ["adj", ["F"], "good"], guten: ["adj", ["ACC"], "good"],
    gutes: ["adj", ["N"], "good"], guter: ["adj", ["M"], "good"],
    schön: ["adj", [], "beautiful / nice"], schönen: ["adj", ["ACC"], "beautiful / nice"],
    ihnen: ["pron", ["DAT", "FORM/3PL"], "you [formal] / them"],
  },
  suffixes: [
    [/(?:heit|keit|ung|schaft|tum|nis)$/i, "noun", ["F"]],
    [/(?:chen|lein)$/i, "noun", ["DIM", "N"]],
    [/(?:lich|isch|bar|sam|haft|los)$/i, "adj", []],
    [/(?:ieren|en|eln|ern)$/i, "verb", ["INF"]],
    [/(?:te|ten|test)$/i, "verb", ["PST"]],
  ],
};

const en: GrammarProfile = {
  functionWords: {
    the: ["det", ["DEF"], "the"], a: ["det", ["INDF"], "a"], an: ["det", ["INDF"], "an"],
    this: ["det", ["DEM", "SG"], "this"], that: ["det", ["DEM", "SG"], "that"],
    these: ["det", ["DEM", "PL"], "these"], those: ["det", ["DEM", "PL"], "those"],
    i: ["pron", ["1", "SG", "NOM"], "I"], you: ["pron", ["2"], "you"], he: ["pron", ["3", "SG", "M"], "he"],
    she: ["pron", ["3", "SG", "F"], "she"], it: ["pron", ["3", "SG", "N"], "it"],
    we: ["pron", ["1", "PL"], "we"], they: ["pron", ["3", "PL"], "they"],
    me: ["pron", ["1", "SG", "ACC"], "me"], him: ["pron", ["3", "SG", "ACC"], "him"],
    her: ["pron", ["3", "SG", "F"], "her"], us: ["pron", ["1", "PL", "ACC"], "us"],
    them: ["pron", ["3", "PL", "ACC"], "them"], my: ["det", ["POSS", "1SG"], "my"],
    your: ["det", ["POSS", "2"], "your"], his: ["det", ["POSS", "3SG"], "his"],
    our: ["det", ["POSS", "1PL"], "our"], their: ["det", ["POSS", "3PL"], "their"],
    its: ["det", ["POSS", "3SG"], "its"],
    in: ["adp", ["LOC"], "in"], on: ["adp", ["LOC"], "on"], at: ["adp", ["LOC"], "at"],
    of: ["adp", ["GEN"], "of"], to: ["adp", [], "to"], for: ["adp", [], "for"],
    with: ["adp", ["COM"], "with"], from: ["adp", ["ABL"], "from"], by: ["adp", [], "by"],
    about: ["adp", [], "about"], into: ["adp", [], "into"], over: ["adp", [], "over"],
    under: ["adp", [], "under"], out: ["adp", [], "out"], up: ["adp", [], "up"],
    down: ["adp", [], "down"], off: ["adp", [], "off"], through: ["adp", [], "through"],
    and: ["conj", ["COORD"], "and"], or: ["conj", ["COORD"], "or"], but: ["conj", ["COORD"], "but"],
    so: ["conj", ["COORD"], "so"], because: ["conj", ["SUB"], "because"], if: ["conj", ["SUB"], "if"],
    when: ["conj", ["SUB"], "when"], while: ["conj", ["SUB"], "while"],
    is: ["aux", ["3", "SG", "PRS"], "is"], are: ["aux", ["PL", "PRS"], "are"],
    am: ["aux", ["1", "SG", "PRS"], "am"], was: ["aux", ["3", "SG", "PST"], "was"],
    were: ["aux", ["PL", "PST"], "were"], be: ["aux", ["INF"], "be"], been: ["aux", ["PTCP"], "been"],
    being: ["aux", ["GER"], "being"], has: ["aux", ["3", "SG", "PRS"], "has"],
    have: ["aux", ["PRS"], "have"], had: ["aux", ["PST"], "had"], do: ["aux", ["PRS"], "do"],
    does: ["aux", ["3", "SG", "PRS"], "does"], did: ["aux", ["PST"], "did"],
    will: ["aux", ["FUT"], "will"], would: ["aux", ["COND"], "would"], can: ["aux", ["MOD"], "can"],
    could: ["aux", ["MOD", "PST"], "could"], should: ["aux", ["MOD"], "should"],
    must: ["aux", ["MOD"], "must"], may: ["aux", ["MOD"], "may"],
    not: ["part", ["NEG"], "not"], no: ["part", ["NEG"], "no"], very: ["adv", [], "very"],
    just: ["adv", [], "just"], only: ["adv", ["FOC"], "only"], really: ["adv", [], "really"],
    never: ["adv", ["NEG"], "never"], always: ["adv", [], "always"],
  },
  suffixes: [
    [/(?:tion|sion|ment|ness|ity|ship|hood)$/i, "noun", []],
    [/(?:ing)$/i, "verb", ["GER"]],
    [/(?:ed)$/i, "verb", ["PST"]],
    [/(?:ly)$/i, "adv", []],
    [/(?:able|ible|ous|ful|less|ish|ive)$/i, "adj", []],
    [/(?:s)$/i, "noun", ["PL"]],
  ],
};

const ja: GrammarProfile = {
  functionWords: {
    は: ["part", ["TOP"], "[topic]"], が: ["part", ["NOM"], "[subject]"], を: ["part", ["ACC"], "[object]"],
    に: ["part", ["DAT/LOC"], "to / at"], へ: ["part", ["ALL"], "towards"], で: ["part", ["INS/LOC"], "at / by"],
    と: ["part", ["COM/QUOT"], "with / that"], の: ["part", ["GEN"], "of / 's"], も: ["part", ["ADD"], "also"],
    から: ["part", ["ABL"], "from"], まで: ["part", ["TERM"], "until"], より: ["part", ["CMPR"], "than"],
    か: ["part", ["Q"], "[question]"], ね: ["part", ["CONF"], "[seeking agreement]"],
    よ: ["part", ["ASSERT"], "[assertion]"], な: ["part", ["ADNOM"], "[adnominal]"],
    です: ["aux", ["COP", "POL"], "is [polite]"], だ: ["aux", ["COP"], "is"],
    でした: ["aux", ["COP", "PST", "POL"], "was [polite]"], ます: ["aux", ["POL"], "[polite]"],
    ました: ["aux", ["PST", "POL"], "[past polite]"], ない: ["aux", ["NEG"], "not"],
    た: ["aux", ["PST"], "[past]"], て: ["part", ["GER"], "[and / -ing]"],
    しまっ: ["aux", ["PERF", "REGRET"], "[completely, regrettably]"],
    たい: ["aux", ["DESID"], "want to"], ほど: ["part", ["EXTENT"], "to the extent of"],
    ながら: ["part", ["SIM"], "while"], そう: ["aux", ["EVID"], "seems"],
    らしい: ["aux", ["EVID"], "apparently"], よう: ["aux", ["SIMIL"], "seems like"],
    べき: ["aux", ["OBLIG"], "should"], ください: ["aux", ["REQ", "POL"], "please [do]"],
    ば: ["part", ["COND"], "if"], たら: ["part", ["COND"], "if / when"],
    ので: ["conj", ["CAUS"], "because"], けど: ["conj", ["ADVERS"], "but"],
    こと: ["noun", ["NMLZ"], "[nominaliser]"],
    いる: ["aux", ["PROG"], "[progressive]"], ある: ["verb", ["EXIST"], "to exist"],
    する: ["verb", [], "to do"], なる: ["verb", [], "to become"],
    この: ["det", ["DEM", "PROX"], "this"], その: ["det", ["DEM", "MED"], "that"],
    あの: ["det", ["DEM", "DIST"], "that over there"], 私: ["pron", ["1", "SG"], "I"],
    僕: ["pron", ["1", "SG", "M"], "I [male]"], 君: ["pron", ["2", "SG"], "you"],
    そして: ["conj", ["COORD"], "and then"], しかし: ["conj", ["ADVERS"], "however"],
    でも: ["conj", ["ADVERS"], "but"],
  },
};

const ar: GrammarProfile = {
  functionWords: {
    في: ["adp", ["LOC"], "in"], من: ["adp", ["ABL"], "from"], إلى: ["adp", ["ALL"], "to"],
    على: ["adp", ["SUPESS"], "on"], عن: ["adp", [], "about"], مع: ["adp", ["COM"], "with"],
    عند: ["adp", ["LOC"], "at"], بين: ["adp", ["LOC"], "between"],
    و: ["conj", ["COORD"], "and"], أو: ["conj", ["COORD"], "or"], لكن: ["conj", ["ADVERS"], "but"],
    أن: ["conj", ["SUB"], "that"], إن: ["conj", ["COND"], "if"], لأن: ["conj", ["CAUS"], "because"],
    الذي: ["pron", ["REL", "M.SG"], "which / who"], التي: ["pron", ["REL", "F.SG"], "which / who"],
    هذا: ["det", ["DEM", "M.SG"], "this"], هذه: ["det", ["DEM", "F.SG"], "this"],
    ذلك: ["det", ["DEM", "M.SG", "DIST"], "that"], أنا: ["pron", ["1", "SG"], "I"],
    أنت: ["pron", ["2", "SG"], "you"], هو: ["pron", ["3", "SG", "M"], "he"],
    هي: ["pron", ["3", "SG", "F"], "she"], نحن: ["pron", ["1", "PL"], "we"],
    هم: ["pron", ["3", "PL", "M"], "they"], لا: ["part", ["NEG"], "not"],
    ما: ["part", ["NEG/Q"], "not / what"], لم: ["part", ["NEG", "PST"], "did not"],
    لن: ["part", ["NEG", "FUT"], "will not"], قد: ["part", ["ASP"], "[already / may]"],
    كان: ["aux", ["3", "SG", "M", "PST"], "was"], يكون: ["aux", ["3", "SG", "M", "PRS"], "is"],
    كل: ["det", ["QUANT"], "every / all"], بعض: ["det", ["QUANT"], "some"],
  },
};

const es: GrammarProfile = {
  functionWords: {
    el: ["det", ["DEF", "M.SG"], "the"], la: ["det", ["DEF", "F.SG"], "the"],
    los: ["det", ["DEF", "M.PL"], "the"], las: ["det", ["DEF", "F.PL"], "the"],
    un: ["det", ["INDF", "M.SG"], "a"], una: ["det", ["INDF", "F.SG"], "a"],
    de: ["adp", ["GEN"], "of"], en: ["adp", ["LOC"], "in"], a: ["adp", ["DAT"], "to"],
    con: ["adp", ["COM"], "with"], por: ["adp", [], "by / for"], para: ["adp", [], "for"],
    sin: ["adp", ["PRIV"], "without"], sobre: ["adp", [], "on / about"],
    y: ["conj", ["COORD"], "and"], o: ["conj", ["COORD"], "or"], pero: ["conj", ["ADVERS"], "but"],
    que: ["conj", ["SUB"], "that"], no: ["part", ["NEG"], "not"], sí: ["part", ["AFF"], "yes"],
    yo: ["pron", ["1", "SG"], "I"], tú: ["pron", ["2", "SG"], "you"], él: ["pron", ["3", "SG", "M"], "he"],
    ella: ["pron", ["3", "SG", "F"], "she"], se: ["pron", ["REFL"], "oneself"],
    es: ["aux", ["3", "SG", "PRS"], "is"], está: ["aux", ["3", "SG", "PRS"], "is [state]"],
    son: ["aux", ["3", "PL", "PRS"], "are"], fue: ["aux", ["3", "SG", "PST"], "was"],
    ha: ["aux", ["3", "SG", "PRS"], "has"], muy: ["adv", [], "very"],
  },
  suffixes: [
    [/(?:ción|sión|dad|tad|eza)$/i, "noun", ["F"]],
    [/(?:mente)$/i, "adv", []],
    [/(?:ar|er|ir)$/i, "verb", ["INF"]],
    [/(?:oso|osa|able|ible)$/i, "adj", []],
  ],
};

const fr: GrammarProfile = {
  functionWords: {
    le: ["det", ["DEF", "M.SG"], "the"], la: ["det", ["DEF", "F.SG"], "the"],
    les: ["det", ["DEF", "PL"], "the"], un: ["det", ["INDF", "M.SG"], "a"],
    une: ["det", ["INDF", "F.SG"], "a"], des: ["det", ["INDF", "PL"], "some"],
    du: ["det", ["PARTV", "M"], "of the / some"], de: ["adp", ["GEN"], "of"],
    à: ["adp", ["DAT"], "to / at"], en: ["adp", ["LOC"], "in"], dans: ["adp", ["LOC"], "in"],
    sur: ["adp", ["SUPESS"], "on"], avec: ["adp", ["COM"], "with"], pour: ["adp", [], "for"],
    et: ["conj", ["COORD"], "and"], ou: ["conj", ["COORD"], "or"], mais: ["conj", ["ADVERS"], "but"],
    que: ["conj", ["SUB"], "that"], ne: ["part", ["NEG"], "not [1/2]"], pas: ["part", ["NEG"], "not [2/2]"],
    je: ["pron", ["1", "SG"], "I"], tu: ["pron", ["2", "SG"], "you"], il: ["pron", ["3", "SG", "M"], "he"],
    elle: ["pron", ["3", "SG", "F"], "she"], nous: ["pron", ["1", "PL"], "we"],
    est: ["aux", ["3", "SG", "PRS"], "is"], sont: ["aux", ["3", "PL", "PRS"], "are"],
    a: ["aux", ["3", "SG", "PRS"], "has"], ça: ["pron", ["DEM"], "that"], très: ["adv", [], "very"],
  },
  suffixes: [
    [/(?:tion|ment|té|ance|ence)$/i, "noun", []],
    [/(?:er|ir|re)$/i, "verb", ["INF"]],
    [/(?:eux|euse|able|if|ive)$/i, "adj", []],
  ],
};

export const GRAMMAR: Record<string, GrammarProfile> = { de, en, ja, ar, es, fr };
