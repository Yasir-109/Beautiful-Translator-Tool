/**
 * A stand-in OpenAI-compatible endpoint, so the LLM route can be exercised
 * without a key or a network call:
 *
 *   bun scripts/mock-llm.ts
 *   LLM_BASE_URL=http://localhost:4010/v1 LLM_API_KEY=test bun src/index.ts
 *
 * It answers with a fixed analysis of the German sample, deliberately including
 * an out-of-range token index and a bad register so the normalizer's clamping
 * is exercised rather than assumed.
 */
const ANALYSIS = {
  fullTranslation: "I haven't got a clue, and it's none of my business.",
  alternativeTranslations: ["It's all Greek to me, and not my problem."],
  confidence: "high",
  wordByWord: [
    { index: 0, translation: "I", pos: "pron", tags: ["1", "SG", "NOM"], phonetic: "ɪç" },
    { index: 1, translation: "understand", pos: "verb", tags: ["1", "SG", "PRS"], root: "verstehen" },
    { index: 2, translation: "only", pos: "adv", tags: ["FOC"] },
    { index: 3, translation: "train station", pos: "noun", tags: ["ACC", "SG"], note: "Object of the idiom, not a literal station." },
    { index: 4, translation: "that", pos: "pron", tags: ["DEM"] },
    { index: 5, translation: "is", pos: "aux", tags: ["3", "SG", "PRS"] },
    { index: 6, translation: "not", pos: "part", tags: ["NEG"] },
    { index: 7, translation: "my", pos: "det", tags: ["POSS", "1SG"] },
    { index: 8, translation: "beer", pos: "noun", tags: ["NOM", "SG"] },
    { index: 99, translation: "should be dropped", pos: "noun", tags: [] },
  ],
  phrases: [
    {
      phrase: "nur Bahnhof",
      literalTranslation: "only train station",
      meaning: "the fixed object of the idiom",
      span: [2, 3],
      kind: "collocation",
    },
  ],
  idioms: [
    {
      idiom: "nur Bahnhof verstehen",
      literalTranslation: "to understand only train station",
      meaning: "To understand nothing at all.",
      culturalContext: "Model-supplied entry; the bundled dictionary should win over this one.",
      alternativeExpressions: ["it's all Greek to me"],
      register: "not-a-register",
      span: [1, 3],
    },
    {
      idiom: "mein Bier",
      literalTranslation: "my beer",
      meaning: "my concern",
      culturalContext: "Model-only entry, kept because the dictionary does not cover this span alone.",
      alternativeExpressions: ["my problem"],
      register: "colloquial",
      span: [7, 8],
    },
  ],
};

Bun.serve({
  port: 4010,
  fetch(request) {
    if (!new URL(request.url).pathname.endsWith("/chat/completions")) {
      return new Response("not found", { status: 404 });
    }
    // Fenced JSON, which real models emit often enough to be worth handling.
    return Response.json({
      choices: [{ message: { content: "```json\n" + JSON.stringify(ANALYSIS) + "\n```" } }],
    });
  },
});

console.log("Mock LLM endpoint on http://localhost:4010/v1");
