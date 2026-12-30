import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://wiklapandu.github.io',
  // One small page: styles in the HTML save a request before the first paint.
  build: { inlineStylesheets: 'always' },
  vite: {
    // Three.js is one big file on purpose: it loads after the page is readable.
    build: { chunkSizeWarningLimit: 800 },
  },
});
