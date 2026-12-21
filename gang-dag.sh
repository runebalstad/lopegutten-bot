#!/bin/bash
# Kontinuerlig dagsrunde: handel/jobb på alle kort, begge økter — ingen tributt
# (den tar dagskapet i nattrunden 00:05). Kjøres hvert 30. min av gjeng-dag.timer.
K="$(cd "$(dirname "$0")" && pwd)"
L="${XDG_DATA_HOME:-$HOME/.local/share}/lopegutten-bot/gang-natt"
mkdir -p "$L"
LOG="$L/dag-$(date +%Y%m%d-%H%M).log"
touch "$LOG"; chmod 600 "$LOG"
# rydd gamle dagslogger ( behold 3 dager )
find "$L" -name 'dag-*.log' -mtime +3 -delete 2>/dev/null
if pgrep -f "gang-all.mj[s]" >/dev/null; then echo "$(date -Is) forrige runde kjører ennå — hopper" >> "$LOG"; exit 0; fi
echo "$(date -Is) dagsrunde (handel+jobb, LG_BOTH=1, LG_PAR=22)" >> "$LOG"
exec env LG_BOTH=1 LG_PAR=22 LG_JOB_MIN=25 node "$K/gang-all.mjs" fight,job >> "$LOG" 2>&1
