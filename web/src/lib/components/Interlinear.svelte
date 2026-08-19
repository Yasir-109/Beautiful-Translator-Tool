<script lang="ts">
  import { KIND_DOT, type ApparatusEntry } from "$lib/markings";
  import type { TranslationResult, WordGloss } from "$lib/types";

  interface Props {
    result: TranslationResult;
    apparatus: ApparatusEntry[];
    selected: number | null;
    onSelect: (index: number | null) => void;
  }

  let { result, apparatus, selected, onSelect }: Props = $props();

  const TILTS = ["-rotate-1", "rotate-2", "-rotate-2", "rotate-1", "-rotate-1"];

  const marksAt = (index: number) =>
    apparatus.filter((entry) => entry.span && index >= entry.span[0] && index <= entry.span[1]);

  const inSpan = (index: number) => marksAt(index).length > 0;

  const siglumAt = (index: number) =>
    apparatus.find((entry) => entry.span && entry.span[1] === index);

  const clusters = $derived.by(() => {
    const out: { marked: boolean; words: WordGloss[] }[] = [];
    for (const word of result.wordByWord) {
      const marked = inSpan(word.index);
      const last = out.at(-1);
      if (last && last.marked && marked) last.words.push(word);
      else out.push({ marked, words: [word] });
    }
    return out;
  });

  const tagLine = (word: WordGloss) =>
    [word.pos === "word" ? "" : word.pos, ...word.tags].filter(Boolean).join(".").toUpperCase();
</script>

<div
  class="mb-16 flex flex-wrap items-start gap-x-5 gap-y-9 md:mb-20"
  dir={result.sourceRtl ? "rtl" : "ltr"}
  lang={result.sourceLanguage}
>
  {#each clusters as cluster, c (cluster.words[0]!.index)}
    {@const tilt = TILTS[cluster.words[0]!.index % TILTS.length]}
    {@const siglum = siglumAt(cluster.words.at(-1)!.index)}

    <div class="key-in" style:animation-delay={`${c * 70}ms`}>
      {#if cluster.marked}
        <div
          class="tilt-block relative grid w-fit transform-gpu gap-x-6 gap-y-3 transition-transform
                 hover:rotate-0 {tilt}"
          style:grid-template-columns="repeat({cluster.words.length}, max-content)"
        >
          <div
            class="relative col-span-full grid grid-cols-subgrid items-end rounded-3xl
                   border-2 border-dashed border-acid/60 bg-acid/30 px-4 py-4 md:px-6 md:py-6"
          >
            {#each cluster.words as word (word.index)}
              {@const active = selected === word.index}
              <button
                type="button"
                data-word-block
                onclick={() => onSelect(active ? null : word.index)}
                onmouseenter={() => onSelect(word.index)}
                onfocus={() => onSelect(word.index)}
                class="cursor-pointer text-start font-display text-3xl leading-none text-ink
                       md:text-4xl"
              >
                {word.word}
              </button>
            {/each}
            {#if siglum}
              <span
                class="absolute -top-3 -right-3 flex size-8 items-center justify-center
                       rounded-full font-script text-lg text-background italic shadow-lg
                       {KIND_DOT[siglum.kind]}"
              >
                {siglum.siglum}
              </span>
            {/if}
          </div>
          {#each cluster.words as word (word.index)}
            <div>
              <div class="font-script text-xl leading-none text-ink">
                {word.translation || "—"}
              </div>
              <div class="mt-1 text-[9px] font-bold tracking-[0.1em] text-ink/50 uppercase">
                {tagLine(word)}
              </div>
            </div>
          {/each}
        </div>
      {:else}
        {#each cluster.words as word (word.index)}
          {@const active = selected === word.index}
          <button
            type="button"
            data-word-block
            onclick={() => onSelect(active ? null : word.index)}
            onmouseenter={() => onSelect(word.index)}
            onfocus={() => onSelect(word.index)}
            class="tilt-block flex transform-gpu cursor-pointer flex-col gap-3 text-start
                   transition-transform hover:rotate-0 {tilt}"
          >
            <div class="relative rounded-xl border border-border bg-card p-4 shadow-key md:p-6">
              <span class="font-display text-3xl text-ink md:text-4xl">{word.word}</span>
            </div>
            <div class="px-2">
              <div class="font-script text-xl leading-none text-ink/70">
                {word.translation || "—"}
              </div>
              <div class="mt-1 text-[9px] font-bold tracking-[0.1em] text-ink/50 uppercase">
                {tagLine(word)}
              </div>
            </div>
          </button>
        {/each}
      {/if}
    </div>
  {/each}
</div>
