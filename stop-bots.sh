#!/bin/bash
D=/home/ai/.local/share/lopegutten-bot
ps -eo pid,cmd | grep -E "node (ukens49|kts|makt|onkel|speedrun|imperiet-grind|ach-run|scout)" | grep -v grep | awk '{print $1}' | xargs -r kill -9
sleep 2
ps -eo pid,cmd | grep chromium | grep "lopegutten-bot" | awk '{print $1}' | xargs -r kill -9
sleep 2
rm -f $D/*/Singleton*
echo OK
