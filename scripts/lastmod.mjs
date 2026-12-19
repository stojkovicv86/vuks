// Writes src/data/lastmod.json: for every URL, the date its content last changed.
// Date = last git commit touching the page's content files, or today if they have uncommitted changes.
// Run before each commit (npm run lastmod). The build only reads the JSON, so shallow clones on Cloudflare are fine.
import { execSync } from 'node:child_process';
import fs from 'node:fs';

const sh = (c) => execSync(c, { encoding: 'utf8' }).trim();
const today = new Date().toISOString().slice(0, 10);
// no trim here: the first porcelain line starts with a space (" M path"), trimming it would cut the path
const dirty = new Set(execSync('git status --porcelain --untracked-files=all', { encoding: 'utf8' }).split('\n').filter(Boolean).map((l) => l.slice(3).replace(/"/g, '')));

const pages = {
  '/': ['src/content/home/en.json'], '/sr/': ['src/content/home/sr.json'],
  '/services/': ['src/content/pages/services/en.json'], '/sr/usluge/': ['src/content/pages/services/sr.json'],
  '/work-with-me/': ['src/content/pages/work/en.json'], '/sr/saradnja/': ['src/content/pages/work/sr.json'],
  '/experience/': ['src/content/pages/experience/en.json'], '/sr/iskustvo/': ['src/content/pages/experience/sr.json'],
  '/about-me/': ['src/content/pages/about/en.json'], '/sr/o-meni/': ['src/content/pages/about/sr.json'],
  '/products/': ['src/content/pages/products/en.json'], '/sr/proizvodi/': ['src/content/pages/products/sr.json'],
  '/privacy-policy/': ['src/content/legal/privacy/en.md'], '/sr/politika-privatnosti/': ['src/content/legal/privacy/sr.md'],
  '/terms/': ['src/content/legal/terms/en.md'], '/sr/uslovi-koriscenja/': ['src/content/legal/terms/sr.md'],
};
for (const t of ['redirect-map-validator', 'hreflang-validator', 'xml-sitemap-analyzer', 'log-file-analyzer', 'robots-txt-generator'])
  pages[`/${t}/`] = [`src/legacy/${t}/body.en.html`, `src/legacy/${t}/script.js`];

// Blog posts carry their own dates in front matter. The blog indexes use the newest post; until the first
// post exists they fall back to the dates below (blog labels and template).
pages['/blog/'] = ['src/content/blog/en.json', 'src/templates/BlogIndex.astro'];
pages['/sr/blog/'] = ['src/content/blog/sr.json', 'src/templates/BlogIndex.astro'];
const out = {};
for (const [url, files] of Object.entries(pages)) {
  if (files.some((f) => dirty.has(f))) { out[url] = today; continue; }
  const dates = files.map((f) => sh(`git log -1 --format=%cs -- "${f}"`)).filter(Boolean);
  out[url] = dates.sort().at(-1) ?? today;
}
fs.writeFileSync('src/data/lastmod.json', JSON.stringify(out, null, 2) + '\n');
console.log(out);
