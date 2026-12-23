#!/bin/bash
# Restart kts.mjs rent: dreper gamle kjøringer + chromium på bot-profiler, venter, starter.
# Bruk: restart-kts.sh <minutter>
D=${D:-/home/ai/.local/share/lopegutten-bot}
M=${1:-30}
ps -eo pid,cmd | grep "node kts.mjs" | grep -v grep | awk '{print $1}' | xargs -r kill -9
sleep 2
ps -eo pid,cmd | grep chromium | grep "lopegutten-bot" | awk '{print $1}' | xargs -r kill -9
sleep 2
rm -f $D/card-REDACTERT/Singleton*
echo "starter: $(date +%H:%M) minutter=$M"
cd /home/ai/src/lopegutten-bot
LG_PROFILE=${LG_PROFILE:-$D/card-REDACTERT} LG_CARD=${LG_CARD:?sett LG_CARD} exec node kts.mjs "$M" > $D/logs/kts-run.log 2>&1
