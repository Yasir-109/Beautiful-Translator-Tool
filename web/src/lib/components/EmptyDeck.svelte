<script lang="ts">
  interface DemoKey {
    word: string;
    gloss: string;
    tag: string;
    bank?: "coral" | "mint" | "violet" | "amber" | "cue";
    siglum?: string;
  }

  interface Pattern {
    label: string;
    text: string;
    keys: DemoKey[];
  }

  interface Props {
    onPlay: (text: string) => void;
  }

  let { onPlay }: Props = $props();

  const PATTERNS: Pattern[] = [
    {
      label: "German",
      text: "Ich verstehe nur Bahnhof, das ist nicht mein Bier.",
      keys: [
        { word: "Ich", gloss: "I", tag: "pron" },
        { word: "verstehe", gloss: "understand", tag: "verb", bank: "coral", siglum: "a" },
        { word: "nur", gloss: "only", tag: "adv", bank: "coral" },
        { word: "Bahnhof", gloss: "station", tag: "noun", bank: "coral" },
        { word: "das", gloss: "that", tag: "det" },
        { word: "ist", gloss: "is", tag: "aux" },
        { word: "nicht", gloss: "not", tag: "part", bank: "coral", siglum: "b" },
        { word: "mein", gloss: "my", tag: "det", bank: "coral" },
        { word: "Bier", gloss: "beer", tag: "noun", bank: "coral" },
      ],
    },
    {
      label: "Japanese",
      text: "猫の手も借りたいほど忙しいです。",
      keys: [
        { word: "猫", gloss: "cat", tag: "noun", bank: "coral", siglum: "a" },
        { word: "の", gloss: "of", tag: "part", bank: "coral" },
        { word: "手", gloss: "hands", tag: "noun", bank: "coral" },
        { word: "も", gloss: "even", tag: "part", bank: "coral" },
        { word: "借り", gloss: "borrow", tag: "verb", bank: "coral" },
        { word: "たい", gloss: "want to", tag: "aux", bank: "coral" },
        { word: "ほど", gloss: "so much", tag: "part" },
        { word: "忙しい", gloss: "busy", tag: "adj" },
        { word: "です", gloss: "is", tag: "aux" },
      ],
    },
    {
      label: "Arabic",
      text: "يد واحدة لا تصفق في هذا العالم.",
      keys: [
        { word: "يد", gloss: "hand", tag: "noun", bank: "amber", siglum: "a" },
        { word: "واحدة", gloss: "one", tag: "adj", bank: "amber" },
        { word: "لا", gloss: "not", tag: "part", bank: "amber" },
        { word: "تصفق", gloss: "clap", tag: "verb", bank: "amber" },
        { word: "في", gloss: "in", tag: "adp" },
        { word: "هذا", gloss: "this", tag: "det" },
        { word: "العالم", gloss: "world", tag: "noun" },
      ],
    },
    {
      label: "English",
      text: "She spilled the beans, no cap.",
      keys: [
        { word: "She", gloss: "sie", tag: "pron" },
        { word: "spilled", gloss: "schüttete", tag: "verb", bank: "coral", siglum: "a" },
        { word: "the", gloss: "die", tag: "det", bank: "coral" },
        { word: "beans", gloss: "Bohnen", tag: "noun", bank: "coral" },
        { word: "no", gloss: "kein", tag: "part", bank: "violet", siglum: "b" },
        { word: "cap", gloss: "Witz", tag: "noun", bank: "violet" },
      ],
    },
  ];

  const BANK: Record<string, string> = {
    coral: "var(--coral)",
    mint: "var(--mint)",
    violet: "var(--violet)",
    amber: "var(--amber)",
    cue: "var(--cue)",
  };

  let current = $state(0);
  const pattern = $derived(PATTERNS[current]!);
</script>

<div class="mt-8">
  <div class="flex flex-wrap gap-2">
    {#each PATTERNS as item, i (item.label)}
      <button
        type="button"
        onclick={() => (current = i)}
        class="silk cursor-pointer border-2 px-4 py-2 transition-colors duration-100"
        style:background={i === current ? "var(--cue)" : "var(--key)"}
        style:color={i === current ? "var(--on-cue)" : "var(--ink)"}
        style:border-color={i === current ? "var(--ink)" : "var(--line)"}
        aria-pressed={i === current}
      >
        {item.label}
      </button>
    {/each}
  </div>

  <p class="mt-5 font-display text-[1.35rem] leading-snug font-700 text-ink sm:text-[1.6rem]">
    {pattern.text}
  </p>

  <div class="mt-4 flex flex-wrap gap-2">
    {#each pattern.keys as key, i (i)}
      <button
        type="button"
        onclick={() => onPlay(pattern.text)}
        class="relative flex min-h-[6.5rem] min-w-[5.25rem] cursor-pointer flex-col items-start
               px-3 py-3 text-start"
        style:background={key.bank ? BANK[key.bank] : "var(--key)"}
        style:color={key.bank ? "var(--on-cue)" : "var(--ink)"}
        style:border="2px solid {key.bank ? BANK[key.bank] : 'var(--line)'}"
      >
        {#if key.siglum}
          <span class="silk absolute -top-2 left-2 bg-panel px-1" style:color={BANK[key.bank ?? "cue"]}>
            {key.siglum}
          </span>
        {/if}
        <span class="font-display text-[1.4rem] leading-none font-700">{key.word}</span>
        <span class="mt-2 font-ui text-[0.9rem] font-500">{key.gloss}</span>
        <span class="silk mt-auto pt-2 opacity-70">{key.tag}</span>
      </button>
    {/each}
  </div>

  <button
    type="button"
    onclick={() => onPlay(pattern.text)}
    class="play-btn silk mt-6 cursor-pointer px-6 py-3"
  >
    Play this pattern
  </button>
</div>
