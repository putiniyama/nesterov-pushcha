import { defineConfig } from 'vite';

// base: './' — чтобы собранную игру можно было залить на itch.io или GitHub Pages в любую папку.
export default defineConfig({
  base: './',
  server: { open: true },
  build: { chunkSizeWarningLimit: 2000 },
});
