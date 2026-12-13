import type { APIRoute } from 'astro';
import { routes, type RouteKey } from '../lib/routes';
import { SITE } from '../lib/site';
import { posts, postAlternates, newestDate } from '../lib/blog';
import lastmod from '../data/lastmod.json';

// Pages kept out of the sitemap while they carry noindex.
const NOINDEX = new Set<RouteKey>(['terms']);
const ORDER: RouteKey[] = ['home', 'services', 'work', 'experience', 'products', 'about', 'blog', 'privacy', 'terms'];
const TOOLS: RouteKey[] = ['redirectMap', 'robots', 'hreflang', 'sitemap', 'logs'];

export const GET: APIRoute = () => {
  const urls: string[] = [];
  const entry = (path: string, date: string | undefined, alts: { lang: string; href: string }[]) =>
    `  <url>\n    <loc>${SITE}${path}</loc>\n` + (date ? `    <lastmod>${date}</lastmod>\n` : '') +
    alts.map((a) => `    <xhtml:link rel="alternate" hreflang="${a.lang}" href="${SITE}${a.href}"/>\n`).join('') + '  </url>';
  const pair = (r: { en: string; sr: string }) => [{ lang: 'en', href: r.en }, { lang: 'sr-Latn', href: r.sr }, { lang: 'x-default', href: r.en }];
  for (const locale of ['en', 'sr'] as const) {
    for (const k of ORDER) {
      if (NOINDEX.has(k)) continue;
      const r = routes[k] as { en: string; sr: string };
      // blog index: the date of the newest post in that language (before the first post: lastmod.json)
      const date = (k === 'blog' ? newestDate(locale) : undefined) ?? (lastmod as Record<string, string>)[r[locale]];
      urls.push(entry(r[locale], date, pair(r)));
    }
    // blog posts: lastmod from the post, hreflang only when the translation exists
    for (const p of posts(locale)) urls.push(entry(p.url, p.updated, postAlternates(p)));
  }
  for (const k of TOOLS) { const p = (routes[k] as { en: string }).en; urls.push(entry(p, (lastmod as Record<string, string>)[p], [])); }
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls.join('\n')}\n</urlset>\n`;
  return new Response(xml, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
};
