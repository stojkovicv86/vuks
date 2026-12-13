# vukstojkovic.com

Statičan sajt napravljen u [Astro](https://astro.build). Cloudflare Pages ga gradi iz ovog repoa i objavljuje kao čist HTML.

## Gde je šta

| Šta menjaš | Fajl |
|---|---|
| Tekst stranice (EN i SR jedan pored drugog) | `src/content/pages/<stranica>/en.json` i `sr.json` |
| Tekst početnih (`/` i `/sr/`), uključujući dijagnostiku | `src/content/home/en.json` i `sr.json` |
| Blog postovi (Markdown; ime fajla je adresa, `translationKey` spaja EN i SR) | `src/content/blog/en/` i `src/content/blog/sr/` |
| Natpisi bloga (kategorije, „Copy“, autor) | `src/content/blog/en.json` i `sr.json` |
| 3D crawl graf u heroju (pravi se posle svakog builda iz sitemapa i linkova) | `src/integrations/crawl-graph.mjs`, `src/components/CrawlGraph.astro` |
| Politika privatnosti i uslovi korišćenja | `src/content/legal/<privacy ili terms>/en.md` i `sr.md` |
| Meni, footer, cookie baner (natpisi) | `src/content/ui/en.json` i `sr.json` |
| Boje i fontovi (tokeni) | `src/styles/tokens.css` |
| Fajlovi fontova (pravi ih `scripts/build-fonts.py`) | `public/fonts/`, `src/styles/fonts.css` |
| Zajednički stilovi (dugmad, liste, kartice) | `src/styles/base.css` |
| Header, footer, dugmad, liste i ostali delovi | `src/components/` |
| Raspored svake vrste stranice | `src/templates/` |
| Adrese stranica (EN i SR parovi) | `src/lib/routes.ts` |
| og:image slike (pravi ih build) | `src/lib/og.ts` |
| sitemap.xml (pravi ga build) | `src/pages/sitemap.xml.ts` |
| robots.txt, slike, PDF-ovi | `public/` |

Pet SEO alata su preneti iz starog sajta skoro bez izmena (`src/legacy/`).

Nov post: dodaj `src/content/blog/en/<adresa>.md` (i po želji srpski par u `sr/` sa istim `translationKey`), sa poljima `title`, `description`, `translationKey`, `category` (audits, crawl, hreflang ili geo), `published`, a po potrebi `updated`, `tool`, `check`, `service` i `snippet`. Sitemap, RSS, og:image i graf se osvežavaju sami pri buildu.

## Kako se radi

```
npm install        # jednom
npm run dev        # lokalni pregled na http://localhost:4321
npm run build      # pravi sajt u folderu dist/
npm run lastmod    # osveži datume izmena za sitemap; pokreni pre svakog commita
```

Datum `lastmod` u sitemapu je datum poslednje izmene teksta te stranice u gitu (`src/data/lastmod.json`).

## Objava

Cloudflare Pages projekat `vukstojkovic` (nalog stojkovicv86) gradi granu `main` na vukstojkovic.com. Svaka druga grana dobija probnu adresu `<grana>.vukstojkovic.pages.dev`, koju Cloudflare štiti od indeksiranja.

Podešavanja builda u Cloudflare-u: Build command `npm run build`, Build output directory `dist`.
