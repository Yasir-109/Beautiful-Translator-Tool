<script lang="ts">
  interface Props {
    kept: boolean;
    busy: boolean;
    label: string;
    corner?: "start" | "end";
    onKeep: () => void;
  }

  let { kept, busy, label, corner = "end", onKeep }: Props = $props();
</script>

<button
  type="button"
  onclick={(event) => {
    event.stopPropagation();
    if (!kept) onKeep();
  }}
  disabled={busy || kept}
  aria-pressed={kept}
  aria-label={kept ? `${label} kept` : `Keep ${label}`}
  class="absolute top-2 z-10 grid size-8 place-items-center rounded-full
         transition-opacity duration-200
         focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-offset-2
         focus-visible:outline-ink
         {corner === "start" ? "left-2" : "right-2"}
         {kept
           ? "pointer-events-auto opacity-100 text-ink"
           : "pointer-events-auto cursor-pointer opacity-0 text-ink group-hover:opacity-100 hover:bg-ink/5 [@media(hover:none)]:opacity-100 focus-visible:opacity-100"}"
>
  <svg viewBox="0 0 24 24" class="size-4" aria-hidden="true">
    {#if kept}
      <path
        fill="currentColor"
        d="M7 3h10a1 1 0 0 1 1 1v17.25L12 17.4 6 21.25V4a1 1 0 0 1 1-1Z"
      />
    {:else}
      <path
        fill="none"
        stroke="currentColor"
        stroke-width="1.75"
        stroke-linejoin="round"
        d="M7 3.75h10A1.25 1.25 0 0 1 18.25 5v15.35L12 16.6 5.75 20.35V5A1.25 1.25 0 0 1 7 3.75Z"
      />
    {/if}
  </svg>
</button>
