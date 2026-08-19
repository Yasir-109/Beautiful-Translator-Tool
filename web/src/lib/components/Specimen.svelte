<script lang="ts">
  import { POS_LABEL } from "$lib/markings";
  import type { TranslationResult, WordGloss } from "$lib/types";

  interface Props {
    word: WordGloss | null;
    result: TranslationResult;
  }

  let { word, result }: Props = $props();

  const facts = $derived(
    word
      ? [
          ["pos", POS_LABEL[word.pos] ?? word.pos],
          ["tags", word.tags.join(" · ")],
          ["root", word.root ?? ""],
          ["say", word.phonetic ?? ""],
          ["note", word.note ?? ""],
        ].filter(([, value]) => value)
      : [],
  );
</script>

<div
  class="mt-6 flex min-h-[3.5rem] flex-wrap items-center gap-x-5 gap-y-2 border-2 border-line
         bg-key px-4 py-3"
  aria-live="polite"
>
  {#if word}
    <span class="font-display text-[1.2rem] font-700 text-ink" lang={result.sourceLanguage}>
      {word.word}
    </span>
    <span class="font-ui text-[1rem] font-500 text-ink">
      {word.translation || "no reliable gloss"}
    </span>
    {#each facts as [label, value] (label)}
      <span class="flex items-baseline gap-1.5">
        <span class="silk text-mute">{label}</span>
        <span class="font-ui text-[0.9rem] text-ink">{value}</span>
      </span>
    {/each}
  {:else}
    <span class="silk text-mute">tab or hover a key</span>
  {/if}
</div>
