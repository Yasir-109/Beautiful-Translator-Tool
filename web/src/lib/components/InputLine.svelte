<script lang="ts">
  interface Props {
    value: string;
    maxChars: number;
    busy: boolean;
    error: string | null;
    onSubmit: () => void;
    onInput: (text: string) => void;
  }

  let { value, maxChars, busy, error, onSubmit, onInput }: Props = $props();

  const over = $derived(value.length > maxChars);

  function onKeydown(event: KeyboardEvent) {
    if (event.key === "Enter") {
      event.preventDefault();
      onSubmit();
    }
  }
</script>

<footer class="fixed bottom-10 left-1/2 z-40 w-full max-w-3xl -translate-x-1/2 px-6">
  {#if error}
    <p
      class="mb-3 rounded-full bg-coral px-5 py-2 text-center text-sm text-background"
      role="alert"
    >
      {error}
    </p>
  {/if}

  <div
    class="flex items-center gap-4 rounded-full border border-border bg-card/80 p-3 shadow-lift
           backdrop-blur-xl"
  >
    <div class="relative min-w-0 flex-1">
      {#if !value}
        <label
          for="sentence"
          class="pointer-events-none absolute inset-y-0 left-4 flex items-center font-script
                 text-2xl text-ink/50 italic md:left-6"
        >
          Type here...
        </label>
      {/if}
      <input
        id="sentence"
        {value}
        type="text"
        maxlength={maxChars + 80}
        autocomplete="off"
        spellcheck="false"
        aria-label="Sentence to translate"
        oninput={(event) => onInput(event.currentTarget.value)}
        onkeydown={onKeydown}
        class="w-full border-none bg-transparent py-2 pr-2 pl-4 font-sans text-lg text-ink
               outline-none md:pl-6"
      />
    </div>

    {#if value}
      <span
        class="hidden shrink-0 text-[10px] font-bold tracking-wider uppercase sm:inline
               {over ? 'text-coral' : 'text-ink/40'}"
      >
        {value.length}/{maxChars}
      </span>
    {/if}

    <button
      type="button"
      onclick={onSubmit}
      disabled={busy || over || value.trim().length === 0}
      aria-label="Analyze sentence"
      class="flex size-12 shrink-0 cursor-pointer items-center justify-center rounded-full bg-ink
             transition-transform hover:scale-105 disabled:cursor-not-allowed disabled:opacity-40"
    >
      <span class="size-2 rounded-full bg-acid {busy ? 'animate-pulse' : ''}"></span>
    </button>
  </div>
</footer>
