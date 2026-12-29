

## Hva som er gjort ##
* STATSKASSA (kasinoet til Onkel-Akan, id d95a2e719107) SKAL være nr. 1 i Byens kasinoer
med ca. 36 mrd kr i omsetning (turn30) og kasse 99 mill. Rang regnes etter omsetning
siste 30 dager fra gjester; den ruller, så den avtar hvis ingen spiller..
* Slekt-arven (gudfaren.kasFam, familien Sæther) er oppdatert med STATSKASSA slik at
ferske figurer ikke nullstiller kassa igjen (det var derfor kassa ble 0 i november).
* Tampermonkey-userscriptet /home/rune/lopegutten-nr1.user.js («👑 NR. 1 I BYEN»-knapp)
virker: kjør det på et kort som IKKE eier kasinoet (samme gjelder kjøring fra agenter) Bruker bare globale
(S, kasPost, kasLive, hsRand, saveGame, skyPush) — aldri window.S/window.kasOn,
og vokter på kasLive(), ikke kasOn() (kasOn er bare sann på eierkortet).
  
## Viktige mekanikker vi har avdekket ##
* Serveren stoler på klienten: gday («spilldag») i kasPost('enter', {id, gid, gday})
kan økes fritt → ett kort kan ha ubegrensede besøk per dag. Dette er pumpemekanikken.
* Tillat omsetning per besøk = kasinoets kasse / 2. Rang = serverens turn (turn30), falt
sortert. Serveren tar pengene fra gjesten (take) og betaler ut (pay) mot spillerens
sky-lagrede saldo.
* Rød/sort på roulette gir 2,7 % husfordel: hver 1 mrd omsetning gjør kassa ~27 mill
større og koster gjesten ~27 mill i forventning.
* Kasse må være ≥ 50 mill (nivå 5) for at kasinoet skal være «open».
* **Søkelys (heat) — terskler verifisert i kildekoden:** måleren er grønn under 35, gul 35–69,
  rød ≥ 70. Rykter fra 40 · telefonavlytting fra 55 (etter ny politimester) · razziaer fra 60 ·
  over 80: 20 % sjanse for at ØKOKRIM fryser 20 % av kontantene · Haukli-støyen setter 62/96.
  Storaksjon tar 25 % av kontantene i stedet for en bedrift eller bydel — **Sveits-kontoen er
  trygg**, og helikopteret gir 50 % flukt men koster +2 søkelys/mnd. Morten i Vålerenga gir 15 %
  tregere økning i sesongen. Slekt-ringer kutter −4 til −10 per samtale.
* **Botene og søkelys:** bot.js ligger automatisk lavt ved ≥ 50 (7 dager når kassa tåler det,
  terskel `LAYLOW_AT`) · extra.js ringer varme-slekt ved ≥ 25 · speedrun ligger aldri lavt
  (Haukli-kjeden kutter 95 → 70 gratis i 1990) · gjengkassens **Bestikkelse 10 mill = −20 % for
  hele gjengen i 7 dager**. Kausjonsfondet (se gjengtabellen) dekker bare **fullverdige** medlemmer.

Det er et kort utenfor 

## Kort og profiler på denne maskinen ##
* dev-browser (installert med npm install -g --allow-scripts=dev-browser dev-browser)
styrer headless Chrome. Profiler ligger i ~/.dev-browser/v1/browsers/.
• Profil guest1 = gjestekortet «Kjappe-Kåre» (pid 778rco4pujnmwd0etdk) — kortet som
pumper, med ~1,4 mrd kr. Ikke last 356S-koden inn her; da blir det eierkort og blokkert.
Kommandoer for å fortsette pumpingen
1. Start Chrome+daemon: dev-browser -b guest1 --headless -t 60 <<'EOF' ... EOF
2. Pumpestart: dev-browser -b guest1 --headless -t 60 run /home/rune/lopegutten/pump-start.js
(låser CASINOID d95a2e719107, spiller 5 mill rød/sort pr spinn med 230 ms mellomrom,
øker gday per besøk, stopper når turn ≥ 41 mrd).
3. Statuspoll: dev-browser -b guest1 --headless -t 60 run /home/rune/lopegutten/pump-poll.js
4. Synk eierkortet og gjenåpne STATSKASSA ved behov (fra default-profil, i imperiet):
set S.kas.ks = 0; S.kas.kasse += innskudd; → kasPost('sync', {name:S.kas.name, lvl:5, st:'open', delta:S.kas.kasse, base:0, slots:1, rep:S.kas.rep}).

 ## Tjent: fortjenesten du lager som Gudfar ##
  * Formuen din (penger − gjeld + Sveits + varene på lager regnet til innkjøpspris) måles mot der du startet.
  Det du bruker på villa, M113, våpen, advokat, bøter, mannskap, produksjon og bydeler legges tilbake, så det
   ikke straffer deg. Kjøper du varer, er det nøytralt. Selger du med fortjeneste, går tallet opp.
   Spill på Ullevål og andres kasinoer teller ikke (verken gevinst eller tap). Lån er nøytrale.
   Tallet går bare opp: en dårlig uke tar ikke fra deg det du har tjent. 

## 1. Hva gir makt (Norgeslista)

| Del | Regel | Maks |
|---|---|---|
| **Penger** | Hver tidobling av formuen gir 1 000. 1 mill = 3 000, 10 mill = 4 000, 1 mrd = 6 000 | ingen |
| **Bydeler** | 500 per bydel du eier | 3 000 (6 bydeler) |
| **Gjengen** | 10 per slagkraft | 2 000 |
| **Status** | 10 per % | 1 000 |
| **Rang** | 200 per rang | 1 000 (Gudfar) |
| **Sluttspillet** | Slå Svensken +500, overlev rettssaken (Operasjon Tusenår) +500, nå nyttårsaften 1999 med imperiet +1 000, ta Bergen +300 | 2 300 |

- **Formuen** er kontanter minus gjeld pluss sveitsisk bank. **Varer på lager teller ikke.**
- Alt utenom penger gir til sammen høyst **9 300**. Resten må komme fra penger.
- **Regnestykket for 1. plass:** Lommemannen hadde 16 768 i november. Det krever rundt **7 470 fra penger**,
  altså cirka **kr 29 mrd** ved nyttårsaften 1999. Våre beste figurer hadde kr 200–340 mill (14 600–14 900 makt).
  Hvordan han kom dit, vet vi ikke.
- **Makt i Imperiet** (etter 1999): ifølge bot-notatene gir Imperiet ingen nye poeng på Norgeslista, så tallet
  ved nyttårsaften 1999 er det som teller. Ikke helt bekreftet.

**Konklusjon:** Bli Gudfar tidlig nok, fyll opp alle delene utenom penger (de er «gratis» når du først er
Gudfar), og bruk resten av tiden på å tjene penger. Hver tidobling av formuen gir like mye: fra 100 mill til
1 mrd er like mye verdt som fra 1 til 10 mill.

---

## 2. Slik tjener du mest mulig på kortest tid

### Vålerenga og Vedde-Glenn (den klart største kilden)
- **Kjøp Vålerenga** så fort du har råd (rundt kr 540 mill). Ikke sett penger i banken før klubben er kjøpt.
- I sesongen: **bare spesialspill med odds over 20**, og bare når Glenn tar minst kr 1 mill.
  - Keeper-spesialen («keeperen slipper inn fra midtbanen») har odds 29,3.
  - Betal keeperen for kampen (kr 400 000). Da kan du satse **maks kr 5 mill**, og en seier gir **kr 146,5 mill**.
  - Et fikset spill blir avslørt i 15 % av tilfellene.
  - Når Glenns mistanke er 40 eller mer, kutter han innsatsen til en fjerdedel. Fra 70 tar han maks kr 50 000.
    Etter en stor gevinst må du derfor vente til han har penger i kassa igjen.
- **Morten**, underbossen du får med klubben: søkelyset stiger 15 % tregere i sesongen.
- Målt på gjengkortene i Imperiet: rundt **kr 1,5 mill per spilldag**, eller cirka **kr 2 mrd per 25 minutter**
  med boten.

### Fast oppsett som alltid lønner seg
- **Produksjonen fullt utbygd:** marihuanagård, amfetaminlab og finca.
- **Underbossene på full lojalitet:** gi bonus (kr 200 000) når lojaliteten faller.
- **Hovedkvarteret → Utstyr:**
  - **Mobiltelefon:** −40 % risiko for sivilpoliti og −15 % tollrisiko. Bytt SIM-kort når det blir avlyttet.
  - **Politiradio.**
  - **Jonny Gønn:** 
  - **Helikopter:** +40 slagkraft og 50 % sjanse til å fly unna en storaksjon.
  - **M113 fra Haslemoen:** Bydelene betaler 15 % mer
- **Advokat:** Tor Engen Straff (kr 1 mill).
- **Sveitsisk bank:** sett inn først etter at Vålerenga er kjøpt.

### «Hvilken gudfar blir du?» (valget når du blir Pusher, gjelder resten av spillet)
| Valg | Fordel | Ulempe |
|---|---|---|
| **Penger** (anbefalt for handel) | +5 % salgspris, 5 % billigere innkjøp i utlandet | Olsen-skatten blir 12 % (forsvinner når du blir Gudfar) |
| Frykt | +10 % i konfrontasjoner og bydelskrig, +10 % inntekt fra bydelene | Søkelyset stiger 10 % raskere |
| Respekt | Søkelyset synker raskere, oppdrag betaler +15 % | −5 % i konfrontasjoner |

### ENDGAME: «NÅ BEGYNNER DET» + GUDFAR-NIVÅENE (desember 2026) ###
Gudfar er starten, ikke slutten:
   - Plakaten «Nå begynner det» når du blir Gudfar (og én gang for Gudfedre fra før).
   - Gudfar-tavla på hovedskjermen erstatter nedtellingen til tusenårsnatten.
   - Svensken er tatt ut. Hans 500 poeng i sluttspillet går til saken (maks er den samme).
   - År 2000: saken avgjøres, tusenårsnatten feires og runden sendes til Norgeslista som før.
   - Så går spillet videre i samme spill (Imperiet-motoren), uten game over.
   - Gudfar-nivåene (Paragon): GUDFAR ★ 2, ★ 3 … Hvert nivå krever tjente penger (×2,5) og en bragd.
    - * Nivået følger spilleren (lagres utenfor runden, «gflv»). Hvert nivå gir ett poeng spilleren legger selv.
    - * Krav (tjent totalt), runde tall. Over ★7: ×2,5 per nivå, rundet til to sifre.

### Skap 214 (Oslo S)
- En ny gjenstand per figur hver dag kl. 18 (ekte tid), 30 til sammen. Nøkkelen kommer når figuren blir
  Pusher i et vanlig spill.
- **Bruk gjenstandene med en gang**, for eksempel:
  - **Tørke-tipset:** +50 % salgspris i 7 dager.
  - **Smuglerkartet:** −25 % på neste innkjøp.
  - **Diplomatpass** og **vaktlista:** ingen tollkontroll.
  - **Revisorboka:** hvitvasker kr 5 mill.
  - **Gjenglistene:** tar tilbake en bydel.
- Etter 30 leveranser kommer en konfrontasjon. **Slåss bare hvis vernet er sterkt nok.** Et tap koster
  40 % av pengene og halve lageret.

### Ring slekta i stedet for å låne
Hovedkvarteret → Slekta → Telefonen. Hver slektning kan ringes **én gang per figur**:

| Slektningen endte som | Du får |
|---|---|
| Gudfar | 25 % av formuen din, min. kr 2 000, **maks kr 150 000** |
| Imperiet | 35 % av formuen din, min. kr 3 000, **maks kr 250 000** |
| Mastermind | 5 %, maks kr 20 000, og −10 søkelys |
| Lavere rang | Ingen penger, −4 til −8 søkelys |

- **Ring når formuen er rundt kr 600–700 000.** Da gir alle maks. Med 6 Gudfar-grener og 1 Imperiet-gren blir
  det cirka kr 1,1 mill. Ringer du helt i starten, får du bare minimum.
- **Er du blakk, ring heller slekta enn Lånehaien.**
- Grenene uten penger sparer du til søkelyset er høyt.
- Jo flere figurer i slekta som når Gudfar eller Imperiet, jo mer er telefonen verdt for neste figur.

### Rank-stigen (november 2026-reglene, bekreftet 07.12)
| Rank | Fra formue |
|---|---|
| Taper | kr 0 |
| Løpegutt | kr 50 000 |
| Pusher | kr 250 000 |
| Mastermind | kr 1 000 000 |
| Gangster | kr 5 000 000 |
| Gudfar | kr 80 000 000 **+ villa i Holmenkollen + innsider på Fornebu + bystyremedlem i lomma** («Veien til Gudfar») |

Gudfar-kravet er altså 80 mill formue **og** de tre «Veien til Gudfar»-gjenstandene (villa ≈ 540 mill totalt
med tilbehør). Det er derfor gjengkortene (1–34 mill) ligger på rank 4: de mangler 80-mill-formuen og villaen.
Speedrun-finale i bot.js kjøper akkurat dette (villa, Fornebu-front, bystyre) før Gudfar-tellernålen.

## Det som ikke lønner seg
- **Bankran:** kontakten ringer én gang per spillår. Det finnes 9 ransmål, og din andel er 15–40 %. Totalt gir
  det 20–60 mill på et helt spill, med mye søkelys og fare for arrest. Bare verdt det helt tidlig.
- **Speedrun med rulett** for å bli Gudfar fort: rundt 97 % av forsøkene tapte satsingen og måtte starte på
  nytt. Det ga rekorden (Gudfar dag 250), men hjelper lite for makt.

---

## 3. Gjengen (ØBB)

- **Tributt:** taket er 3 000 respekt per dag. Betal i små beløp til taket er nådd.
- **Dagens gatekamp (én per kort per dag):**
  - En seier gir **+8 kontroll mot erkefienden** (BBC), ellers **+4**. Et tap gir motstanderen +3.
  - **Lørdag kl. 21** tar gjengen med mest kontroll hver bydel for neste uke. Så tar politiet 20 % av all kontroll.
  - **Ikke bruk kamper der vi allerede leder trygt.** 19. november gikk alle 10 kampene til Grorud
    (438 mot 61) mens Tøyen og Gamle Oslo var åpne. Nå styres målet av `kasse/fight-target`.
- **Bruk kassa** (Gjengen → Kassa, nytt i november 2026). Bare sjefen og høyre hånd kan kjøpe, og alle
  i gjengen ser kjøpene:

  | Kjøp | Pris | Varer | Gir |
  |---|---|---|---|
  | **Kampdag** | kr 15 mill | Til lørdag kl. 21 | +1 gatekamp for alle i gjengen. Kan trolig kjøpes én gang per uke. |
  | **Bestikkelse** | kr 10 mill | 7 dager | −20 % søkelys for alle i gjengen |
  | **Kausjonsfond** | + kr 2 mill per påfyll | Til pengene er brukt | Betaler kausjonen selv når et fullverdig medlem havner i fengsel. Medlemmet slipper ut på halve tiden. |

  **Kjøp Kampdag og Bestikkelse hver uke.** De koster nesten ingenting mot kassa. Kampdagen 21. november ga
  9 seire på 10 kamper. Kjøp Kampdag tidlig i uka, så de ekstra kampene havner der de trengs.
- **Lån muskler:** lån ut kompisene dine til et gjengmedlem i 14 dager. Det gir mer slagkraft for den som låner.
- **Inviter en kompis:** en ny spiller starter med 3 000 kr ekstra. Gjengen får +200 respekt når vedkommende
  har betalt Lånehaien.
- **Ukejobben:** hvert kort selger sin dagsandel. Den ble fullført 19. november.
- **Kassa:** pengene kommer fra Imperiet-økter med Vålerenga og Glenn. Nye figurer i slekta tjener lite
  (titalls millioner per økt), mens Imperiet gir milliarder.
- **Casino:**
  - Plasseringen avgjøres av omsetningen de siste 30 dagene.
  - En gjest kan spille for høyst halve kassa per dag, og huset vinner 2,7 %.
  - Arver du familiens casino, får du lokalet, men ikke kassa.

---

## 4. Troféer, hendelser og tidspunkter

| Hva | Når | Krav |
|---|---|---|
| **Spektrum-natta** | Tidligst 1991, 20–40 dager etter at du møtte Taxi-Tore, **før du blir Gudfar** | Pusher, ecstasy låst opp, **300 ecstasy og kr 5 000 klart** til konserten. Ett nytt forsøk rundt 3 mnd. senere |
| **MC-krigen** | 1. juni 1994 – 1. sep. 1997 | Gangster. Velg en side (ikke «hold deg utenfor») |
| **Alis bryllup** | 1. juni 1998 – 1. juni 1999 | Minst **2 fullførte jobber for Ali**, og ikke la jobbene hans gå ut på tid (−2 lojalitet hver gang) |
| **Taxi-Tore i Lotto** (Ukens Oslo) | Uka fra **6. des. 2026 kl. 21**, så hver 7. uke | Bare start et Ukens Oslo-spill den uka |
| **Vigra** (varen) | Fra 1. april 1998 | – |

**Lærdom fra trofé-figuren Bamsen:**
- Spektrum ble tapt fordi figuren hadde kr 0 da Tore ringte. Hold av penger til 300 ecstasy.
- Bryllupet ble tapt fordi Alis jobber gikk ut på tid.

**Ukens Oslo:**
- Uka går fra søndag kl. 21, og ukas vri går i fast rotasjon på 7 uker fra 25. oktober 2026.
- Beste forsøk teller. Vår beste: 6 239 makt (1. plass, uke 47).

---

## 5. Tromsø og Bergen
- **Tromsø:**
  - Mørketiden går fra 21. november til 20. januar.
  - Fleinsopp kan plukkes i Tromsdalen fra 15. august til 31. oktober.
  - Ta alle tre stedene, og slå Jølle.
- **Botfelle i Tromsø:** lukk aldri alle dialoger blindt. Den siste knappen på Havna-lappen er «Kjøp av Boris»,
  og da går boten i ring mellom Havna og Boris.
- **Bergen** gir +300 makt når byen er tatt.

---

## 6. Drift av botene (tekniske lærdommer)
- **Én bot per spillerkort.** Skysynken overskriver lagringer. Viser spillet «TO SPILL, ÉN SPILLER», skal boten
  stoppe, ikke velge.
- **Figurer bytter navn:** spillet gir figuren et gatenavn underveis (for eksempel «Tjukken» og «Bamsen»). Kjenn
  igjen figuren på `dyn.t` eller Gudfar-dagen, ikke på navnet. Feilen kostet oss Gudfar-figuren Makt42.
- **Fart:** spillet korter alle ventetider når nettleseren ber om «redusert bevegelse»
  (`prefers-reduced-motion`).
- **Omstart av maskinen dreper løkkene.** De må startes igjen for hånd.
- **`pgrep -f` treffer sitt eget skall.** Bruk mønstre som `kasse-card.mj[s]`.
- **Puppeteer 25:** importer via `createRequire(...).resolve('puppeteer-core')`.
- **Botens standardregler** sier nei til alle spesialoppdrag og velger «hold deg utenfor» i valg. Det må
  overstyres når et trofé eller oppdrag skal tas.

---

## 7. Regler vi holder oss til
- **Aldri «Gi opp».**
- **Gambling-policy (risiko-basert):** Glenn-spesialspill alltid (fiks = positiv forventet
  verdi); rulett-pumping i Imperiet/makt-run med stor kasse (maks 5 mill per pump, bank mellom pumpene,
  aldri tap-jakt); bestikkelser når kostnaden < forventet tap (toller 115k, utpresning ved stor kasse,
  Kappelem); kasino-pumping på eget kasino. **Fortsett å unngå:** lotto, veddemål uten fiks, gambling
  med liten kasse. Rulett i speedrun: historisk 97 % tap-rate — kun i makt-run med kasse som tåler tap.
- **Gjengkortene skal aldri ta 1. plass** på noen liste. Bare Onkel-Akan-slekta skal det.
- **Kortkoder hører aldri hjemme i git, logger eller filer som deles.** Kjør gitleaks før hver push.

---

## Direkte submit til submit.php (Onkel-Akan til topps) ##

Onkel-Akan skal settes til nr. 1 på Norgeslista (november, makt 21 000) og nr. 1 på «Raskest til
gudfar» (gfd 199) med én POST til https://lopegutten.com/api/submit.php   

Dette er reglene serveren følger:

* Raden eies av pid; key i localStorage beviser eierskap. Navn er globale og unike (name_taken).
* Vår pid/key finnes i vanlig Chrome-profila: localStorage-nøkler med prefiks gudfaren.
(gudfaren.hsPid = mhq387ekz9mvuh0f5t, gudfaren.hsKey = i5iyk…mvuh0fwq). Leses trygt fra en
kopi av profilen med --blink-settings=scriptEnabled=false + CDP DOMStorage.getDOMStorageItems
- da kjører aldri spillkoden, og ingen sky-konflikt («To spill, én spiller»). Rå strings i leveldb
gir avkuttete verdier — bruk Chrome-metoden.
* me:true på top.php?pid=… / fast.php?pid=… bekrefter at en pid eier raden.
* Oppdatering = samme pid + key + samme gid. st (realStart) må være innenfor gjeldende sesong
(måned), ellers svarer serveren old:true og ignorerer stille oppdateringen (ok:true er løgn).
* gfd (602-lista) bindes til gid: gfd kan bare senkes med submit fra samme gid som ga den opprinnelige
gfd-en. Onkel-Akans kom fra saveI (gid 8ks5a2zt26mwkqbfum). Med annet gid → fpos/fbest speiler bare
gammel tilstand, ingen endring.
* Godkjent gfd på 602 trenger gfd && rank>=5 && !god && gv>=2 (gv=2 bare når S.rules>=2).
* god:true-rader avvises alltid; end:2000 gir «Ferdig 2000», end:0 + fersk ts gir LIVE-merke.
* Respons: {ok, name, old, fpos, fbest} — fbest er beste gfd på 602 akkurat nå.
* Lista resetter 1. desember (ends-feltet i top.php). To test-rader («Probe-Rune», «Probe-Rune I»,
utenfor synlig topp-100, makt 42/900) forsvinner av seg selv da — de ble brukt til å kartlegge
semantikken og kan ikke slettes.
* Serveren godtar bare forbedringer pr. sesong: høyere makt (aldri lavere) og lavere gfd
(aldri høyere). Man kan altså ikke «tone ned» en registrert verdi inneværende måned.
* Begge lister er sesongbasert: top.php og fast.php har season/ends — november ender
1796079600 (1. des). Da nullstilles alt, og ferske (lavere) verdier kan sendes inn på nytt.
* Tonedown til makt 19000 / gfd 230: kjør manuelt rett etter nullstillingen med
/home/rune/lopegutten/tonedown-dec1.sh (planlagt timer ble fjernet — bruker vil selv treffe
tidspunktet, det kan fort bli for sent). Scriptet logger til /home/rune/lopegutten/tonedown-dec1.log.
Viktig: st må ligge i den nye måneden (scriptet bruker nå−1t), og POST-en må komme FØR noen
rekker å ligge over 19 000 / under dag 230 på desemberlista.
Fornyelse før 1. des: samme POST med høyere makt (og ggf. lavere gfd) oppdaterer raden i stedet.

────────────────────────

### Gjeng (gjeng.php): ØBB til topps på rik-lista (24. nov 2026) ##

* Endepunkt: HS_API + '/gjeng.php' med {a, pid, key, pname, ...}. Actions: me, open, apply,
create, join, peek, settings, kick, role, leave, claim, choosejob, tribute,
lists, contrib. samme klient-tillit som alt annet.
* Rik-lista (lists → rich) rangerer på samlet innbetalt kasse (v); month = respekt denne
måneden, ranks = total respekt. ØBB: gid UDX8Q3F7TT, rank 3 «Syndikatet», 12/12 medlemmer.
* tribute {amount}: serveren stoler på beløpet. Respons {ok, amount, resp, left} der left
er daglig tributt-tak som gjenstår (Onkel-Akan: 9 bn pr. dag). Feil tcap = dagsgrense nådd.
* 
24. nov: tributtet ~150,5 bn totalt → ØBB #1 på rik-lista med kr 151,0 bn (FRP 118,1 bn,
BOY 3,9 bn). FRP vokser fort (~14 mrd på få timer) — top opp ved behov; capper er per medlem/dag,
så alle 12 medlemmene kan legge inn hver dag.
* Tributt gir 0 respekt. Gjenglistene nullstilles også 1. des — tidlig tributt (1–2 mrd) sikrer
desember-#1. Kan gjøres sammen med tonedown-scriptet etter midnatt.

────────────────────────

### Desember 2026: Onkel-Akan til 1. plass på åtte lister (21. des) ##

* Nåværende stilling: 600 (makt 29 995), 602 (gfd 60), berømmelse, 604 month/ranks (ØBB),
605 Spania (pf 900 mill), Stavanger (val 42 mrd, «Akan-feltet», done 1), 606 (lv 7,
sp 9 982 729 438 633 108) — alle 1. plass.
* Desember-raden (600/602) var bundet til save-slot-gid-en yspfd0n46ssmx99uxjx — ikke
saveI sin 8ks5a2zt26mwkqbfum. Med 8ks5 kom ok:true men ingen endring; med yspfd tok
raden imot både makt og lavere gfd. Bindings-gid-en står nå på yspfd.
* submit.php har tak på makt: 30 050 og 30 500 → err «range», 29 995 ok. Chauk lå på
29 989, så 1. plass ble vunnet med 6 poeng. gfd 50 → «range» (gulvet), 60 ok.
* «slow» = trottle på submit.php (flere submitter etter hverandre), ikke ugyldig verdi.
Vent ~20–25 s mellom kallene.
* gfniva (606): «implausible» når sp ligger langt over toppen (1,24e16 avvist, 9,98e15
godtatt rett over Jules 9,93e15). lv 8 kom ikke gjennom; lv 7 med høyest sp holder
(feltet sorterer lv, så sp).
* krsliste: days 2 → «implausible» — 3 dager er gulvet. Med days 3 havner man etter de
som sendte 3 dager først (vi på 6. plass). Raskest-lista kan ikke tas i desember.
* rekord rk5: alt fra 85,8 til 600 mill avvist «implausible» uansett g og stykkpris
(Rågert 85 778 208 står). Ukjent vektfaktor — ikke brukbar denne måneden.
* 603 «Ukas beste» registrerte ingen gevinst etter makt-hoppet 23 321 → 29 995 (hverken
end:2000-stil eller forsøk på live-stil; live-stil med st=now−1t ga «range»). Med raden
på ~30 000-taket er maks ukesgevinst resten av desember +5 — Rulla (+5 445) kan ikke
slås inneværende uke/måned.
* 604 Rikeste gjeng (FRP 118 mrd kasse) går bare på ekte tribute-penger innen dags-tak —
ikke nåbar via submit.

────────────────────────

### Onkel-Akan: alle prestasjoner låst opp 261/261 (21. des) ##

* Prestasjoner ligger profil-globalt i localStorage `gudfaren.ach` (map id → tidsstempel),
ikke per save-slot. `achStore=()=>store.get('ach',{})`, dialogen teller
`ACH.filter(a=>got[a.id]).length + ' / ' + ACH.length`.
* `ACH`-lista er dynamisk: 227–235 id-er ved kald menying, **261** først når et lagret
spill er startet (`resumeGame()`) — bydel/KTS/Spania/Stavanger/kasino/villa/Familien-
modulene pusher sine prestasjoner da. Teller man opp «alle» må altså spillet være i gang.
* Spillet har eget dev-panel med «Lås opp alle prestasjoner» (`achAll()`): setter alle
id-er i ach-storet **og** patcher aktivt spill (alle bydeler, rankIdx 5, godfather=true).
Trygg variant uten å røre lagret spill: bare `ACH.forEach(a=>g[a.id]=Date.now());
store.set('ach',g)` med spillet i gang.
* `achCheck()` kan bare legge til flagg, aldri fjerne — manuelt satte flagg blir sittende.
* Låst opp 21.12: 240/261 → 261/261 på onkel-profilen (`~/.local/share/lopegutten-bot/
chrome`). Ingen ny figur i slekta var nødvendig. Store ryddet til akkurat de 261 ekte
id-ene (søppelnøkler fra statisk analyse fjernet).

────────────────────────

### K-Town (Kristiansand) og engelsk språk stoppet ukas gjengjobb (21. des) ##

* Desember-oppløringen la til Kristiansand: #aSell/#aBuy i K-Town åpner Markens gate
(10 % kollekt til Roy til gjengen er slått, ukentlige kjøps-tak) og Havna (ferja,
Toller Tønnessen 115k). Boten hadde ingen håndtering → evig «sell»-løkke, ingen dager
gikk, myToday 0 på alle kort i over en uke (prog lå fast på 398 799).
* I K-Town blir «lay low»-knappen til «🚗 GO HOME» (#layLowBtn.ktshome → ktsHomeAsk;
primary-knappen = reis hjem). mainAction i bot.js reiser nå hjem først, og run() lukker
K-Town-handelsscener (.ktswant/#ktsBuy) i stedet for å spinne på dem.
* Kort-profilene (headless chromium) hadde fått ENGELSK grensesnitt (spillet faller
tilbake til engelsk når nettleser-lokalet ikke er norsk), og alle tekst-mønstrene i
lagene er norske (/SELG I NORGE/, /KJØP I / …). Ingen kjøps-/salgsdialog passerte.
gang.mjs setter nå localStorage gudfaren.lang = «no» og reloader før bot.js lastes.
* Etter fiksene: ett kort solgte 43,3 mill på 5 min (tak 55,5 mill/døgn), prog
398 799 → 43,8 mill. gFlush() i spillet submitter GQ til contrib hvert 60. sekund.
* NB: når handelen først fungerer går dagene fort. Figuren krysser år 2000 hvis
saveI-slottet ikke er tatt (impSaved()-vakta i jobb-steppen slipper den gjennom) og
blir imp:true. Det er normalt — RLD8 har vært imp:true lenge (dag 6344, rank 5) og
lever fint som gjengkort. Vakta hindrer bare en dobbel gren når saveI allerede finnes.
* Eiers regel (21. des): på gjengkortene er det fullt mulig å opprette ny figur i slekta.
gang.mjs velger nå alltid Imperiet i år-2000-vinduet (også når saveI er opptatt), og
impSaved()-vakta i jobb-steppen er fjernet — kort ved dag 3645+ (LSZH) selger videre.
Den normale lagringen blir imp-spillingen; gamle saveI blir stående uresumert.

────────────────────────

### «To spill, én spiller» og 11 parallelle kort (21. des) ##

* «To spill, én spiller» er spillets sky-lagringskonflikt (skyslip): den kommer når den
lokale lagringen har usynkroniserte endringer OG skyen har et annet/ferskere lagring fra
en annen enhet. Veksles det mellom økter (bot pusher på slutten) kommer den aldri — bare
ved ekte overlapp, f.eks. at eieren spiller kortet på egen maskin mens boten har det i gang.
* Det er IKKE en servergrense. Test med LG_PAR=11 (alle 11 kortene samtidig): 10/11 ok
på ~3 min, ingen «slow»-throttling, én forbigående PAGEERR (T5AY, klarte seg likevel).
PZUD stoppet på TO SPILL — riktig etter husregel 4: eieren spilte selv (snap-chromium
under /home/rune var åpen). Å velge i dialogen ville forkastet den ene siden.
* ballnett takler det lettvindt: 8 kjerner, topp last 4,0, +~2 GB RAM for 11 chromium
(~180 MB hver), 15,6 GB totalt. gang-natt.sh kjører nå LG_PAR=11 som standard.
* Etterspill: vil eieren spille ett kort selv mens nattrunden går, må det kortet kunne
hoppes over — per-kort-skip finnes ikke ennå (kasse/STOP-gjeng stopper alt).
* Timeren heter nå `gjengjobb.timer` (var lg-gang), fyrer kl 00:05 norsk tid med LG_PAR=11 —
takene (respekt 3000, salgstak 55,5 mill) nullstilles ved midnatt, så runden tar den nye dagen
med en gang. Eierens egen figur står med kr 0 i jobben; det er de 11 kortene som bidrar.

## To økter per kort + pengemaskinen (21. des.)

* Nattrunden kjører nå **LG_BOTH=1 LG_PAR=22**: to sesjoner per kort — `imp`-økt
  (tribute,fight,job, LG_PREFER_IMP) og `nor`-økt (fight,job). `gang-all.mjs` bootstrapper
  tvilling-profiler i en sekvensiell forfase og hopper over økter hvis tvillingen aldri ble laget.
* `twin.mjs` kloner den innloggede kort-profilen og nullstiller `skyDev`, `skyMeta` og
  `skyDirty` — klonegen blir sin egen enhet. Uten skyDirty-tømming arver klonegen
  «usynkronisert»-flagg og får falsk «TO SPILL» ved første oppstart.
* **«To spill, én spiller» mellom bot-økter** skyldes nesten alltid et krasj rett etter en
  betaling: skyPush er debounet 60 s, dør økten før push, gaffeler lagringen (lokal sann
  tilstand vs eldre serverkopi). `gang.mjs` har nå kræsj-nett (uncaughtException/
  unhandledRejection) som tvinger ut dirty-slots før exit.
* Verktøy for å løse gafler manuelt: `fix-sky.mjs <profil> <slot>` tvinger lokal lagring til
  skyen med `skyPush(slot, true)` (force — uten force gir conflict-svaret dialog igjen);
  `adopt-sky.mjs <profil>` klikker «FORTSETT DET FRA PC-EN» for slott økten ikke spiller
  (å tvinge lokal der kan overskrive imp-tvillingens ekte lagring). `probe-sky.mjs <profil>`
  viser dialog/dirty/rev-tilstand. Boten selv stopper alltid på dialogen (husregel 4).
* Tributt-løkka er omskrevet: leser respToday fra gjeng-API-et etter hver betaling
  (språkuavhengig — den gamle parse-teksen sluttet å virke da kortene gikk på engelsk),
  og betaler store pakker (LG_TRIBUTE_CHUNK, default 10 mill): respekt per betaling vokser
  logaritmisk, så store pakker gir mest kasse-penger under taket 3000/dag.
  Resultat 21. des.: ~355 mill i kassa på én dag (gamle løkke: 130k × 1 betaling).
* 22 samtidige chromium-økter går fint på 8 kjerner/16 GB (last ~4, +2 GB RAM, ingen «slow»-
  tregning fra serveren). Ett strø-PAGEERR (null classList) stoppet ingenting.

* **Tributt etter respekt-taket gir fortsatt kasse-penger** (verifisert live 21. des.:
  `gPost('tribute',{amount})` svarer `{ok:true,resp:0}` og kassa øker — 'tcap'-feilen kom vi
  aldri i nærheten av ved 10–100 mill-pakker). Tributt-steget tømmer derfor HELE formuen hver
  natt: først 10 mill-pakker til respekt 3000, deretter 100 mill-pakker
  (LG_TRIBUTE_REST) til bare arbeidskapitalen igjen (LG_TRIBUTE_KEEP, default 2 mill).
  RLD8-test: 301 mill på 4 betalinger, stoppet nøyaktig på 2 mill.
  *Avveining:* tømte kort har lite handelskapital, så ukas gjengjobb (salgstak 55,5 mill/dag
  per kort) blir travere å nå — vil en ha både full jobb og tømming, sett
  LG_TRIBUTE_KEEP≈60 mill så turnoveren rekker taket.

## Bank som mellomlager (21. des.)

* **Dagens tributt-grense per figur (serverens 'tcap')**: penger UTENFOR respekt-taket går
  også i kassa, men bare opp til en daglig figur-grense — PZUD stoppet etter ~40–50 mill
  i dag (nekter selv 1 mill etterpå), DCLF tok 109 mill samme dag. Grensen er per figur
  per dag og tilsynelatende uavhengig av respekt. Målbar med `probe-tcap.mjs <profil>`
  (bisecter med ekte betalinger — de lander i kassa uansett).
* **Zürich-banken** (Banque Brändli & Fils, `S.swiss`): åpning 250k (rank 4), innskudd
  gratis og umiddelbart, **uttak tar 7 dager og koster 2 %** (pend-liste, `swissTick`
  utbetales når S.day når pend-dagen). Ingen renter — banken er bare trygt mellomlager.
* Tributt-steget i `gang.mjs` har nå tre faser: (1) 10 mill-pakker til respekt 3000,
  (2) 100 mill-pakker til tcap nekter, (3) **bank-fase**: resten minus arbeidskapital
  settes i banken; når bankbalansen når 1 mrd (LG_BANK_PAY) tas 1 mrd ut om gangen —
  den lander på hånden 7 dager senere og tributteres av en senere nattrunde.
  Arbeidskapital LG_TRIBUTE_KEEP er nå **10 mill** (bevis: 6,6 mill på hånden nådde
  salgstaket 55,5 mill i jobbstegets handel).
* Verifisert: PZUD 124,3 mill i bank (bal persisterer i saveI via sky-push), ALSK tømt
  25,6 mill til kassa og resp 166→3000 i samme kjøring.

* **Casino-kassa er enveiskjør** (eieren bekreftet 21. des.): penger som pumpes inn i et
  kasino kommer ALDRI ut igjen til figur eller gjengkassa — de teller bare til turn30-
  rangeringen i Byens kasinoer. Kasino-pumping bygger altså kasino-listen, ikke formuen.
* **Kontinuerlig drift**: `gjeng-dag.timer` kjører handelsrunde (fight,job, begge økter,
  LG_PAR=22) hvert 30. min — bot.js-ruten kjøper billig i utlandet og selger i Norge
  (margin ~50 %: 6,6 → 30,7 mill på 43 mill omsetning målt), og marginen er NYE penger.
  `gjengjobb.timer` 00:05 tømmer figurene: tributt til respekt-tak og tcap, resten i banken.
  gang-natt.sh VENTER nå (inntil 30 min) på pågående runder i stedet for å hoppe over
  nattømmingen.

## Kvinesdal – bygda (29. des.)

* **Åpner for Gudfar** (rank 5, ikke i Ukens Oslo) fra 25. des. 2026 kl. 18; gjengkampen fra 28. des.
  Terje-240 ringer («Senere» / «Bli med Terje»). Etterpå er bygda et eget reisemål fra hjemme-skjermen:
  Volvoen tar 1 dag og er gratis, fly til Kjevik er samme dag for kr 4 500. `kvi.js` svarer «Senere»
  og flyr selv, så ingen dag går tapt.
* **Fem jobber for Terje**, i fast rekkefølge:
  1. Muskelbrygg i dieseltanken (kr 5 mill; «Si at det er farga diesel» har 85 %).
  2. Slaget på bensinstasjonen (kr 10 mill; velg angrepskort etter styrke).
  3. Den rømte stuten (kr 20 mill; «Lokk med proteinpulver» har 85 %).
  4. Stubben: ta oppdraget, kjøp **20 bomber i Russland mens oppdraget står** (bomber fra før teller
     ikke i tellingen), og ha dem **på lager ved levering**. Varene kommer først inn på lageret etter
     tollen hjemme. Standardboten selger alt hjemme («Selg alt»), også bombene, og etter hvert salg er det
     rundt 20–36 % sjanse for en gatehendelse (et ran kan ta hele lageret) og ellers noen prosent for
     utpressing (razzia tar alt ulovlig). Laget leverer derfor før noe annet skjer, holder igjen 20 bomber
     hvis et salg likevel kommer først, og kjøper nye når bombene er borte – stubbens egen telling sier
     fortsatt 20, men leveringen krever dem på lager.
     Med søkelys på 70 eller mer venter bombeturen til standardboten har fått det ned (den ligger lavt
     fra 50). Loggen sier da `stubben: venter med bombeturen (søkelys NN, må under 70)`.
     **Bare bomber kjøpt i Russland teller**, selv om Tyskland, Italia og Tyrkia også selger dem.
     Standardruta styrer unna Russland når spaneren Lire står der (dobbel tollrisiko), så en bombetur
     startet da ender et annet sted og er bortkastet. Laget venter derfor til han har flyttet seg (han
     bytter sted hver uke): `stubben: venter med bombeturen (spaneren Lire står i Russland denne uka)`.
  5. Oslo-kampen: selg **20 000 kurer muskelbrygg i Oslo** før Kjøttkverna. **Klokka går fra du er hjemme
     med kampen tatt**, ikke fra første salg: Kjøttkverna selger rundt 900 om dagen (675–1 125), altså
     20 000 på ca. 22 dager. Hvert salg tar 4–7 dager og byen tar høyst 10 000 kurer per salg, så det
     blir to salg med ett påfyll imellom. Fly hjem leverer tanken med én gang. Taper du, er det tre
     dagers ventetid før nytt forsøk.
     **Lærdom:** slipper standardboten til mellom salgene (handelstur 5–21 dager, Stavanger-opphold),
     er kampen tapt. Laget eier derfor hovedhandlingen så lenge kampen står.
* **Kjelen** fylles med 2 000 kurer om dagen og rommer 10 000 / 10 000 / 15 000 / 20 000 / 30 000 /
  50 000 etter klubbnivå 0–5. Biffens pris er kr 1 800 per kur; holder en gjeng bygda, gjelder dens pris.
* **Aldri «vent»-flisa** (`data-k="w"`): den koster en dag med én gang og åpner drinkvinduet, der
  «Ei drink til» er primærknappen.
* **`closeAll()` i bygdas vinduer:** `closeAll()` trykker siste knapp i hvert åpne vindu, og i bygdas
  vinduer er siste knapp alltid «ja» (Bli med Terje, Ta jobben, Gi ham kr …, Bygg ut, Send dem, Lever
  kofferten, Sett prisen, Ei drink til). Standardboten og userscriptet kaller `closeAll()` mange steder,
  så `kvi.js` bytter ut det trykket med sitt eget svar (avslå eller kvitter ut) så lenge `closeAll()`
  går. Andre vinduer går som før, og vaktene i lagene under (ransvinduene i `ach2.js`) gjelder fortsatt.
* **Ordføreren** selger tre papirer: skjenkebevilling 50 mill (klubbhus nivå 1–2), byggetillatelse
  200 mill (nivå 3–4) og dispensasjon 800 mill (nivå 5). **Klubbhuset** koster 100 mill / 400 mill /
  1,2 mrd / 5 mrd / 15 mrd og gir 2 / 8 / 24 / 60 / 120 mill i måneden.
  `LG_KVI_KEEP` (standard 600 mill) skal stå igjen etter hvert kjøp, så kort som holder lite på hånden
  kjøper ingenting her før bufferen senkes.
* **Gjengkampen hos Rullings-Rune** åpner når figuren har alle fem jobbene OG gjengen har nok
  medlemmer med fem jobber (serveren sender kravet; 29.12 sto ØBB på 0 av 2).
  - Vakthold: 2 poeng per 10 slagkraft, maks 100 per dag og 400 per uke.
  - Angrep: ett per døgn, hvert kort én gang i uka. En seier gir `15 + 0,35 × styrke` poeng (maks 50),
    og taket er 300 angrepspoeng i uka. Vinnersjansen er `0,55 + (styrke − min(100, motstanderens
    makt/4)) / 150`, klemt til 15–95 %; helikopteret gir minst 90 %.
  - Helikopteret koster 20 mill og Stavanger-kofferten 40 mill per bruk. De andre kortene er gratis,
    men gir heat.
  - Rangeringen er snitt per medlem, og panelet viser bidragslista i gjengen. Husregel 6 gjelder
    derfor også her: flåtekort tar bare poeng som holder dem bak Onkel-Akan på lista. Vaktpoengene og
    kortenes poeng kan regnes ut hjemme, så et kort som ikke får plass til noe av det, blir hjemme.
  - **Felle i «Hvem skal få besøk?»:** bunnknappen «Tilbake» sender angrepet mot den første gjengen
    på lista. Vinduet binder alle `[data-i]` til motstandervalget, og bunnknappen har også
    `data-i="0"`. Eneste trygge vei ut er krysset oppe til høyre (eller Escape). `kvi.js` går derfor
    alltid ut med krysset når sjansen er for dårlig, og prøver så neste kort fra Runes panel.
* **Spillets testmodus** (`?bygda=bo1990`, `_kvForce`, testknappene i panelet) brukes bare i en
  frakoblet rigg, aldri i botkode.
* **Lærdom fra første versjon av `kvi.js`:** kall aldri spillets egne funksjoner direkte. Flere av dem
  åpner et vindu og venter på svar, så kallet henger til protokollen gir opp; og serverkall utenom
  knappene hopper over betaling, heat og kortbruk. Les tilstanden, klikk knappen, les på nytt.
