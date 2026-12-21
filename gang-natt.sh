#!/usr/bin/env bash
# Nattlig gjengjobb kl 00:03 — startes av lg-gang.timer (systemd --user)
# Regler: STOP-fil sjekkes, ingen overlapping, syntakssjekk, privat logg (kortkoder!)
# LG_FIGHT=tveita:9999: gatekamp ALLTID i Tveita (ingen sparing når vi leder). LG_NODUEL=1: duell overstyrer ikke. LG_GLOVE=0: vi kaster ikke hansker.
# (overstyr med LG_FIGHT-miljøvariabel)
set -u
K=/home/ai/lopegutten-bot
L=/home/ai/.local/share/lopegutten-bot/gang-natt
mkdir -p "$L"; chmod 700 "$L"

# rydd: 14 dagers logg-retention
find "$L" -name 'gang-*.log' -mtime +14 -delete 2>/dev/null

if [ -e "$K/kasse/STOP-gjeng" ]; then echo "$(date -Is) STOP-gjeng finnes — avslutter"; exit 0; fi
if pgrep -f 'gang[-]all.mjs' >/dev/null 2>&1; then echo "$(date -Is) gjengjobb kjører allerede — avslutter"; exit 0; fi
if ! node --check "$K/gang.mjs" 2>/tmp/gn-chk || ! node --check "$K/gang-all.mjs" 2>>/tmp/gn-chk; then
  echo "$(date -Is) node --check feilet:"; cat /tmp/gn-chk; exit 1
fi

LOG="$L/gang-$(date +%Y%m%d-%H%M%S).log"
touch "$LOG"; chmod 600 "$LOG"
cd "$K" || exit 1
echo "$(date -Is) starter gjengjobb (LG_BOTH=1, LG_PAR=22, 2 økter per kort) — logg $LOG"
exec env LG_BOTH=1 LG_PAR=22 LG_FIGHT="${LG_FIGHT:-tveita:9999}" LG_NODUEL=1 LG_GLOVE=0 node "$K/gang-all.mjs" >> "$LOG" 2>&1
