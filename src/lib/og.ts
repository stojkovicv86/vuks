// og:image cards, 1200x630, rendered at build time (satori -> SVG -> PNG with resvg).
import satori from 'satori';
import { Resvg } from '@resvg/resvg-js';
import fs from 'node:fs';
import path from 'node:path';
import { posts, blogUi } from './blog';

const F = (f: string) => fs.readFileSync(path.join(process.cwd(), 'src/assets/og-fonts', f));
let fonts: any[] | null = null;
const getFonts = () => (fonts ??= [
  { name: 'Archivo', data: F('archivo-700.woff'), weight: 700, style: 'normal' },
  { name: 'Archivo', data: F('archivo-500.woff'), weight: 500, style: 'normal' },
  { name: 'Plex', data: F('plex-mono-400.woff'), weight: 400, style: 'normal' },
]);

const C = { bg: '#100d0e', line: '#241e1d', ink: '#ece6e4', ink3: '#a9a09d', ink5: '#8b807d', acc: '#ff5c47' };
const h = (type: string, props: Record<string, any>, ...children: any[]) => ({ type, props: { ...props, children: children.flat().filter((c) => c !== null && c !== undefined) } });
const wolf = (size: number) =>
  h('svg', { width: size, height: Math.round((size * 460) / 402), viewBox: '50 18 402 460' },
    h('path', { d: 'M113 195V32L205 128H298L390 32V195L437 297L250 462L65 297Z M113 195L205 128 M390 195L298 128 M157 250L205 278V392 M345 250L297 278V392', fill: 'none', stroke: C.acc, 'stroke-width': 22, 'stroke-linejoin': 'miter', 'stroke-miterlimit': 10 }),
    h('path', { d: 'M226 392H275L250.5 418Z', fill: C.acc }));

export interface OgCard { slug: string; title: string; sub?: string; url: string; tag: string }

export async function renderOg({ title, sub = '', url, tag }: OgCard): Promise<Uint8Array> {
  const size = title.length > 70 ? 54 : title.length > 48 ? 62 : title.length > 28 ? 72 : 84;
  const node = h('div', { style: { width: 1200, height: 630, boxSizing: 'border-box', display: 'flex', flexDirection: 'column', background: C.bg, borderTop: `6px solid ${C.acc}`, paddingTop: 58, paddingRight: 80, paddingBottom: 52, paddingLeft: 80, fontFamily: 'Archivo' } },
    h('div', { style: { display: 'flex', alignItems: 'center', gap: 18 } }, wolf(44), h('div', { style: { fontSize: 30, fontWeight: 700, color: C.ink, letterSpacing: -0.6 } }, 'Vuk Stojković')),
    h('div', { style: { display: 'flex', flexDirection: 'column', flexGrow: 1, justifyContent: 'center' } },
      h('div', { style: { fontSize: size, fontWeight: 700, color: C.ink, lineHeight: 1.06, letterSpacing: -size * 0.03, maxWidth: 1000 } }, title),
      sub ? h('div', { style: { marginTop: 22, fontSize: 30, fontWeight: 500, color: C.ink3 } }, sub) : null),
    h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: `1px solid ${C.line}`, paddingTop: 26, fontFamily: 'Plex', fontSize: 22, color: C.ink5 } },
      h('div', {}, url), h('div', {}, tag)));
  const svg = await satori(node as any, { width: 1200, height: 630, fonts: getFonts() });
  return new Resvg(svg, { fitTo: { mode: 'width', value: 1200 } }).render().asPng();
}

const EN = 'Technical SEO and GEO · Belgrade';
const SR = 'Tehnički SEO i GEO · Beograd';
const tool = 'Free, runs in your browser.';
/** One card per page; blog posts get theirs from the post title (title + wolf mark). */
export const ogCards: OgCard[] = [
  { slug: 'home', title: 'Technical SEO audits for sites that publish a lot and rank little', url: '/', tag: EN },
  { slug: 'services', title: 'Six things I fix and exactly what you get', url: '/services/', tag: EN },
  { slug: 'work-with-me', title: 'Work with me: SEO audit or monthly engagement', url: '/work-with-me/', tag: EN },
  { slug: 'experience', title: 'Technical SEO experience', url: '/experience/', tag: EN },
  { slug: 'about-me', title: 'More than four years in technical SEO', url: '/about-me/', tag: EN },
  { slug: 'products', title: 'Three guides for people doing it themselves', url: '/products/', tag: EN },
  { slug: 'privacy-policy', title: 'Privacy policy', url: '/privacy-policy/', tag: EN },
  { slug: 'terms', title: 'Terms of use', url: '/terms/', tag: EN },
  { slug: 'redirect-map-validator', title: 'Redirect map validator', sub: `Chains, loops and conflicts. ${tool}`, url: '/redirect-map-validator/', tag: EN },
  { slug: 'hreflang-validator', title: 'Hreflang validator', sub: `Return links, codes and clusters. ${tool}`, url: '/hreflang-validator/', tag: EN },
  { slug: 'xml-sitemap-analyzer', title: 'XML sitemap analyzer', sub: `Limits, lastmod and duplicates. ${tool}`, url: '/xml-sitemap-analyzer/', tag: EN },
  { slug: 'log-file-analyzer', title: 'Log file analyzer', sub: `Googlebot and AI crawler activity. ${tool}`, url: '/log-file-analyzer/', tag: EN },
  { slug: 'robots-txt-generator', title: 'Robots.txt generator', sub: `Google and AI crawler access. ${tool}`, url: '/robots-txt-generator/', tag: EN },
  { slug: 'sr', title: 'Tehnički SEO audit za sajtove koji objavljuju mnogo, a rangiraju malo', url: '/sr/', tag: SR },
  { slug: 'sr-usluge', title: 'Usluge tehničkog SEO-a: auditi, crawl, hreflang', url: '/sr/usluge/', tag: SR },
  { slug: 'sr-saradnja', title: 'Saradnja: SEO audit ili mesečni angažman', url: '/sr/saradnja/', tag: SR },
  { slug: 'sr-iskustvo', title: 'Iskustvo u tehničkom SEO-u', url: '/sr/iskustvo/', tag: SR },
  { slug: 'sr-o-meni', title: 'Više od 4 godine u tehničkom SEO-u', url: '/sr/o-meni/', tag: SR },
  { slug: 'sr-proizvodi', title: 'Tri vodiča za one koji rade sami', url: '/sr/proizvodi/', tag: SR },
  { slug: 'sr-politika-privatnosti', title: 'Politika privatnosti', url: '/sr/politika-privatnosti/', tag: SR },
  { slug: 'sr-uslovi-koriscenja', title: 'Uslovi korišćenja', url: '/sr/uslovi-koriscenja/', tag: SR },
  { slug: 'blog', title: blogUi('en').ogTitle, url: '/blog/', tag: EN },
  { slug: 'sr-blog', title: blogUi('sr').ogTitle, url: '/sr/blog/', tag: SR },
  ...(['en', 'sr'] as const).flatMap((l) => posts(l).map((p) => ({
    slug: (l === 'sr' ? 'sr-blog-' : 'blog-') + p.slug,
    title: p.title,
    url: p.url,
    tag: `${blogUi(l).title} · ${blogUi(l).categories[p.category]}`,
  }))),
].map((c) => ({ ...c, url: 'vukstojkovic.com' + c.url }));
