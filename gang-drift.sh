#!/usr/bin/env bash
# Kontinuerlig drift — HALVERT flåte via WARP-proxy (IP-svarteliste 21.12):
#   IMP (pengemaskinen): maks 6 samtidige Imperiet-grindere (roterer — hver kjører 6 t)
#   NOR (hurtighøsting): fight,job+tributt-sykluser med 4 min pause mellom
# Vakt: aldri start mot utilgjengelig server; helsesjekk går via proxyen.
# Stopper når gjengjobb kjører (én bot per spillerkort), vekkes av gjeng-drift-vekk.timer.
K=/home/ai/src/lopegutten-bot
L=~/.local/share/lopegutten-bot
mkdir -p "$L"
IMPLOG="$L/drift-imp-$(date +%F).log"
PROXY="${LG_PROXY:-socks5://127.0.0.1:40000}"   # WARP proxy-modus = ny utgående IP
IMPMAKS="${LG_IMPMAKS:-11}"                      # alle 11 kort skal være med i Kvinesdal-grinden
export LG_PROXY="$PROXY"
ROT_N=0  # teller sammenhengende blokkeringer — roterer WARP-IP selv
NETTOPPE() { curl -s -m 10 -o /dev/null --socks5-hostname 127.0.0.1:40000 https://lopegutten.com/; return $?; }
warp-cli --accept-tos connect >/dev/null 2>&1     # idempotent — holder WARP oppe
while true; do
  if ! NETTOPPE; then
    ROT_N=$((ROT_N+1))
    echo "$(date '+%F %T') VENT server utilgjengelig (også via proxy) — sover 120 s"
    if [ "$ROT_N" -ge 3 ]; then
      echo "$(date '+%F %T') ROTERER WARP-IP (etter $ROT_N blokkeringer i rad)"
      warp-cli --accept-tos disconnect >/dev/null 2>&1; sleep 5
      warp-cli --accept-tos connect >/dev/null 2>&1; sleep 12
      ROT_N=0
    fi
    sleep 120
    continue
  fi
  ROT_N=0
  if systemctl --user is-active --quiet gjengjobb.service; then
    echo "$(date '+%F %T') VENT gjengjobb kjører — sover 60 s"
    sleep 60
    continue
  fi
  # 1) IMP-grindere: fyll opp til IMPMAKS samtidige — prioriter kort UTEN Vålerenga først!
  SKIP="$L/imp-dode-$(date +%F).list"
  VIFFIL="$L/vif-status.json"
  NAA=$(pgrep -cf "drift-imp.m[j]s")
  KORT_SORTERT=$(node -e '
    const fs = require("fs");
    const cards = fs.readFileSync(process.argv[1], "utf8").split("\n").map(l => l.trim().split(/\s+/)[0]).filter(k => /^[A-Z0-9]{12}$/.test(k));
    let m = {}; try { m = JSON.parse(fs.readFileSync(process.argv[2], "utf8")) || {} } catch (_) {}
    const uten = cards.filter(k => !(m[k.slice(0, 4)] && m[k.slice(0, 4)].vif));
    const med = cards.filter(k => !!(m[k.slice(0, 4)] && m[k.slice(0, 4)].vif));
    process.stdout.write([...uten, ...med].join("\n") + "\n");
  ' ~/.config/lopegutten-bot/cards.txt "$VIFFIL")
  for kode in $KORT_SORTERT; do
    [ "$NAA" -ge "$IMPMAKS" ] && break
    [ -f "$L/pause-${kode:0:4}" ] && continue # kortet er pauset fra panelet
    grep -qx "$kode" "$SKIP" 2>/dev/null && continue # figur død i dag — ikke churn
    if ! pgrep -f "drift-imp.mjs .* $kode" >/dev/null 2>&1; then
      echo "$(date '+%F %T') IMP start ${kode:0:4} ($((NAA+1))/$IMPMAKS)"
      env LG_CARD="$kode" LG_PROFILE="$L/card-$kode-imp" LG_TRIBUTE_KEEP=600000000 LG_PROXY="$PROXY" LG_VIF_FIRST="${LG_VIF_FIRST:-1}" \
        node "$K/drift-imp.mjs" 360 "$kode" >> "$IMPLOG" 2>&1 &
      NY_PID=$!
      NAA=$((NAA+1))
      sleep 50 # spred oppstartene — ekstra rolig ved respawn
      if ! kill -0 "$NY_PID" 2>/dev/null; then
        wait "$NY_PID"; EC=$?
        if [ "$EC" -eq 4 ]; then
          echo "${kode}" >> "$SKIP"
          echo "$(date '+%F %T') IMP ${kode:0:4} ingen levende saveI (exit 4) — skriver til skip-liste i dag"
        else
          echo "$(date '+%F %T') IMP ${kode:0:4} avsluttet tidlig (exit $EC) — legges IKKE i skip-liste"
        fi
        NAA=$((NAA-1))
      fi
    fi
  done
  # 2) NOR-hurtighøsting: rydd stray nor-økter (imp-grinderne røres IKKE), kjør en syklus
  pkill -f "lopegutten-bot/card-.*-nor" 2>/dev/null
  echo "$(date '+%F %T') CYKLE start (11 nor)"
  env LG_BOTH=1 LG_SLOTS=nor LG_PAR=11 LG_ACH_UNLOCK=1 LG_SESJON_TID=600000 LG_PROXY="$PROXY" \
      LG_START_SPREAD=10000 LG_FIGHT="${LG_FIGHT:-tveita,stha,toyen,grorud,lokka,frogner:60}" LG_NODUEL=1 LG_GLOVE=0 \
      node "$K/gang-all.mjs" tribute,fight,job >> "$L/drift-$(date +%F).log" 2>&1 \
    || echo "$(date '+%F %T') CYKLE feil"
  echo "$(date '+%F %T') CYKLE ferdig — 240 s pause (halvert tempo)"
  sleep 240
done
