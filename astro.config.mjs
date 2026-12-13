import { defineConfig } from 'astro/config';
import crawlGraph from './src/integrations/crawl-graph.mjs';

export default defineConfig({
  site: 'https://vukstojkovic.com',
  trailingSlash: 'always',
  build: { format: 'directory', inlineStylesheets: 'always' },
  compressHTML: true,
  devToolbar: { enabled: false },
  // blog code blocks stay plain text in the site's own colours (no highlighter CSS to ship)
  markdown: { syntaxHighlight: false },
  integrations: [crawlGraph()],
  vite: { ssr: { external: ['@resvg/resvg-js', 'satori'] } },
});
