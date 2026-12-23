#!/bin/bash
# Starter ALT etter reboot — én kommando: bash /home/ai/src/lopegutten-bot/start-alt.sh
D=/home/ai/.local/share/lopegutten-bot
mkdir -p /tmp/lg
echo "=== start-alt $(date '+%F %T')"
# 1) Kuppkongen-kjeden (10 forsøk: ran/nynazi/Hele Oslo)
setsid nohup bash $D/onkel/natt-ach.sh > $D/logs/natt-ach.log 2>&1 < /dev/null &
sleep 5
# 2) plan-tveita (gjengen: 00:05/12:00/21:05)
setsid nohup bash $D/kasse/plan-tveita.sh > /dev/null 2>&1 < /dev/null &
sleep 3
# 3) Spion-kjeden hvis spion-løpene mangler (u50 allerede kjørt — kommenteres bort)
# setsid nohup /tmp/opencode/kjede-scout.sh > /dev/null 2>&1 < /dev/null &
# 4) Imperie-grinden starter automatisk når Kuppkongen-kjeden er ferdig (kjede-imp)
setsid nohup /tmp/opencode/kjede-imp.sh > /dev/null 2>&1 < /dev/null &
sleep 3
echo "plan:$(ps -eo cmd | grep 'plan-tveita.sh' | grep -v grep | wc -l) ach:$(ps -eo cmd | grep 'ach-run.mjs' | grep -v grep | wc -l) kjede-imp:$(ps -eo cmd | grep 'kjede-imp.sh' | grep -v grep | wc -l)"
