# Userscript-gjennomgang — lopegutten.user.tpl.js (v2.9.5 → 2.9.6)

Dato: 30.12 · Omfang: malen/driveren/UI-et (`lopegutten.user.tpl.js`, 998 linjer) og `build-userscript.mjs`.
**Ikke rørt:** LAYERS-filene (bot.js, bergen.js, tromso.js, extra.js, ach3.js, kvi.js) og spellogikken.
Validering: `node --check` på mal og ferdig fil, `npx eslint@10.17.0 lopegutten.user.tpl.js` (ren), `node build-userscript.mjs` → `~/lopegutten.user.js`.

## Funn og fikser (alle implementert)

| # | Sted (før/etter endring) | Problem | Fiks |
|---|---|---|---|
| 1 | tpl:125 (var 123) | `TAG` manglet `pump`, men `mode` kan være `'pump'` → logglinjer under PUMP fikk prefiks `undefined `. Død nøkkel `ord` (mode finnes ikke). | `TAG = { onkel:'👑', gjeng:'🤝', pump:'🎰' }` |
| 2 | tpl:39 + tpl:700 + tpl:957 | `lggang-cards`-hendelsen ble lyttet på (dagens-oversikt, kortvelger) men **aldri sendt** → kortvelgerens nedtrekk holdt gammel kortliste etter «💾 Lagre kort» til sideoppfriscing. | `publish()` i sandboxen sender nå `lggang-cards`; `cardsUi` fyller nedtrekket på nytt på hendelsen |
| 3 | tpl:144–146 (`draw`) | 3 s-intervallet tegnet kasse-graf/heat/logg every tick **mens panelet var minimert** (alt skjult) — unødvendig DOM- og canvas-arbeid i lange kjøringer. | Tidlig exit på `ui.min`; kjør-prikken (`.run`) flyttet før exit så statuslyset fortsatt virker minimert |
| 4 | tpl:208–209 (`setMin`) | Etter 20 min minimert varte det opp til 3 s før panelet varte fersk tilstand ved åpning. | `setMin` kaller `draw()` |
| 5 | tpl:169–172 (`kgraf`) | Canvas-bitmap lå fast på 216 px mens CSS skalerer til panelbredden → strukket/blurrete graf ved bredere panel. Placeholder-tekst `#445` på `#0d0d0d` ≈ 1,2:1 kontrast (uielesbar). | Bitmap-følger `clientWidth`; placeholder `#9aa3b5` (som loggen, ≈6,8:1) |
| 6 | tpl:380 (`inGame`) | `$('#game')` uten beskyttelse — hvis spillets `$` mangler (lasterekkefølge), kastet `inGame()` og drepte 60 s/10 s-intervallene med umeldte feil. | try/catch, `false` ved feil (samme semantikk: «ikke i spill») |
| 7 | tpl:337–357 | 60 s-gjenglinjen og 10 s-duellvakta: `await me()`/`await SE`-feil (nettverk) ga umeldte promise-rejections; ett kast drepev intervallets rykk for den runden og spammet konsollen. | Begge løkkene pakket i try/catch (vakta selv skal aldri dø) |
| 8 | tpl:358–359 | Duell-KNAPPENE (`kgPost('answer')`) hadde ingen feilhandtering → tapt svar ga stille brudd og aldri logg. | try/catch med `log('Duell: feil: …')` |
| 9 | tpl:730–736 (`toppUi`) | `api()` (POST) og `get()` (GET) var dupliserte hjelpere med identisk JSON/feilhandtering. | Én felles `api(path, body?)`; `get = api` (kallstedene urørt) |
| 10 | tpl:213 (CSS) | `touch-action:none` på **hele** `#lgBot` blokkerte touch-scrolling i panelets egne rullefelt (`.bd`, `.lg`, `.lbody`) på mobil — innhold lengre enn panelet var urettbart på telefon. | `manipulation` på panelet; `none` bare på dra-flatene `.hd`/`.rz` (drag fungerer som før) |
| 11 | tpl:220/231/246/247/259 (CSS) | Touch-mål under 24 px: faner (6 px padding), radknapper (5×3), duell-JA/NEI (3×10), ⚙ (4×8), ↻ resync (0×5, ≈14 px høy!). ↻-hjørnet 16 px. | Padding bump: faner 8×2, radknapper 7×4, JA/NEI 5×12, ⚙ 6×10, ↻ 3×8; hjørne 20×20 |
| 12 | tpl:254–255 (CSS) | `.ltag`/`.lhead` i `#777` på `#161616` ≈ 4,2:1 — under WCAG AA 4,5:1 for 10 px tekst. | `#999` (≈5,4:1) |
| 13 | tpl:262 (CSS) | Ingen synlig tastaturfokus i mørkt tema (nettoleserens ring er dårlig synlig på `#111`). | `:focus-visible`-ring i gul `#ffe600` |
| 14 | tpl:943–953 (`dagensUi`) | Kortradene (`.drad`, «klikk for å åpne kort») var rene `div`-er: ikke tastaturtilgjengelige, uten rolle/navn. | `role="button" tabindex="0"` + Enter/mellomrom-aktivering via delegert `onkeydown` |
| 15 | tpl:273/286/299 + tpl:938 | Ikonknapper uten tilgjengelig navn (minimer `–`, ⚙, ↻, hjørne) og skrivefeil: «større/mind», «Engangskj\u00f6r» (ö i stedet for ø — fantes i min kopi, filen var allerede riktig ø). | `aria-label` på alle fire; «større/mindre» |
| 16 | tpl:35 (sandbox) | Kommentar-typo «den manually Brent listen» — uleslig. | «den manuelt lagrede lista» |
| 17 | tpl:4 | Versjonen sto på 2.9.5 til tross for endringene. | 2.9.6 |

## Vurdert, men ikke endret (risiko / anbefaling)

1. **Deploy/source-drift i kvi-arkitekturen ( Viktigst).** Den utrullede `~/lopegutten.user.js` (bygget 30.12 03:05) inneholder en eldre kvi-arkitektur: kvi.js med `BOT.kviOppsett`/`bareVindu` og en driver-hook i malen («Kvinesdal-hook på Onkel-løkka», nevnt i commit cddcc5c men **aldri committet**). De committede kildene (8ba489b + cddcc5c, 29.12) byttet bevisst til `kviTick`/`kviGrind`-arkitekturen uten `bareVindu`. Etter bygg på nytt fra nåværende kilder er «bare vinduer»-sperrer i gjeng/$$$/pump-løpene **borte i userscriptet** — ikke pga. denne gjennomgangen, men fordi kildene allerede var videre enn den utrullede byggden. Anbefaling: verifiser at dette er den tiltenkte oppførselen før neste drift, og husk at den gamle byggden finnes i `/tmp/lgg-before.user.js` (flytt den til et trygt sted om den skal bevares).
2. **Ingen `@downloadURL`/`@updateURL`** — Tampermonkey kan ikke auto-oppdatere; hver oppdatering er manuell lim-inn. Legg til når en stabil rå-URL finnes.
3. **`@noframes` mangler** — skriptet ville kjørt i iframes av lopegutten.com. Ingen iframes i dag; legg til ved behov.
4. **`tab.select/fill/type` har ingen null-sjekk** i driverens tab-adapter (tpl:88–90). LAYER-kontrakt — lagene kan avhenge av at feil kastes; rør ikke uten å lese alle kallsteder.
5. **Faner mangler full tablist-ARIA** (rolle/piler). 1–9-hurtigtastene dekker tastatur delvis; full ARIA-tabmønster uten piltaster-støtte blir halvveis og verre enn ingenting.
6. **Loggen er ikke `aria-live`** — ville blitt pratsom med redraw hver 3. s; krever omstrukturering (append i stedet for full rewrite) før det gir mening.
7. **`hentStatus` kutter statusfila ved 40 000 tegn** — kan ødelegge JSON i halen (taes imot med try/catch, men status for tekst-kort kan stille forsvinne). Hev grensen eller hopp heller over rader ved parsing.
8. **`boot()` polling for alltid** (500 ms) hvis spillet aldri definerer `S` — ufarlig, men logg det en gang etter ~60 forsøk.
9. **`oppdater()` i topp-fanen kjører også når fanen er skjult** (JSON-parse av lagring hver 3. s) — billig; gating gir opp til 3 s forsinket forhåndsfyll ved faneskifte, ikke verdt det.
10. **`confirm()`/`alert()`** brukes for send/bekreft — native og kompakte; egne modaler ville vært mer arbeid enn gevinst.

## Endrede filer
- `lopegutten.user.tpl.js` — alle fikser over (997 → 998 linjer).
- `~/lopegutten.user.js` — bygget på nytt av `build-userscript.mjs` (ikke i git, som ment).
- `userscript-review.md` — denne rapporten.

Ikke commitet, som bedt.
