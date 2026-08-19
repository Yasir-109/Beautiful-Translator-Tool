<script lang="ts">
  import { writeStrokes } from "$lib/animations";

  let canvas: SVGSVGElement | undefined = $state();

  $effect(() => {
    const svg = canvas;
    if (!svg) return;
    let cancelled = false;
    let stop = () => {};
    writeStrokes(svg).then((fn) => {
      if (cancelled) fn();
      else stop = fn;
    });
    return () => {
      cancelled = true;
      stop();
    };
  });
</script>

<div class="mb-16 md:mb-20" role="status" aria-live="polite">
  <p class="sr-only">Reading the sentence…</p>
  <svg
    bind:this={canvas}
    viewBox="0 0 720 168"
    class="w-full max-w-4xl text-ink"
    fill="none"
    aria-hidden="true"
  >
    <!-- Source-word strokes: heavier, slightly askew, left to right. -->
    <path
      class="stroke"
      stroke="currentColor"
      stroke-width="3.4"
      stroke-linecap="round"
      stroke-linejoin="round"
      d="M18 58 C 28 22, 52 18, 72 52 S 102 92, 128 42"
    />
    <path
      class="stroke"
      stroke="currentColor"
      stroke-width="3.2"
      stroke-linecap="round"
      stroke-linejoin="round"
      d="M168 54 C 186 16, 222 24, 244 56 S 278 88, 312 34"
    />
    <path
      class="stroke"
      stroke="currentColor"
      stroke-width="3.5"
      stroke-linecap="round"
      stroke-linejoin="round"
      d="M348 60 C 364 24, 398 20, 422 54 S 456 94, 492 38"
    />
    <path
      class="stroke"
      stroke="currentColor"
      stroke-width="3.1"
      stroke-linecap="round"
      stroke-linejoin="round"
      d="M528 52 C 548 18, 586 28, 608 58 S 644 84, 688 32"
    />

    <!-- Gloss strokes: thinner script under each word. One acid wash. -->
    <path
      class="stroke"
      stroke="currentColor"
      stroke-width="1.7"
      stroke-linecap="round"
      opacity="0.55"
      d="M22 118 C 44 102, 78 134, 122 112"
    />
    <path
      class="stroke"
      stroke="currentColor"
      stroke-width="1.8"
      stroke-linecap="round"
      opacity="0.55"
      d="M172 116 C 204 98, 248 140, 304 110"
    />
    <path
      class="stroke"
      stroke="var(--acid)"
      stroke-width="2.2"
      stroke-linecap="round"
      d="M352 120 C 392 96, 438 142, 486 108"
    />
    <path
      class="stroke"
      stroke="currentColor"
      stroke-width="1.7"
      stroke-linecap="round"
      opacity="0.55"
      d="M532 114 C 572 100, 620 136, 682 106"
    />
  </svg>
</div>
