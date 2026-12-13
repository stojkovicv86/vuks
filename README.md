# vukstojkovic.com

Statičan sajt napravljen u [Astro](https://astro.build). Cloudflare Pages ga gradi iz ovog repoa i objavljuje kao čist HTML.

## Gde je šta

| Šta menjaš | Fajl |
|---|---|
| Tekst stranice (EN i SR jedan pored drugog) | `src/content/pages/<stranica>/en.json` i `sr.json` |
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

Početna strana i pet SEO alata su za sada preneti iz starog sajta skoro bez izmena (`src/legacy/`). Početna se menja u fazi 3.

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
