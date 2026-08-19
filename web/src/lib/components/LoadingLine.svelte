<div class="mb-16 flex flex-wrap items-start gap-x-5 gap-y-9" aria-hidden="true">
  {#each [0, 1, 2, 3] as i (i)}
    <div class="flex flex-col gap-3 {i % 2 === 0 ? '-rotate-1' : 'rotate-2'}">
      <div class="h-[4.5rem] w-[5.25rem] rounded-xl border border-border bg-card shadow-key md:h-[5.25rem] md:w-[6.75rem]">
        <div class="h-full w-1/2 animate-pulse rounded-xl bg-acid/20"></div>
      </div>
      <div class="h-4 w-12 rounded bg-ink/10"></div>
    </div>
  {/each}
</div>
<p class="sr-only">Reading the sentence…</p>
