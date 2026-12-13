/**
 * Blog posts: Markdown files in src/content/blog/<en|sr>/<slug>.md.
 * The file name is the URL slug. translationKey pairs the two languages of one post;
 * hreflang and the language switch point to the pair only when it exists.
 */
import type { Locale } from './site';
import enUi from '../content/blog/en.json';
import srUi from '../content/blog/sr.json';

export const CATEGORIES = ['audits', 'crawl', 'hreflang', 'geo'] as const;
export type Category = (typeof CATEGORIES)[number];

export interface Post {
  locale: Locale;
  slug: string;
  url: string;
  title: string;
  description: string;
  category: Category;
  published: string;     // YYYY-MM-DD
  updated: string;       // YYYY-MM-DD, same as published when never updated
  translationKey: string;
  tool?: string;         // route key of the matching free tool
  check?: string;        // sentence for the "Check your own site" callout
  service?: string;      // id of the related service on /services/
  snippet?: string;      // short code shown on the blog index when the post is the latest
  minutes: number;       // reading time
  words: number;
  html: () => Promise<string>; // article body as HTML, code blocks prepared for the Copy button
  headings: { depth: number; slug: string; text: string }[];
}

const files = import.meta.glob('../content/blog/*/*.md', { eager: true }) as Record<string, any>;

const countWords = (md: string) =>
  md.replace(/```[\s\S]*?```/g, ' ').replace(/<[^>]+>/g, ' ').replace(/[#*_`>\[\]()|-]/g, ' ').split(/\s+/).filter(Boolean).length;

const all: Post[] = Object.entries(files).map(([file, mod]) => {
  const [, locale, name] = file.match(/blog\/(en|sr)\/([^/]+)\.md$/)!;
  const fm = mod.frontmatter;
  if (!CATEGORIES.includes(fm.category)) throw new Error(`${file}: unknown category "${fm.category}"`);
  for (const k of ['title', 'description', 'translationKey', 'published']) if (!fm[k]) throw new Error(`${file}: missing ${k}`);
  const words = countWords(mod.rawContent());
  return {
    locale: locale as Locale,
    slug: name,
    url: locale === 'sr' ? `/sr/blog/${name}/` : `/blog/${name}/`,
    title: fm.title,
    description: fm.description,
    category: fm.category,
    published: String(fm.published),
    updated: String(fm.updated ?? fm.published),
    translationKey: fm.translationKey,
    tool: fm.tool,
    check: fm.check,
    service: fm.service,
    snippet: fm.snippet,
    words,
    minutes: Math.max(1, Math.round(words / 200)),
    html: async () => codeBlocks(await mod.compiledContent(), locale as Locale),
    headings: mod.getHeadings(),
  };
});

/** Posts of one language, newest first. */
export function posts(locale: Locale): Post[] {
  return all.filter((p) => p.locale === locale).sort((a, b) => b.published.localeCompare(a.published) || b.updated.localeCompare(a.updated));
}

/** The same post in the other language, if it exists. */
export function translation(p: Post): Post | undefined {
  return all.find((x) => x.translationKey === p.translationKey && x.locale !== p.locale);
}

/** hreflang alternates for a post: only when both versions exist. */
export function postAlternates(p: Post) {
  const t = translation(p);
  if (!t) return [];
  const en = p.locale === 'en' ? p : t;
  const sr = p.locale === 'sr' ? p : t;
  return [
    { lang: 'en', href: en.url },
    { lang: 'sr-Latn', href: sr.url },
    { lang: 'x-default', href: en.url },
  ];
}

/**
 * Latest posts for the homepage row. On /sr/ Serbian posts come first; when there are fewer than
 * `n`, English posts fill the row (labelled EN), skipping those already shown in Serbian.
 */
export function latest(locale: Locale, n = 3): (Post & { foreign: boolean })[] {
  const own = posts(locale).slice(0, n).map((p) => ({ ...p, foreign: false }));
  if (locale === 'en' || own.length >= n) return own;
  const shown = new Set(own.map((p) => p.translationKey));
  const fill = posts('en').filter((p) => !shown.has(p.translationKey)).slice(0, n - own.length).map((p) => ({ ...p, foreign: true }));
  return [...own, ...fill];
}

/** Newest date (updated or published) among a language's posts, for the sitemap. */
export function newestDate(locale: Locale): string | undefined {
  return posts(locale).map((p) => p.updated).sort().at(-1);
}

/**
 * Wraps every code block in <div class="code"> with its language label and a hidden Copy button.
 * The article script un-hides the button; it is absolutely positioned, so it never moves the layout.
 */
function codeBlocks(html: string, locale: Locale): string {
  const ui = blogUi(locale);
  return html.replace(/<pre\b[^>]*>\s*<code(?: class="([^"]*)")?[^>]*>[\s\S]*?<\/code>\s*<\/pre>/g, (block, cls = '') => {
    const lang = /language-([\w-]+)/.exec(cls)?.[1];
    const tag = lang ? `<span class="code-lang" aria-hidden="true">${lang}</span>` : '';
    return `<div class="code">${tag}${block}<button type="button" class="code-copy" hidden data-copied="${ui.copied}">${ui.copy}</button></div>`;
  });
}

export function blogUi(locale: Locale) {
  return locale === 'sr' ? srUi : enUi;
}

/** 2026-12-13 -> 2026-12-13T00:00:00+01:00 (Belgrade time, summer +02:00), the form Google expects in schema dates. */
export function isoDateTime(d: string): string {
  const tz = new Intl.DateTimeFormat('en-US', { timeZone: 'Europe/Belgrade', timeZoneName: 'longOffset' })
    .formatToParts(new Date(`${d}T12:00:00Z`)).find((x) => x.type === 'timeZoneName')?.value ?? 'GMT+01:00';
  return `${d}T00:00:00${tz.replace('GMT', '') || '+00:00'}`;
}

/** 2026-12-13 -> "13 Dec 2026" / "13. 12. 2026." */
export function formatDate(d: string, locale: Locale): string {
  const [y, m, day] = d.split('-').map(Number);
  if (locale === 'sr') return `${day}. ${m}. ${y}.`;
  const mon = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][m - 1];
  return `${day} ${mon} ${y}`;
}
