#!/bin/bash
# Nullstiller all drift: én plan-tveita, én spion-kjede, én imperiet-grind
D=/home/ai/.local/share/lopegutten-bot
# 1) stopp alt (bots + chromium + plan-forekomster)
ps -eo pid,cmd | grep -E "node (ukens49|kts|makt|onkel|speedrun|imperiet-grind|ach-run|scout)" | grep -v grep | awk '{print $1}' | xargs -r kill -9
sleep 1
ps -eo pid,cmd | grep chromium | grep "lopegutten-bot" | awk '{print $1}' | xargs -r kill -9
sleep 1
ps -eo pid,cmd | grep "plan-tveita.sh" | grep -v grep | awk '{print $1}' | xargs -r kill -9
sleep 1
ps -eo pid,cmd | grep "kjede-scout.sh" | grep -v grep | awk '{print $1}' | xargs -r kill -9
sleep 1
rm -f $D/*/Singleton* /tmp/lg/*.log 2>/dev/null
# 2) start: imperiet-grind
cd /home/ai/src/lopegutten-bot
setsid nohup env LG_PROFILE=$D/card-onkel LG_CARD=X3XS5BBD2TFU node imperiet-grind.mjs 600 > $D/logs/imp-grind.log 2>&1 < /dev/null &
sleep 3
# 3) start: plan-tveita (én instans)
setsid nohup bash $D/kasse/plan-tveita.sh > /dev/null 2>&1 < /dev/null &
sleep 3
# 4) start: spion-kjede (venter på nattrunden)
setsid nohup /tmp/opencode/kjede-scout.sh > $D/logs/kjede-scout.log 2>&1 < /dev/null &
sleep 3
echo "plan:$(ps -eo cmd | grep 'plan-tveita.sh' | grep -v grep | wc -l) scout-kjede:$(ps -eo cmd | grep 'kjede-scout.sh' | grep -v grep | wc -l) imp:$(ps -eo cmd | grep 'imperiet-grind.mjs' | grep -v grep | wc -l)"
