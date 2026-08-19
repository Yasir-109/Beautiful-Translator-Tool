<script lang="ts">
  interface Props {
    visible: boolean;
  }

  let { visible }: Props = $props();
</script>

{#if visible}
  <header class="mb-12 max-w-3xl md:mb-16">
    <h1 class="font-display text-[2rem] leading-[1.08] tracking-tight text-ink md:text-5xl">
      Sentences taken apart,
      <span class="whitespace-nowrap">
        <span class="relative isolate">
          not replaced
          <span
            class="absolute inset-x-[-0.06em] bottom-[0.08em] -z-10 h-[0.28em] bg-acid"
            aria-hidden="true"
          ></span>
        </span>.
      </span>
    </h1>
    <p class="mt-4 max-w-[36rem] font-script text-2xl leading-snug text-mute">
      Every word, its grammar, and the idiom that makes the line mean something else.
    </p>
  </header>
{/if}
