import { sveltekit } from "@sveltejs/kit/vite";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [tailwindcss(), sveltekit()],
  optimizeDeps: {
    include: ["svelte", "svelte/store"],
  },
  server: {
    port: 5173,
    proxy: {
      "/bt-api": {
        target: "http://127.0.0.1:3000",
        rewrite: (path) => path.replace(/^\/bt-api/, ""),
      },
    },
  },
});
