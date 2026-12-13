---
title: "Povratni hreflang linkovi: zašto jedan tag koji fali ruši ceo klaster"
description: "Google veruje hreflang paru samo kad obe stranice pokazuju jedna na drugu. Evo kako jedan povratni link koji fali izbacuje stranice iz klastera i kako da proveriš svoj."
translationKey: hreflang-return-links
category: hreflang
published: "2026-12-13"
updated: "2026-12-13"
tool: hreflang
check: "Ubaci Screaming Frog export, tabelu mapiranja ili XML sitemap u Hreflang validator. Izlistaće svaki povratni link koji fali, pogrešan kod i konflikt, a fajl ne napušta tvoj browser. Interfejs alata je na engleskom."
service: hreflang
snippet: |
  <!-- /en/pricing/ -->
  <link rel="alternate" hreflang="en" href="https://example.com/en/pricing/">
  <link rel="alternate" hreflang="de" href="https://example.com/de/preise/">

  <!-- /de/preise/ : nema linka nazad na /en/pricing/ -->
  <link rel="alternate" hreflang="de" href="https://example.com/de/preise/">
---

Hreflang govori Google-u koju stranicu da prikaže kom jeziku ili tržištu. Radi samo kad se stranice u setu slažu međusobno. Ako engleska stranica navodi nemačku kao svoju alternativu, a nemačka ne navodi englesku nazad, Google taj par ignoriše.

To je pravilo povratnog linka. Lako ga je objasniti i lako pokvariti, jer tagove obično ispisuje šablon ili plugin, a jedan pogrešan šablon utiče na svaku stranicu koja ga koristi.

## Šta je povratni link

Uzmi stranicu sa cenama na engleskom i nemačkom. Svaka stranica navodi sve svoje verzije, uključujući i sebe:

```html
<!-- na https://example.com/en/pricing/ -->
<link rel="alternate" hreflang="en" href="https://example.com/en/pricing/">
<link rel="alternate" hreflang="de" href="https://example.com/de/preise/">
<link rel="alternate" hreflang="x-default" href="https://example.com/en/pricing/">

<!-- na https://example.com/de/preise/ -->
<link rel="alternate" hreflang="en" href="https://example.com/en/pricing/">
<link rel="alternate" hreflang="de" href="https://example.com/de/preise/">
<link rel="alternate" hreflang="x-default" href="https://example.com/en/pricing/">
```

Nemačka stranica linkuje nazad na englesku. Taj link nazad je povratni link. Dva bloka su identična i to je najlakši način da vidiš da je set potpun: svaka stranica u njemu nosi isti spisak.

## Zašto Google ignoriše jednosmeran link

Google-ova dokumentacija to kaže jasno: ako dve stranice ne pokazuju jedna na drugu, tagovi se ignorišu. Razlog je poverenje. Bez tog pravila bilo koji sajt bi mogao da objavi tag kojim sebe proglašava nemačkom verzijom tvoje stranice.

Zato jednosmeran link ne vredi kao pola signala. Za taj par ne vredi ništa, a Google sam bira koju verziju da prikaže. Tako engleska stranica završi u rezultatima u Nemačkoj, ili nemačka u Austriji iako austrijska verzija postoji.

## Kako jedan tag koji fali izbaci ceo klaster

Jedna stranica bez taga uklanja samo svoje parove. Veći problem je odakle tagovi dolaze. Na većini sajtova ih niko ne piše ručno. Šablon ili plugin ispisuje blok za svaku stranicu jednog jezika, pa se greška u tom šablonu ponavlja na svakoj stranici koju on prikazuje.

Ovo su uobičajeni načini na koje se to desi:

1. **Šablon jednog jezika ne ispisuje blok.** Nemački šabloni su pravljeni kasnije i hreflang kod im nikad nije dodat. Svaka engleska stranica pokazuje na nemačku, nijedna nemačka ne pokazuje nazad, i svi englesko-nemački parovi u klasteru otpadaju odjednom.
2. **Povratni link vodi na drugi URL.** Nemačka stranica linkuje nazad na `http://` umesto na `https://`, na URL bez kose crte na kraju ili na URL koji se preusmerava. Za Google je to druga stranica, pa se povratni link ne poklapa.
3. **Cilj nije kanonska stranica koja može da se indeksira.** Alternativni URL ima noindex, vraća 404 ili ima canonical koji pokazuje negde drugde. Google preporučuje da se u hreflang stavljaju samo kanonski URL-ovi, pa i ovi parovi padaju.
4. **Stranica ne navodi samu sebe.** Svaka stranica treba da ima i svoj URL u bloku. Kad fali referenca na samu sebe, set na toj stranici nije potpun.

U svakom od ovih slučajeva tagovi izgledaju u redu na stranici koju otvoriš. Greška se vidi tek kad stranice uporediš jednu sa drugom.

## Kako da proveriš klaster

Ručna provera jednog seta traje nekoliko minuta. Otvori svaki URL u setu, kopiraj njegov hreflang blok i uporedi:

```bash
# ispiši hreflang blok jedne stranice
curl -s https://example.com/de/preise/ \
  | grep -o '<link rel="alternate" hreflang="[^"]*" href="[^"]*"'
```

Za svaku stranicu u setu proveri da:

1. navodi sve ostale stranice iz seta i samu sebe;
2. svaki URL u bloku vraća 200 i kanonska je verzija te stranice;
3. su kodovi jezika i regiona ispravni: ISO 639-1 za jezik i ISO 3166-1 alpha-2 za region, pa `en-GB` radi, a `en-UK` se ignoriše;
4. je `x-default` stranica, ako je koristiš, ista na svakoj stranici.

Na sajtu sa hiljadama stranica uradi isto iz crawl exporta. Uporedi ceo spisak parova, ne stranicu po stranicu: par koji postoji samo u jednom smeru je povratni link koji fali.

## Šta prvo da popraviš

Popravi šablon pre stranica. Ako šablon jednog jezika ne ispisuje blok, jedna izmena vraća sve parove na tom jeziku. Posle toga sredi URL-ove u blokovima tako da se tačno poklapaju sa kanonskim URL-ovima, pa tek onda pojedinačne stranice.

Kad je ispravka objavljena, ponovo pregledaj set. Hreflang problemi se obično vrate sa sledećom izmenom šablona, pa ova provera pripada QA listi za svaki deploy koji dira šablone.
