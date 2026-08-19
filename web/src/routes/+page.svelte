<script lang="ts">
  import { ApiError, fetchLanguages, fetchSavedLines, fetchSavedWords, forgetLine, forgetWord, keepLine, keepWord, openSavedLine, translate } from "$lib/api";
  import Apparatus from "$lib/components/Apparatus.svelte";
  import DeskLead from "$lib/components/DeskLead.svelte";
  import InputLine from "$lib/components/InputLine.svelte";
  import Interlinear from "$lib/components/Interlinear.svelte";
  import Library from "$lib/components/Library.svelte";
  import LoadingLine from "$lib/components/LoadingLine.svelte";
  import Masthead from "$lib/components/Masthead.svelte";
  import { draftFingerprint, draftFromSelection, lineFingerprint, wordFingerprint } from "$lib/library";
  import { buildApparatus, type ApparatusEntry } from "$lib/markings";
  import type { KeepWordDraft, Language, SavedTranslationSummary, SavedWordRecord, TranslationResult } from "$lib/types";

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

  let libraryOpen = $state(false);
  let savedLines = $state<SavedTranslationSummary[]>([]);
  let savedWords = $state<SavedWordRecord[]>([]);
  let libraryError = $state<string | null>(null);
  let keeping = $state(false);

  const apparatus = $derived(result ? buildApparatus(result) : []);
  const activeSample = $derived(
    SAMPLES.find((sample) => sample.text === (live ? text : result?.input))?.text ?? null,
  );
  const lineKept = $derived.by(() => {
    if (!result) return false;
    const print = lineFingerprint(result);
    return savedLines.some((line) => line.fingerprint === print);
  });
  const keptLineId = $derived.by(() => {
    if (!result) return null;
    const print = lineFingerprint(result);
    return savedLines.find((line) => line.fingerprint === print)?.id ?? null;
  });
  const libraryCount = $derived(savedLines.length + savedWords.length);

  function draftAt(index: number) {
    if (!result) return null;
    return draftFromSelection(result, apparatus, index, keptLineId);
  }

  function wordKept(index: number) {
    const draft = draftAt(index);
    if (!draft) return false;
    return savedWords.some((word) => word.fingerprint === draftFingerprint(draft));
  }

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

    refreshLibrary();
  });

  async function refreshLibrary() {
    try {
      const [lines, wordList] = await Promise.all([fetchSavedLines(), fetchSavedWords()]);
      savedLines = lines.entries;
      savedWords = wordList.entries;
      libraryError = null;
    } catch (caught) {
      libraryError =
        caught instanceof ApiError ? caught.message : "The library could not be reached.";
    }
  }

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

  async function saveLine() {
    if (!result || keeping || lineKept) return;
    keeping = true;
    try {
      await keepLine(result);
      await refreshLibrary();
    } catch (caught) {
      error = caught instanceof ApiError ? caught.message : "Could not keep that line.";
    } finally {
      keeping = false;
    }
  }

  async function saveAt(index: number) {
    const draft = draftAt(index);
    if (!draft || wordKept(index)) return;
    await saveDraft(draft);
  }

  async function saveDraft(draft: KeepWordDraft) {
    if (keeping) return;
    keeping = true;
    try {
      await keepWord(draft);
      await refreshLibrary();
    } catch (caught) {
      error = caught instanceof ApiError ? caught.message : "Could not keep that word.";
    } finally {
      keeping = false;
    }
  }

  async function saveEntry(entry: ApparatusEntry) {
    if (!result) return;
    await saveDraft({
      kind: entry.kind,
      source: entry.headword,
      gloss: entry.meaning,
      sourceLanguage: result.sourceLanguage,
      targetLanguage: result.targetLanguage,
      span: entry.span ?? null,
      parentSentence: result.input,
      parentId: keptLineId,
    });
  }

  function entryKept(headword: string, kind: string) {
    if (!result) return false;
    const print = wordFingerprint(result.sourceLanguage, result.targetLanguage, kind as KeepWordDraft["kind"], headword);
    return savedWords.some((word) => word.fingerprint === print);
  }

  async function openLine(id: string) {
    try {
      const { entry } = await openSavedLine(id);
      result = entry.result;
      live = true;
      text = entry.result.input;
      selected = null;
      libraryOpen = false;
      error = null;
    } catch (caught) {
      libraryError = caught instanceof ApiError ? caught.message : "Could not open that line.";
    }
  }

  async function dropLine(id: string) {
    try {
      await forgetLine(id);
      await refreshLibrary();
    } catch (caught) {
      libraryError = caught instanceof ApiError ? caught.message : "Could not forget that line.";
    }
  }

  async function dropWord(id: string) {
    try {
      await forgetWord(id);
      await refreshLibrary();
    } catch (caught) {
      libraryError = caught instanceof ApiError ? caught.message : "Could not forget that word.";
    }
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
    onLibrary={() => (libraryOpen = true)}
    libraryCount={libraryCount}
  />

  <main class="relative mx-auto max-w-6xl">
    <div
      class="pointer-events-none absolute -top-12 -left-12 -z-10 size-48 rounded-full bg-violet/5
             blur-3xl"
    ></div>

    <DeskLead visible={!live && !busy} />

    {#if busy}
      <LoadingLine />
    {:else if result}
      <Interlinear
        {result}
        apparatus={apparatus}
        {selected}
        {keeping}
        {wordKept}
        onSelect={(index) => (selected = index)}
        onKeep={saveAt}
      />
      <Apparatus
        {result}
        entries={apparatus}
        {lineKept}
        {keeping}
        onKeepLine={saveLine}
        onKeepEntry={saveEntry}
        {entryKept}
      />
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

  <Library
    open={libraryOpen}
    lines={savedLines}
    words={savedWords}
    error={libraryError}
    onClose={() => (libraryOpen = false)}
    onOpenLine={openLine}
    onForgetLine={dropLine}
    onForgetWord={dropWord}
  />
</div>
