<script lang="ts">
  import type { TranslationResult } from "$lib/types";

  interface Props {
    result: TranslationResult;
  }

  let { result }: Props = $props();

  const CONFIDENCE_NOTE = {
    high: "tight match",
    medium: "partial match",
    low: "loose — trust the keys",
  } as const;

  let copied = $state(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(result.fullTranslation);
      copied = true;
      setTimeout(() => (copied = false), 1600);
    } catch {
      copied = false;
    }
  }
</script>

<section data-coda class="mt-10" style:opacity="0">
  <div class="flex items-center gap-3">
    <span class="silk text-mute">free translation</span>
    <span class="h-[2px] flex-1 bg-line"></span>
    <button
      type="button"
      onclick={copy}
      class="silk cursor-pointer text-mute transition-colors duration-100 hover:text-ink"
    >
      {copied ? "copied" : "copy"}
    </button>
  </div>

  <p
    class="mt-4 font-display text-[1.85rem] leading-[1.15] font-700 tracking-[-0.03em] text-ink
           sm:text-[2.35rem]"
    dir={result.targetRtl ? "rtl" : "ltr"}
    lang={result.targetLanguage}
  >
    {result.fullTranslation}
  </p>

  <p class="silk mt-3 text-mute">
    {result.targetLanguageName} · {CONFIDENCE_NOTE[result.confidence]}
  </p>

  {#if result.alternativeTranslations.length > 0}
    <ul class="mt-5 space-y-2">
      {#each result.alternativeTranslations as alternative (alternative)}
        <li class="flex items-baseline gap-3">
          <span class="silk shrink-0 text-mute">also</span>
          <span
            class="font-display text-[1.05rem] font-600 text-ink"
            dir={result.targetRtl ? "rtl" : "ltr"}
            lang={result.targetLanguage}
          >
            {alternative}
          </span>
        </li>
      {/each}
    </ul>
  {/if}
</section>
