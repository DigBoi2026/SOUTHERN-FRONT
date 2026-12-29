import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { notesLink } from './scripts/notes-link'; import { clipLink } from './scripts/clip-link';
export default defineConfig({
  base: './',
  server: { hmr: false, watch: { ignored: ['**/notes/**', '**/out/**'] } },
  plugins: [viteSingleFile(), notesLink(), clipLink()],
  build: { target: 'es2022', chunkSizeWarningLimit: 4000, assetsInlineLimit: 100_000_000 },
});
