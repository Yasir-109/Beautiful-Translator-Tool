<script lang="ts">
  import { KIND_TEXT, type ApparatusEntry } from "$lib/markings";
  import type { TranslationResult } from "$lib/types";

  interface Props {
    result: TranslationResult;
    entries: ApparatusEntry[];
    lineKept: boolean;
    keeping: boolean;
    onKeepLine: () => void;
    onKeepEntry: (entry: ApparatusEntry) => void;
    entryKept: (headword: string, kind: string) => boolean;
  }

  let { result, entries, lineKept, keeping, onKeepLine, onKeepEntry, entryKept }: Props = $props();

  const CONFIDENCE = {
    high: "Confidence 98%",
    medium: "Confidence 72%",
    low: "Loose match",
  } as const;

  const method = $derived(
    result.idioms.length > 0 ? "Idiomatic transfer" : result.engine,
  );
</script>

<section class="grid grid-cols-1 gap-16 border-t border-border pt-16 lg:grid-cols-3">
  <div class="lg:col-span-2">
    <h2 class="mb-10 text-[10px] font-bold tracking-[0.3em] text-ink/40 uppercase">
      Lexical Notes
    </h2>

    {#if entries.length === 0}
      <p class="max-w-xl font-script text-2xl text-ink/50">
        No idioms in this line — the cards are the whole story.
      </p>
    {:else}
      <div class="space-y-12">
        {#each entries as entry (entry.siglum)}
          <div class="flex items-start gap-8">
            <span
              class="mt-1 shrink-0 font-script text-4xl leading-none italic {KIND_TEXT[entry.kind]}"
            >
              {entry.siglum}
            </span>
            <div>
              <h3 class="mb-2 font-display text-2xl text-ink">
                {entry.headword}
                <span
                  class="ml-3 align-middle text-[10px] font-bold tracking-tighter uppercase
                         {KIND_TEXT[entry.kind]}"
                >
                  [{entry.kind}]
                </span>
                <button
                  type="button"
                  onclick={() => onKeepEntry(entry)}
                  disabled={keeping || entryKept(entry.headword, entry.kind)}
                  class="ml-3 cursor-pointer align-middle text-[10px] font-bold tracking-wider
                         text-ink/40 uppercase hover:text-ink disabled:opacity-40"
                >
                  {entryKept(entry.headword, entry.kind) ? "Kept" : "Keep"}
                </button>
              </h3>
              {#if entry.literal}
                <p class="mb-4 font-script text-xl text-ink/50">
                  Literally: “{entry.literal}”
                </p>
              {/if}
              <p class="max-w-xl leading-relaxed text-ink/70">{entry.meaning}</p>
              {#if entry.context}
                <p class="mt-3 max-w-xl leading-relaxed text-ink/60">{entry.context}</p>
              {/if}
            </div>
          </div>
        {/each}
      </div>
    {/if}
  </div>

  <div class="relative mb-10">
    <div class="rotate-1 rounded-3xl border border-border bg-card p-10 shadow-lift">
      <h2 class="mb-8 text-[10px] font-bold tracking-[0.3em] text-ink/40 uppercase">
        Interpretation
      </h2>
      <p
        class="mb-8 font-script text-4xl leading-snug text-ink"
        dir={result.targetRtl ? "rtl" : "ltr"}
        lang={result.targetLanguage}
      >
        {result.fullTranslation}
      </p>
      <div class="flex flex-wrap gap-2 border-t border-border pt-6">
        <span
          class="rounded bg-violet/10 px-2 py-1 text-[10px] font-bold tracking-tighter text-violet
                 uppercase"
        >
          {CONFIDENCE[result.confidence]}
        </span>
        <span class="px-2 py-1 text-[10px] font-bold tracking-tighter text-ink/40 uppercase">
          {method}
        </span>
        <button
          type="button"
          onclick={onKeepLine}
          disabled={keeping || lineKept}
          class="ml-auto cursor-pointer rounded-full px-2 py-1 text-[10px] font-bold
                 tracking-tighter text-ink uppercase hover:bg-ink/5 disabled:opacity-40"
        >
          {lineKept ? "Kept" : "Keep this line"}
        </button>
      </div>
    </div>
    <div
      class="pointer-events-none absolute -right-4 -bottom-6 select-none font-script text-5xl
             text-acid"
    >
      fin.
    </div>
  </div>
</section>
