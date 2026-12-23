#!/bin/bash
# Spill-risiko-policy: oppdaterer AGENTS.md/CLAUDE.md/ERFARINGER.md med den nye regelen
# (risiko-basert i stedet for blanket-forbud).
D=/home/ai/src/lopegutten-bot
python3 - <<'PY'
for f in ['AGENTS.md','CLAUDE.md']:
    src=open(f).read()
    old="3. **Kasino, rulett, lotto og veddemål** bare der kortets eier uttrykkelig har sagt ja for akkurat den\n   kjøringen (i dag: Glenn-spesialspill, og rulett i speedrun og makt-forsøk)."
    new="""3. **Gambling/bestikkelser — risiko-basert regel (eieren godkjent 07.12.2026):**
   - **Tillatt:** Vålerenga/Glenn spesialspill (fiks = positiv forventet verdi) · rulett-pumping i
     Imperiet/makt-run med stor kasse (maks 5 mill per pump, bank mellom pumpene, aldri tap-jakt) ·
     bestikkelser når kostnaden er mindre enn forventet tap (toller 115k, utpresning ved stor kasse,
     Kappelem) · kasino-pumping på eget kasino (inntekt).
   - **Fortsatt forbudt:** lotto (ren negativ forventet verdi), veddemål uten fiks (Ullevål tilfeldig),
     gambling med liten kasse eller når tap kan ødelegge løpet, og aldri tyst (egen husregel)."""
    assert old in src, f
    src=src.replace(old,new,1)
    open(f,'w').write(src)
    print(f+' oppdatert')
src=open('/home/ai/src/lopegutten-bot/ERFARINGER.md').read()
old="- Kasino, rulett og veddemål brukes **bare** der eieren har sagt ja: Glenn-spesialspill, og rulett i\n  speedrun- og makt-forsøk."
new="""- **Gambling-policy (07.12.2026, risiko-basert):** Glenn-spesialspill alltid (fiks = positiv EV);
  rulett-pumping i Imperiet/makt-run med stor kasse (maks 5 mill per pump, bank mellom pumpene,
  aldri tap-jakt); bestikkelser når kostnaden < forventet tap (toller, utpresning, Kappelem);
  kasino-pumping på eget kasino. **Fortsette å unngå:** lotto, veddemål uten fiks, gambling med
  liten kasse. Rulett i speedrun: historisk 97 % tap-rate — bruk kun i makt-run med kasse som tåler tap."""
if old in src:
    src=src.replace(old,new,1); open('/home/ai/src/lopegutten-bot/ERFARINGER.md','w').write(src); print('ERFARINGER oppdatert')
else: print('ERFARINGER: fant ikke linjen — sjekk manuelt')
PY
