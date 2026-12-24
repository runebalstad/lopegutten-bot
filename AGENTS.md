# AGENTS.md – lopegutten-bot

For AI-agenter som skal drifte eller endre botene. Start med å lese kildekoden (chrome-devtools) Les også [README.md](README.md) (filene og bruken) og
[ERFARINGER.md](ERFARINGER.md) (spillmekanikk og lærdommer).

## Forbud (ikke bryt disse)

1. **Aldri** klikk «Gi opp».
2. **Aldri tyst** («📞 TYST»): vi er lojale hardbarka kriminelle som alle stoler på. Motta tyst/utpresning håndteres av reglene — vi ringer aldri politiet om andre.
3. **Gambling/bestikkelser — risiko-basert regel**
   - **Tillatt:** Vålerenga/Glenn spesialspill (fiks = positiv forventet verdi) · rulett-pumping i
     Imperiet/makt-run med stor kasse (maks 5 mill per pump, bank mellom pumpene, aldri tap-jakt) ·
     bestikkelser når kostnaden er mindre enn forventet tap (toller 115k, utpresning ved stor kasse,
     Kappelem) · kasino-pumping på eget kasino (inntekt).
   - **Fortsatt forbudt:** lotto (ren negativ forventet verdi), veddemål uten fiks (Ullevål tilfeldig),
     gambling med liten kasse eller når tap kan ødelegge løpet, og aldri tyst (egen husregel).
4. **Én bot per spillerkort.** Sjekk med `pgrep -af "<skript>.mj[s]"` før du starter noe. Viser spillet
   «TO SPILL, ÉN SPILLER», skal boten stoppe, ikke velge.
6. **Onkel-Akan er #1 på alle spiller-lister — flåten henger rett bak ham.**
   Gjengkortene kan godt føres på listene (Norgeslista, 601–603, Stavanger osv.), men
   aldri foran Onkel-Akan. Bot-økter har hold-bak-vakt: hsSubmit sammenligner mot
   HS.top() og holder kortet unna (HOLDBAK-logg) så lenge kortets makt ville passere
   Onkels (eller ev. dagens leder). Kan lista ikke leses, holdes det unna — konservativt.
   Stavanger-grinden stopper utbyggingen ved LG_STV_TAK (default 40,85 mrd — rett under
   Onkels 40,9 mrd-synkmål, over dagens #2 på 40,815 mrd).
   **Unntak: 604 Rikeste gjeng.** Onkel-Akan er selv med i gjengen (ØBB), så gjengens
   1. plass ER hans. Kassa skal pumpes forbi FRP (118,1 bn = 118 100 mrd i spillets format —
   verifisert fra rik-lista 21.12) uten tak — ingen LG_KASSE_TAK.
7. **Kortkoder hører aldri hjemme i git, logger eller filer som deles.** Kjør `gitleaks detect` før hver push.
8. **Samtidighet og tempo (IP-svarteliste-vakt):**
   - Maks **1 aktiv økt per spillerkort** (opptil 11 kort / 22 økter `imp+nor` totalt).
   - Kontinuerlig `IMP`-drift: maks **`LG_IMPMAKS=6`** samtidige økter med **`50 s`** startspredning via WARP-proxy (`127.0.0.1:40000`).
   - `NOR`-sykluser: maks **`LG_PAR=11`** med **`10 s`** startspredning og **`240 s`** pause etter hver runde; nattjobb maks **`LG_PAR=22`** med **`15 s`** startspredning.
   - Start aldri mange Chromium-økter uten spredning og aldri direkte uten WARP når flåten kjører.

## Hvordan lagene henger sammen

- Spill-lagene (`bot.js`, `extra.js`, `bergen.js`, `tromso.js`, `speedrun.js`, `ordforer.js`) lastes med
  `(0, eval)(...)` i Node, med et `tab`-objekt der `tab.evaluate` er `page.evaluate`.
- Hjelpefunksjoner ligger på `globalThis`. Senere lag overstyrer `handle`, `mainAction`, `route` og så videre.
- Rekkefølgen er `bot.js` først, så `bergen.js` / `tromso.js`, og `extra.js` sist.
- Userscriptene bygges av de samme lagene. Byggeskriptet flytter `globalThis.` over på et privat `BOT`-objekt.
  Endre lagene eller malene, og bygg på nytt.

## Kjente feller

- **Figurer får gatenavn underveis** (for eksempel «Tjukken»). Kjenn igjen en figur på `S.dyn.t` eller Gudfar-dagen,
  ikke på navnet.
- **En slektsgren lages først når figuren når år 2000.** En gammel lagring som lastes og spilles til 2000 på nytt,
  gir en dobbel gren.
- **I Tromsø må du aldri lukke alle dialoger blindt** (`closeAll`). Den siste knappen er «Kjøp av Boris».
- **Botens standardregler** sier nei til spesialoppdrag og velger «hold deg utenfor». Det må overstyres når et
  trofé eller oppdrag skal tas.
- **`pgrep -f` treffer sitt eget skall.** Bruk mønstre som `kasse-card.mj[s]`.

## Konvensjoner

- Kode og kommentarer kort og konkret, gjerne på norsk.
- Hver handling skal kunne leses i loggen (`say(...)` / `log(...)`).
- Etter endring: `node --check <fil>`, og en kort testkjøring før langkjøring.

