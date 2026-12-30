# lopegutten-bot

Bot og Tampermonkey-skript for nettspillet [Løpegutten](https://lopegutten.com/), Oslos underverden 1990–1999.

Alt vi har lært om spillet (hva som gir makt, hvordan du tjener mest, gjengen, troféer og felle-situasjoner)
står i **[ERFARINGER.md](ERFARINGER.md)**.

---

## Innhold

### Spillogikken (lag som lastes oppå hverandre)

| Fil | Hva den gjør |
|---|---|
| `bot.js` | Grunnlaget. Handel (ruter, innkjøp, kurerer, salg), regler for dialogene, arrestasjoner, konfrontasjoner, investeringer og figurstart i en slekt (`startFig`). |
| `extra.js` | Alt rundt Gudfar og pengemaskinen. Se lista under. |
| `bergen.js` | Bergen etter Gudfar: varer med Bergensbanen hver uke, Sjø-Sveins jobber og oppgjøret med Hansa-Henrik. |
| `tromso.js` | Tromsø (bare Imperiet): jobbene i Havna, Storgata og Tromsdalen, fleinsopp og grillkampen mot Jølle. |
| `speedrun.js` | «Raskest til Gudfar»: rask handel og rulett-finale. Brukes bare når eieren har sagt ja til kasino. |
| `ordforer.js` | Ordføreren i Imperiet: valgkampen til Holm-Aasheim, nominasjonen og valgnatta. |
| `kvi.js` | Kvinesdal («bygda»), styrt fra hjemme-skjermen: Terje-240s fem jobber, stubben (bombeturen til Russland), muskelbrygg og Oslo-kampen, tillatelsene hos ordføreren, klubbhuset og gjengkampen hos Rullings-Rune. Alt går gjennom spillets egne knapper og vinduer. |

**`extra.js` tar seg av:**
- Produksjonen fullt utbygd: marihuanagård, amfetaminlab og finca.
- Underbossene på full lojalitet, også Morten fra Vålerenga.
- Gjengen, våpen og ledige bydeler.
- Utstyr fra Hovedkvarteret: mobil, nytt SIM-kort, politiradio og helikopter.
- Advokaten Tor Engen Straff.
- **Vålerenga og Vedde-Glenn.** Den kjøper klubben, og spiller bare spesialspill med odds over 20, med keeperfiks og maks innsats.
- Sveitsisk bank, men innskudd først etter at klubben er kjøpt.
- **Skap 214**: åpner skapet og bruker gjenstandene.
- **Ringer slekta** i stedet for å låne hos Lånehaien.
- Valget «Hvilken gudfar blir du?», der den velger Penger.
- Familiemøtene.

**`kvi.js` styres med:**

| Variabel | Betydning |
|---|---|
| `LG_KVI=0` | Slår Kvinesdal-laget av |
| `LG_KVI_MIN` | Minutter mellom rutinebesøk (standard 60). Jobber, leveranser og Oslo-kampen sjekkes hvert 10. minutt |
| `LG_KVI_KEEP` | Kontanter som skal stå igjen etter kjøp hos ordføreren og i klubbhuset (standard 600 mill) |
| `LG_KVI_KORT` | Angrepskort som koster penger (helikopter 20 mill, Stavanger-kofferten 40 mill): `0` = aldri, `1` = alle kort, ikke satt = bare på Onkel-Akans kort |
| `LG_KVI_BRYGG=1` | Kjøp muskelbrygg for videresalg også utenom Oslo-kampen |

Laget gir aldri gaver til ordføreren i gjengkampen, rører aldri prisskiltet og tar aldri «Ei drink til».
Flåtekort tar bare bygdepoeng som holder dem bak Onkel-Akan på gjengens bidragsliste (husregel 6).
Mens Oslo-kampen står (jobb 5), eier laget hovedhandlingen, så ingen handelstur brenner dagene; mens
stubben står (jobb 4), leverer det bombene før noe annet, holder igjen 20 bomber når boten selger, og
kjøper nye hvis de blir tatt. I userscriptet styrer laget fullt bare i 👑 Onkel-løkka; i de andre modusene
svarer det bare på bygdas vinduer («Senere» til Terje) og tar figuren hjem hvis den står i bygda.
Mekanikken står i [ERFARINGER.md](ERFARINGER.md) under «Kvinesdal – bygda».

### Skript som kjører botene (Node + Chromium)

| Fil | Bruk |
|---|---|
| `speedrun.mjs` | `node speedrun.mjs [minutter] [fresh]`: forsøk på Raskest til Gudfar. Starter ny figur i slekta når et forsøk feiler. |
| `gang.mjs` | `LG_CARD=<kode> node gang.mjs [tribute,fight,job]`: dagens gjengoppdrag for ett kort (tributt til respekt-taket, dagens gatekamp, ukejobben). |
| `gang-all.mjs` | `node gang-all.mjs`: det samme for alle kortene i `cards.txt`, noen om gangen. |

**Miljøvariabler:**

| Variabel | Betydning |
|---|---|
| `LG_PROFILE` | Chromium-profilen for kortet (én profil per spillerkort) |
| `LG_CARD` | Kortkoden (bare i miljøet, aldri i filer) |
| `LG_FIGHT` | Hvor gjengen skal slåss. En prioritert liste som `toyen,gamle:20` betyr første bydel der vi leder med mindre enn 20. `duel` betyr ukas duell. Uten verdi velges beste forventede gevinst. |
| `LG_PREFER_IMP` | `1` betyr bruk Imperiet-spillet først når kortet har det |
| `LG_FAM`, `LG_PREFIX` | Slekt og navneprefiks for nye figurer i speedrun |

### Tampermonkey-skript (spill selv med boten i nettleseren)

Ett skript, bygget med `node build-userscript.mjs`, gir `~/lopegutten.user.js`. Det lager ett panel som kan flyttes
og minimeres. Panelet har tre faner og én felles ■ STOPP-knapp:

| Fane | Hva |
|---|---|
| **👑 Onkel** | ▶ SPILL kjører hele boten (`bot.js`, `bergen.js`, `tromso.js`, `extra.js`, `ach3.js`, `kvi.js`) på kortet du er logget inn med. |
| **🤝 Gjeng** | Tributt, dagens gatekamp (kampmål som `gamle,stha,tveita:40`) og dagens andel av ukejobben. Kortvelgeren kjører alt for et annet kort i en privat fane. |

Bare én fane kjører om gangen. Rediger malen `lopegutten.user.tpl.js` og spill-lagene, og bygg på nytt. Ikke rediger
den ferdige fila. Kortkodene til kortvelgeren leses fra ` ved bygging.

---

## Komme i gang

```sh
npm ci                       # puppeteer-core
# Chromium må ligge i /usr/bin/chromium
```

1. Lag én Chromium-profil per spillerkort, og koble kortet i spillet («Har du spillerkort fra før?»).
2. Legg kortkodene i `~/.config/lopegutten-bot/cards.txt`, én `KODE kallenavn` per linje.
3. Kjør skriptene med `LG_PROFILE` (og `LG_CARD` for gjengoppdragene).

---

## Regler botene følger

- **Aldri «Gi opp».**
- **Én bot per spillerkort om gangen.** Skysynken overskriver lagringer ellers. Viser spillet
  «TO SPILL, ÉN SPILLER», stopper boten.
- **Kortkoder hører aldri hjemme i git eller logger.** `cards.txt` og `userscript-cards.json` er i `.gitignore`.
  Kjør `gitleaks` før hver push.

---

## Visste du at … (fun facts)

Alle de 26 «Visste du at»-tekstene fra spillet, sitert ordrett, med skjermbilder og en forklaring av hva vitsen
går ut på: **[funfacts/FUNFACTS.md](funfacts/FUNFACTS.md)**.

> Cannabis Sativa kan bli opptil 1.8 meter høy. Da er den 'høy' da...

> Vigra kom til Norge i 1998. Via Vigra, selvfølgelig. På Vinderen kalte de det et medisinsk gjennombrudd.

## Vaktposter i CI

`npx eslint@10.17.0 .` stopper feil som har skjedd før: ukjente navn, spillvariabler brukt i Node, stier til en annen
brukers hjemmemappe og endring av konstanter. Har spillet fått nye navn, kjør
`node oppdater-spill-globaler.mjs <lagret-spillkilde.html>`.
