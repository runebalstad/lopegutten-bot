#!/usr/bin/env bash
# Nattlig gjengjobb kl 00:03 — startes av lg-gang.timer (systemd --user)
# Regler: STOP-fil sjekkes, ingen overlapping, syntakssjekk, privat logg (kortkoder!)
# LG_FIGHT: beskytt egne bydeler (tveita,stha,toyen,grorud) hvis margin < 60, ellers fullt fokus på Grünerløkka (lokka) -> Frogner. LG_NODUEL=1 · LG_GLOVE=0.
# (overstyr med LG_FIGHT-miljøvariabel)
set -u
K=/home/ai/src/lopegutten-bot
L=/home/ai/.local/share/lopegutten-bot/gang-natt
mkdir -p "$L"; chmod 700 "$L"

# rydd: 14 dagers logg-retention
find "$L" -name 'gang-*.log' -mtime +14 -delete 2>/dev/null

if [ -e "$K/kasse/STOP-gjeng" ]; then echo "$(date -Is) STOP-gjeng finnes — avslutter"; exit 0; fi
# vent på en ev. dagsrunde (inntil 30 min) — nattrunden (tributt-tømming) må aldri hoppes over
for i in $(seq 1 60); do
  pgrep -f 'gang[-]all.mjs' >/dev/null 2>&1 || break
  [ "$i" = 1 ] && echo "$(date -Is) venter på pågående runde …"
  sleep 30
done
if pgrep -f 'gang[-]all.mjs' >/dev/null 2>&1; then echo "$(date -Is) rundene legger aldri av — avslutter"; exit 1; fi
if ! node --check "$K/gang.mjs" 2>/tmp/gn-chk || ! node --check "$K/gang-all.mjs" 2>>/tmp/gn-chk; then
  echo "$(date -Is) node --check feilet:"; cat /tmp/gn-chk; exit 1
fi

LOG="$L/gang-$(date +%Y%m%d-%H%M%S).log"
touch "$LOG"; chmod 600 "$LOG"
cd "$K" || exit 1
echo "$(date -Is) starter gjengjobb (LG_BOTH=1, LG_PAR=22, 2 økter per kort) — logg $LOG"
exec env LG_BOTH=1 LG_PAR=22 LG_START_SPREAD=15000 LG_PROXY="${LG_PROXY:-socks5://127.0.0.1:40000}" LG_FIGHT="${LG_FIGHT:-tveita,stha,toyen,grorud,lokka,frogner:60}" LG_NODUEL=1 LG_GLOVE=0 node "$K/gang-all.mjs" >> "$LOG" 2>&1
