<script lang="ts">
  import "../app.css";

  let { children } = $props();
</script>

<svelte:head>
  <title>Beautiful Translator — sentences taken apart, not replaced</title>
  <meta
    name="description"
    content="An interlinear translator: every word glossed with part of speech and Leipzig tags, idioms and slang explained with the culture that makes them land, free translation underneath."
  />
</svelte:head>

{@render children()}
