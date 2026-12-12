import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://vukstojkovic.com',
  trailingSlash: 'always',
  build: { format: 'directory', inlineStylesheets: 'always' },
  compressHTML: true,
  devToolbar: { enabled: false },
  vite: { ssr: { external: ['@resvg/resvg-js', 'satori'] } },
});
