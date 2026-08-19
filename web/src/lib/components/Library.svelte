<script lang="ts">
  import type { SavedTranslationSummary, SavedWordRecord } from "$lib/types";

  interface Props {
    open: boolean;
    lines: SavedTranslationSummary[];
    words: SavedWordRecord[];
    error: string | null;
    onClose: () => void;
    onOpenLine: (id: string) => void;
    onForgetLine: (id: string) => void;
    onForgetWord: (id: string) => void;
  }

  let { open, lines, words, error, onClose, onOpenLine, onForgetLine, onForgetWord }: Props =
    $props();

  let tab = $state<"lines" | "words">("lines");
  let query = $state("");
  let lang = $state("all");

  const langs = $derived(
    [...new Set([...lines.map((line) => line.sourceLanguage), ...words.map((word) => word.sourceLanguage)])].sort(),
  );

  const q = $derived(query.trim().toLowerCase());

  const shownLines = $derived(
    lines.filter((line) => {
      if (lang !== "all" && line.sourceLanguage !== lang) return false;
      if (!q) return true;
      return (
        line.sourceText.toLowerCase().includes(q) || line.fullTranslation.toLowerCase().includes(q)
      );
    }),
  );

  const shownWords = $derived(
    words.filter((word) => {
      if (lang !== "all" && word.sourceLanguage !== lang) return false;
      if (!q) return true;
      return (
        word.source.toLowerCase().includes(q) ||
        word.gloss.toLowerCase().includes(q) ||
        word.parentSentence.toLowerCase().includes(q)
      );
    }),
  );

  const when = (iso: string) =>
    new Date(iso.endsWith("Z") || iso.includes("T") ? iso : iso.replace(" ", "T") + "Z").toLocaleDateString(
      undefined,
      { day: "numeric", month: "short" },
    );

  $effect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });
</script>

{#if open}
  <div class="fixed inset-0 z-50 flex justify-end">
    <button
      type="button"
      class="absolute inset-0 cursor-pointer bg-ink/20"
      aria-label="Close library"
      onclick={onClose}
    ></button>

    <div
      class="relative flex h-full w-full max-w-md flex-col border-l border-border bg-background
             shadow-lift"
      role="dialog"
      aria-modal="true"
      aria-labelledby="library-title"
    >
      <header class="flex items-start justify-between gap-4 px-6 pt-8 pb-4">
        <div>
          <h2 id="library-title" class="font-display text-2xl tracking-tight text-ink italic">
            Library
          </h2>
          <p class="mt-1 font-script text-lg text-ink/50">Lines and words you meant to keep.</p>
        </div>
        <button
          type="button"
          onclick={onClose}
          class="grid size-9 cursor-pointer place-items-center rounded-full text-ink/40
                 hover:text-ink"
        >
          <span class="sr-only">Close</span>
          <span aria-hidden="true" class="text-xl leading-none">×</span>
        </button>
      </header>

      <div class="flex gap-6 px-6 text-[10px] font-bold tracking-[0.2em] uppercase">
        <button
          type="button"
          onclick={() => (tab = "lines")}
          class="cursor-pointer pb-1 {tab === 'lines'
            ? 'border-b-2 border-acid text-ink'
            : 'text-ink/40 hover:text-ink'}"
        >
          Lines {lines.length}
        </button>
        <button
          type="button"
          onclick={() => (tab = "words")}
          class="cursor-pointer pb-1 {tab === 'words'
            ? 'border-b-2 border-acid text-ink'
            : 'text-ink/40 hover:text-ink'}"
        >
          Words {words.length}
        </button>
      </div>

      <div class="mt-4 flex gap-3 px-6">
        <input
          type="search"
          bind:value={query}
          placeholder="Find…"
          class="min-w-0 flex-1 rounded-full border border-border bg-card px-4 py-2 font-sans
                 text-sm text-ink outline-none"
        />
        {#if langs.length > 0}
          <select
            bind:value={lang}
            class="cursor-pointer rounded-full border border-border bg-card px-3 py-2 text-[10px]
                   font-bold tracking-wider text-ink uppercase"
          >
            <option value="all">All</option>
            {#each langs as code (code)}
              <option value={code}>{code}</option>
            {/each}
          </select>
        {/if}
      </div>

      {#if error}
        <p class="mx-6 mt-4 rounded-full bg-coral px-4 py-2 text-sm text-background" role="alert">
          {error}
        </p>
      {/if}

      <div class="mt-4 min-h-0 flex-1 overflow-y-auto px-6 pb-28">
        {#if tab === "lines"}
          {#if shownLines.length === 0}
            <p class="mt-8 max-w-sm font-script text-2xl text-ink/50">
              Lines you keep land here. Pin a breakdown when you want it back.
            </p>
          {:else}
            <ul class="space-y-6">
              {#each shownLines as line (line.id)}
                <li class="border-b border-border pb-6">
                  <button
                    type="button"
                    onclick={() => onOpenLine(line.id)}
                    class="w-full cursor-pointer text-start"
                  >
                    <p class="font-display text-lg text-ink">{line.sourceText}</p>
                    {#if line.fullTranslation}
                      <p class="mt-1 font-script text-xl text-ink/60">{line.fullTranslation}</p>
                    {/if}
                    <p class="mt-2 text-[9px] font-bold tracking-[0.14em] text-ink/40 uppercase">
                      {line.sourceLanguage} → {line.targetLanguage}
                      · {when(line.createdAt)}
                    </p>
                  </button>
                  <button
                    type="button"
                    onclick={() => onForgetLine(line.id)}
                    class="mt-3 cursor-pointer text-[10px] font-bold tracking-wider text-ink/40
                           uppercase hover:text-coral"
                  >
                    Forget
                  </button>
                </li>
              {/each}
            </ul>
          {/if}
        {:else if shownWords.length === 0}
          <p class="mt-8 max-w-sm font-script text-2xl text-ink/50">
            Bookmark a card. Idioms keep the whole span.
          </p>
        {:else}
          <ul class="space-y-6">
            {#each shownWords as word (word.id)}
              <li class="border-b border-border pb-6">
                <p class="font-display text-lg text-ink">{word.source}</p>
                <p class="mt-1 font-script text-xl {word.gloss ? 'text-ink/60' : 'text-ink/30'}">
                  {word.gloss || "—"}
                </p>
                <p class="mt-2 text-[9px] font-bold tracking-[0.14em] text-ink/40 uppercase">
                  {word.kind}
                  {#if word.pos}· {word.pos}{/if}
                  · {word.sourceLanguage} → {word.targetLanguage}
                </p>
                {#if word.parentSentence}
                  <p class="mt-1 text-sm text-ink/50">{word.parentSentence}</p>
                {/if}
                <button
                  type="button"
                  onclick={() => onForgetWord(word.id)}
                  class="mt-3 cursor-pointer text-[10px] font-bold tracking-wider text-ink/40
                         uppercase hover:text-coral"
                >
                  Forget
                </button>
              </li>
            {/each}
          </ul>
        {/if}
      </div>
    </div>
  </div>
{/if}
