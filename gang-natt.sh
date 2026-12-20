#!/usr/bin/env bash
# Nattlig gjengjobb kl 00:03 — startes av lg-gang.timer (systemd --user)
# Regler: STOP-fil sjekkes, ingen overlapping, syntakssjekk, privat logg (kortkoder!)
# LG_FIGHT=tveita (overstyr med LG_FIGHT-miljøvariabel): gatekamp pinnes til Tveita
# så lenge vi ikke leder med 20+ der. Leder vi trygt, spares kampen.
set -u
K=/home/rune/lopegutten-bot
L=/home/rune/.local/share/lopegutten-bot/gang-natt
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
echo "$(date -Is) starter nattrunde (LG_PAR=3) — logg $LOG"
exec env LG_PAR=3 LG_FIGHT="${LG_FIGHT:-tveita}" node "$K/gang-all.mjs" >> "$LOG" 2>&1
