import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { notesLink } from './scripts/notes-link';
export default defineConfig({
  base: './',
  server: { hmr: false, watch: { ignored: ['**/notes/**', '**/out/**'] } },
  plugins: [viteSingleFile(), notesLink()],
  build: { target: 'es2022', chunkSizeWarningLimit: 4000, assetsInlineLimit: 100_000_000 },
});
