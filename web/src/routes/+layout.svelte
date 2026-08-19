<script lang="ts">
  import "../app.css";

  let { children } = $props();
</script>

<svelte:head>
  <title>Beautiful Translator — interlinear breakdowns of any sentence</title>
</svelte:head>

{@render children()}
