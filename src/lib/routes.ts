import type { Locale } from './site';

/** Every page of the site. Paths keep the exact trailing-slash URLs of the old site. */
export const routes = {
  home: { en: '/', sr: '/sr/' },
  services: { en: '/services/', sr: '/sr/usluge/' },
  work: { en: '/work-with-me/', sr: '/sr/saradnja/' },
  experience: { en: '/experience/', sr: '/sr/iskustvo/' },
  about: { en: '/about-me/', sr: '/sr/o-meni/' },
  products: { en: '/products/', sr: '/sr/proizvodi/' },
  privacy: { en: '/privacy-policy/', sr: '/sr/politika-privatnosti/' },
  terms: { en: '/terms/', sr: '/sr/uslovi-koriscenja/' },
  blog: { en: '/blog/', sr: '/sr/blog/' },
  redirectMap: { en: '/redirect-map-validator/' },
  hreflang: { en: '/hreflang-validator/' },
  sitemap: { en: '/xml-sitemap-analyzer/' },
  logs: { en: '/log-file-analyzer/' },
  robots: { en: '/robots-txt-generator/' },
} as const satisfies Record<string, Partial<Record<Locale, string>>>;

export type RouteKey = keyof typeof routes;

export function href(key: RouteKey, locale: Locale): string {
  const r = routes[key] as Partial<Record<Locale, string>>;
  return r[locale] ?? r.en!;
}

/** Counterpart for the language switch. English-only pages switch to /sr/, as before. */
export function switchHref(key: RouteKey, locale: Locale): string {
  const other: Locale = locale === 'en' ? 'sr' : 'en';
  const r = routes[key] as Partial<Record<Locale, string>>;
  return r[other] ?? routes.home[other];
}

/** hreflang alternates: only when both language versions exist. */
export function alternates(key: RouteKey): { lang: string; href: string }[] {
  const r = routes[key] as Partial<Record<Locale, string>>;
  if (!r.en || !r.sr) return [];
  return [
    { lang: 'en', href: r.en },
    { lang: 'sr-Latn', href: r.sr },
    { lang: 'x-default', href: r.en },
  ];
}
