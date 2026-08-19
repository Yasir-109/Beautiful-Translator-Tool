/**
 * End-to-end check across the four languages the project targets. Prints the
 * interlinear layout the frontend renders, so a regression in glossing,
 * segmentation or idiom spans is visible at a glance.
 *
 *   bun scripts/smoke.ts [apiUrl]
 */
import type { TranslationResult } from "../src/types";

const API = process.argv[2] ?? "http://localhost:3000";

const CASES = [
  { label: "German idioms", text: "Ich verstehe nur Bahnhof, das ist nicht mein Bier." },
  { label: "German separable verb", text: "Wir müssen über den Tellerrand schauen." },
  { label: "Japanese", text: "猫の手も借りたいほど忙しいです。" },
  { label: "Arabic", text: "يد واحدة لا تصفق في هذا العالم." },
  { label: "English slang", text: "She spilled the beans, no cap." },
  { label: "Spanish", text: "El gato está fuera de la bolsa." },
];

const pad = (text: string, width: number) => {
  // East Asian glyphs occupy two terminal columns.
  const visual = [...text].reduce((sum, c) => sum + (/[\u3000-\u9FFF\uFF00-\uFF60]/.test(c) ? 2 : 1), 0);
  return text + " ".repeat(Math.max(1, width - visual));
};

let failures = 0;

for (const testCase of CASES) {
  const started = Date.now();
  const response = await fetch(`${API}/translate`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ text: testCase.text }),
  });

  const body = (await response.json()) as TranslationResult & { message?: string };
  console.log(`\n\x1b[1m${testCase.label}\x1b[0m  ${testCase.text}`);

  if (!response.ok || body.status !== "success") {
    failures += 1;
    console.log(`  \x1b[31mFAILED\x1b[0m ${body.message ?? response.status}`);
    continue;
  }

  console.log(
    `  ${body.sourceLanguageName} -> ${body.targetLanguageName}` +
      `  engine=${body.engine}  ${Date.now() - started}ms`,
  );

  const width = 14;
  console.log("  " + body.wordByWord.map((w) => pad(w.word, width)).join(""));
  console.log("  \x1b[36m" + body.wordByWord.map((w) => pad(w.translation || "—", width)).join("") + "\x1b[0m");
  console.log(
    "  \x1b[90m" +
      body.wordByWord.map((w) => pad([w.pos, ...w.tags].join("."), width)).join("") +
      "\x1b[0m",
  );
  if (body.wordByWord.some((w) => w.phonetic)) {
    console.log("  \x1b[90m" + body.wordByWord.map((w) => pad(w.phonetic ?? "", width)).join("") + "\x1b[0m");
  }

  console.log(`  \x1b[1m= ${body.fullTranslation}\x1b[0m`);

  for (const phrase of body.phrases) {
    console.log(`  \x1b[34m[phrase]\x1b[0m ${phrase.phrase} — literally "${phrase.literalTranslation}", means "${phrase.meaning}"`);
  }
  for (const idiom of body.idioms) {
    console.log(`  \x1b[33m[${idiom.register}]\x1b[0m ${idiom.idiom} — ${idiom.meaning}`);
  }

  const glossed = body.wordByWord.filter((w) => w.translation).length;
  const coverage = Math.round((glossed / body.wordByWord.length) * 100);
  if (coverage < 50) {
    failures += 1;
    console.log(`  \x1b[31mLOW GLOSS COVERAGE\x1b[0m ${coverage}%`);
  }
}

console.log(failures === 0 ? "\n\x1b[32mAll cases passed\x1b[0m" : `\n\x1b[31m${failures} case(s) failed\x1b[0m`);
process.exit(failures === 0 ? 0 : 1);
