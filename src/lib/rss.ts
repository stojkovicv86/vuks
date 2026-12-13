// RSS 2.0 feed of one language's posts: /blog/rss.xml and /sr/blog/rss.xml.
import { SITE, type Locale } from './site';
import { href } from './routes';
import { posts, blogUi } from './blog';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const rfc822 = (d: string) => new Date(`${d}T09:00:00Z`).toUTCString();

export function rss(locale: Locale): Response {
  const ui = blogUi(locale);
  const list = posts(locale);
  const blog = SITE + href('blog', locale);
  const items = list.map((p) => `    <item>
      <title>${esc(p.title)}</title>
      <link>${SITE}${p.url}</link>
      <guid isPermaLink="true">${SITE}${p.url}</guid>
      <pubDate>${rfc822(p.published)}</pubDate>
      <category>${esc(ui.categories[p.category])}</category>
      <description>${esc(p.description)}</description>
    </item>`).join('\n');
  const newest = list.map((p) => p.updated).sort().at(-1);
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${esc(ui.rssTitle)}</title>
    <link>${blog}</link>
    <atom:link href="${blog}rss.xml" rel="self" type="application/rss+xml"/>
    <description>${esc(ui.metaDescription)}</description>
    <language>${locale === 'sr' ? 'sr-Latn' : 'en'}</language>
${newest ? `    <lastBuildDate>${rfc822(newest)}</lastBuildDate>\n` : ''}${items}
  </channel>
</rss>
`;
  return new Response(xml, { headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' } });
}
