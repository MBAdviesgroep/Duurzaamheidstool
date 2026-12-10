# Duurzaamheidstool — MB Adviesgroep

Maakt van een verduurzamings- of energierapport (PDF) een A4-dossier voor de financieringsaanvraag:
samenvatting, energieprestatie, maatregelen, financiële analyse, subsidies, ESG-duiding, risico's,
regelgeving (SFDR, Pillar 3, EU-taxonomie, DNSH) en eindadvies.

Voorbeeld zonder upload: open de site met `?demo`.

## Opbouw

```
index.html               startscherm + rapportweergave (alleen markup)
api/upload.js            client-token voor directe upload naar Vercel Blob
api/generate-report.js   AI haalt uitsluitend feiten en classificaties uit de PDF (JSON)
assets/css/base.css      lettertypen en ontwerptokens
assets/css/app.css       startscherm, rapportbalk, bewerkmodus
assets/css/report.css    A4-rapport, compactiestappen en print
assets/js/core.js        bestanden, upload, AI-aanroep, lokale tekstextractie
assets/js/logic.js       normalisatie, reconciliatie van cijfers, teksten, kwaliteitscontroles
assets/js/subsidies.js   regelingen (ISDE, SVVE, SVOH, EIA, MIA\Vamil, Warmtefonds, hypotheek) met peildatum
assets/js/charts.js      grafieken (inline SVG, geen externe libraries)
assets/js/pages.js       de rapportpagina's, A4-fit, layoutcontrole, print
assets/js/app.js         live voorvertoning op het startscherm
assets/js/demo.js        voorbeelddossier (?demo)
assets/js/editor.js      bewerkmodus in het rapport
assets/js/saved.js       dossiers bewaren in de browser
assets/fonts/            Archivo (variabel) en IBM Plex Sans, lokaal gehost
```

## Omgevingsvariabelen (Vercel)

- `OPENAI_API_KEY` — verplicht
- `BLOB_READ_WRITE_TOKEN` (of `BLOB2_READ_WRITE_TOKEN`) — verplicht voor uploads
- `REPORT_MODEL` / `REPORT_MODEL_FALLBACK` — optioneel, standaard `gpt-4.1` / `gpt-4.1-mini`

## Uitgangspunten

- Cijfers komen uit het bronrapport; de AI schrijft geen vrije tekst. Alle teksten worden in
  `logic.js` opgebouwd uit dezelfde genormaliseerde dataset, zodat pagina's elkaar nooit tegenspreken.
- Elke pagina moet op één A4 passen. `fitAllPagesToA4()` comprimeert stapsgewijs
  (witruimte → secundaire tekst); `runLayoutQualityChecks()` controleert daarna overloop,
  minimale lettergroottes en afgekapte disclaimers en meldt afwijkingen in de controlebalk.

## Subsidies bijwerken (jaarlijks)

Alle bedragen en voorwaarden staan in `SUBSIDIE_DB` bovenin `assets/js/subsidies.js`, met peildatum
en bronlinks. ISDE en EIA wijzigen meestal per 1 januari. Pas daar de tarieven, `peildatum` en
`uitvoeringsjaar` aan. Is de peildatum ouder dan 12 maanden, dan toont het dossier een controlepunt.
