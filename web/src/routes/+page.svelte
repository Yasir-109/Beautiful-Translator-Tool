<script lang="ts">
  import { ApiError, fetchLanguages, translate } from "$lib/api";
  import Apparatus from "$lib/components/Apparatus.svelte";
  import InputLine from "$lib/components/InputLine.svelte";
  import Interlinear from "$lib/components/Interlinear.svelte";
  import LoadingLine from "$lib/components/LoadingLine.svelte";
  import Masthead from "$lib/components/Masthead.svelte";
  import { buildApparatus } from "$lib/markings";
  import type { Language, TranslationResult } from "$lib/types";

  const MAX_CHARS = 500;

  const SAMPLES = [
    { label: "German", text: "Ich verstehe nur Bahnhof." },
    { label: "Japanese", text: "猫の手も借りたいほど忙しいです。" },
    { label: "Arabic", text: "يد واحدة لا تصفق في هذا العالم." },
    { label: "English", text: "She spilled the beans, no cap." },
  ];

  /** First paint matches the owner mock so the desk is never empty. */
  const DEMO: TranslationResult = {
    status: "success",
    sourceLanguage: "de",
    sourceLanguageName: "German",
    targetLanguage: "en",
    targetLanguageName: "English",
    sourceRtl: false,
    targetRtl: false,
    input: SAMPLES[0]!.text,
    fullTranslation: "I haven’t the slightest clue.",
    alternativeTranslations: [],
    wordByWord: [
      { word: "Ich", translation: "I", pos: "pron", tags: ["1", "SG", "NOM"], index: 0 },
      { word: "verstehe", translation: "understand", pos: "verb", tags: ["PRES"], index: 1 },
      { word: "nur", translation: "only", pos: "adv", tags: ["FOC"], index: 2 },
      { word: "Bahnhof", translation: "station", pos: "noun", tags: ["SG", "ACC"], index: 3 },
    ],
    phrases: [],
    idioms: [
      {
        idiom: "nur Bahnhof verstehen",
        literalTranslation: "to understand only train station",
        meaning: "To not understand anything at all; it is complete gibberish to me.",
        culturalContext:
          "Traced to WWI soldiers for whom 'Bahnhof' meant the train home — they heard nothing else.",
        alternativeExpressions: ["it's all Greek to me", "I haven't got a clue"],
        register: "idiom",
        span: [2, 3],
      },
    ],
    confidence: "high",
    engine: "sample",
    detected: true,
    cached: false,
    executionTime: 0,
  };

  let text = $state("");
  let target = $state("en");
  let languages = $state<Language[]>([
    { code: "en", name: "English", nativeName: "English" },
    { code: "de", name: "German", nativeName: "Deutsch" },
  ]);

  let result = $state<TranslationResult | null>(DEMO);
  let live = $state(false);
  let error = $state<string | null>(null);
  let busy = $state(false);
  let selected = $state<number | null>(null);
  let inFlight: AbortController | null = null;

  const apparatus = $derived(result ? buildApparatus(result) : []);
  const activeSample = $derived(
    SAMPLES.find((sample) => sample.text === (live ? text : result?.input))?.text ?? null,
  );

  $effect(() => {
    try {
      const remembered = localStorage.getItem("bt-target");
      if (remembered) target = remembered;
    } catch {
      /* ignore */
    }

    fetchLanguages()
      .then((data) => {
        languages = data.languages;
      })
      .catch(() => {
        /* keep defaults */
      });
  });

  function focusComposer() {
    document.getElementById("sentence")?.focus();
  }

  function compose() {
    focusComposer();
  }

  async function run(source = text) {
    const sentence = source.trim();
    if (!sentence || busy) return;

    inFlight?.abort();
    inFlight = new AbortController();

    busy = true;
    error = null;
    selected = null;
    text = sentence;

    try {
      result = await translate(sentence, target, inFlight.signal);
      live = true;
    } catch (caught) {
      if (caught instanceof DOMException && caught.name === "AbortError") return;
      error =
        caught instanceof ApiError
          ? caught.message
          : "That line didn't land. Try again.";
    } finally {
      busy = false;
    }
  }

  function changeTarget(code: string) {
    target = code;
    try {
      localStorage.setItem("bt-target", code);
    } catch {
      /* ignore */
    }
    if (live && text) run(text);
  }
</script>

<div class="min-h-screen bg-background p-6 pb-44 text-ink md:p-12">
  <Masthead
    samples={SAMPLES}
    {activeSample}
    {languages}
    {target}
    onSample={(sample) => run(sample)}
    onCompose={compose}
    onTargetChange={changeTarget}
  />

  <main class="relative mx-auto max-w-6xl">
    <div
      class="pointer-events-none absolute -top-12 -left-12 -z-10 size-48 rounded-full bg-violet/5
             blur-3xl"
    ></div>

    {#if busy}
      <LoadingLine />
    {:else if result}
      <Interlinear
        {result}
        apparatus={apparatus}
        {selected}
        onSelect={(index) => (selected = index)}
      />
      <Apparatus {result} entries={apparatus} />
    {/if}
  </main>

  <InputLine
    value={text}
    maxChars={MAX_CHARS}
    {busy}
    {error}
    onInput={(next) => (text = next)}
    onSubmit={() => run()}
  />
</div>
