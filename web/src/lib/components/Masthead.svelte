<script lang="ts">
  import { toggleTheme } from "$lib/theme";
  import type { Language } from "$lib/types";

  interface Sample {
    label: string;
    text: string;
  }

  interface Props {
    samples: Sample[];
    activeSample: string | null;
    languages: Language[];
    target: string;
    libraryCount: number;
    onSample: (text: string) => void;
    onCompose: () => void;
    onTargetChange: (code: string) => void;
    onLibrary: () => void;
  }

  let {
    samples,
    activeSample,
    languages,
    target,
    onSample,
    onCompose,
    onTargetChange,
    onLibrary,
    libraryCount,
  }: Props = $props();

  let dark = $state(false);

  $effect(() => {
    dark = document.documentElement.classList.contains("dark");
  });
</script>

<nav class="mx-auto mb-10 max-w-6xl md:mb-12">
  <div class="flex items-center justify-between gap-4">
    <a href="/" class="group flex min-w-0 items-center gap-4 no-underline">
      <span
        class="size-8 shrink-0 rotate-12 rounded-full border border-border bg-acid
               transition-transform duration-500 group-hover:rotate-0"
      ></span>
      <span class="font-display text-xl tracking-tight text-ink uppercase italic">
        Beautiful Translator
      </span>
    </a>

    <div class="flex shrink-0 items-center gap-3 md:gap-8">
      <div
        class="hidden gap-6 text-[10px] font-bold tracking-[0.2em] uppercase md:flex"
      >
        {#each samples as sample (sample.label)}
          <button
            type="button"
            onclick={() => onSample(sample.text)}
            class="cursor-pointer pb-1 transition-colors {activeSample === sample.text
              ? 'border-b-2 border-acid text-ink'
              : 'text-ink/40 hover:text-ink'}"
          >
            {sample.label}
          </button>
        {/each}
      </div>

      <label class="sr-only" for="target-lang">Target language</label>
      <select
        id="target-lang"
        value={target}
        onchange={(event) => onTargetChange(event.currentTarget.value)}
        class="hidden cursor-pointer bg-transparent text-[10px] font-bold tracking-[0.2em] text-ink
               uppercase lg:block"
      >
        {#each languages as language (language.code)}
          <option value={language.code}>→ {language.name}</option>
        {/each}
      </select>

      <button
        type="button"
        onclick={async () => {
          dark = await toggleTheme();
        }}
        aria-pressed={dark}
        class="grid size-9 cursor-pointer place-items-center rounded-full text-ink/40
               transition-colors hover:text-ink"
      >
        <span class="sr-only">{dark ? "Day paper" : "Night paper"}</span>
        <svg viewBox="0 0 16 16" class="size-4" aria-hidden="true" fill="currentColor">
          {#if dark}
            <circle cx="8" cy="8" r="3.2" />
          {:else}
            <path d="M13.2 10.2A5.6 5.6 0 0 1 5.8 2.8a5.6 5.6 0 1 0 7.4 7.4Z" />
          {/if}
        </svg>
      </button>

      <button
        type="button"
        onclick={onLibrary}
        class="cursor-pointer text-[10px] font-bold tracking-[0.2em] text-ink/40 uppercase
               hover:text-ink"
      >
        Library
        {#if libraryCount > 0}
          <span class="ml-1 text-ink">{libraryCount}</span>
        {/if}
      </button>

      <button
        type="button"
        onclick={onCompose}
        class="cursor-pointer rounded-full bg-ink px-5 py-3 font-display text-sm font-bold
               tracking-wider text-background uppercase transition-all hover:bg-ink/85 md:px-6"
      >
        Compose
      </button>
    </div>
  </div>

  <div class="mt-6 flex gap-5 overflow-x-auto text-[10px] font-bold tracking-[0.2em] uppercase md:hidden">
    {#each samples as sample (sample.label)}
      <button
        type="button"
        onclick={() => onSample(sample.text)}
        class="cursor-pointer pb-1 whitespace-nowrap transition-colors {activeSample === sample.text
          ? 'border-b-2 border-acid text-ink'
          : 'text-ink/40 hover:text-ink'}"
      >
        {sample.label}
      </button>
    {/each}
  </div>
</nav>
