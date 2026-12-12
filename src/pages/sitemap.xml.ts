import type { APIRoute } from 'astro';
import { routes, type RouteKey } from '../lib/routes';
import { SITE } from '../lib/site';
import lastmod from '../data/lastmod.json';

// Pages kept out of the sitemap while they carry noindex.
const NOINDEX = new Set<RouteKey>(['terms']);
const ORDER: RouteKey[] = ['home', 'services', 'work', 'experience', 'products', 'about', 'privacy', 'terms'];
const TOOLS: RouteKey[] = ['redirectMap', 'robots', 'hreflang', 'sitemap', 'logs'];

export const GET: APIRoute = () => {
  const urls: string[] = [];
  const entry = (path: string, alts: [string, string][]) =>
    `  <url>\n    <loc>${SITE}${path}</loc>\n    <lastmod>${(lastmod as Record<string, string>)[path]}</lastmod>\n` +
    alts.map(([l, p]) => `    <xhtml:link rel="alternate" hreflang="${l}" href="${SITE}${p}"/>\n`).join('') + '  </url>';
  for (const locale of ['en', 'sr'] as const)
    for (const k of ORDER) {
      if (NOINDEX.has(k)) continue;
      const r = routes[k] as { en: string; sr: string };
      urls.push(entry(r[locale], [['en', r.en], ['sr-Latn', r.sr], ['x-default', r.en]]));
    }
  for (const k of TOOLS) urls.push(entry((routes[k] as { en: string }).en, []));
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls.join('\n')}\n</urlset>\n`;
  return new Response(xml, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
};
